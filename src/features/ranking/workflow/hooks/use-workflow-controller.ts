"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  exportRankedExcelAction,
  getRankedApplicantsAction,
  resetWorkflowAction,
  runRankingAction,
  setRegistrationClosedAction,
  type RankingChecklist,
} from "@/features/ranking/actions";
import type { SystemSettings } from "@/lib/system-settings";
import type { RegistrationSummary } from "@/lib/registration-window";
import type { RankedApplicantRecord } from "@/features/ranking/workflow/types";

const EXCEL_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function readErrorMessage(error: unknown, fallbackMessage: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}

function triggerExcelDownload(base64Data: string): void {
  const blobUrl = `data:${EXCEL_MIME_TYPE};base64,${base64Data}`;
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `DPST_Ranked_Report_2026_${new Date().toISOString().split("T")[0]}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function filterRankedApplicants(applicants: RankedApplicantRecord[], query: string): RankedApplicantRecord[] {
  const search = query.trim().toLowerCase();
  if (!search) {
    return applicants;
  }

  return applicants.filter((applicant) => {
    const fullName = `${applicant.firstName} ${applicant.lastName}`.toLowerCase();
    const examId = applicant.examId.toLowerCase();
    const school = applicant.schoolName.toLowerCase();

    return fullName.includes(search) || examId.includes(search) || school.includes(search);
  });
}

/** The confirmation text for running the ranking despite checklist warnings, or null if there are none. */
export function describeChecklistWarnings(checklist: RankingChecklist): string | null {
  const lines: string[] = [];
  if (checklist.unreviewedCount > 0) {
    lines.push(`- มีใบสมัครที่ยื่นแล้วแต่ยังไม่ได้ตรวจสอบ ${checklist.unreviewedCount} คน (จะไม่ถูกนำมาจัดอันดับ)`);
  }
  if (checklist.missingScoreCount > 0) {
    lines.push(`- มีผู้สมัครที่อนุมัติแล้วแต่ไม่มีคะแนนสอบ ${checklist.missingScoreCount} คน (จะถูกคิดคะแนนเป็น 0)`);
  }
  return lines.length > 0 ? lines.join("\n") : null;
}

export type WorkflowController = {
  isPending: boolean;
  settings: SystemSettings;
  registration: RegistrationSummary;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  rankedList: RankedApplicantRecord[];
  filteredApplicants: RankedApplicantRecord[];
  errorMessage: string | null;
  successMessage: string | null;
  handleCloseRegistration: () => void;
  handleReopenRegistration: (newDeadlineLocal: string) => void;
  handleRunRanking: () => void;
  handleExportExcel: () => void;
  handleResetWorkflow: () => void;
};

export function useWorkflowController(
  initialSettings: SystemSettings,
  initialRegistration: RegistrationSummary,
  initialRanked: RankedApplicantRecord[],
): WorkflowController {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [settings, setSettings] = useState<SystemSettings>(initialSettings);
  const [registration, setRegistration] = useState<RegistrationSummary>(initialRegistration);
  const [rankedList, setRankedList] = useState<RankedApplicantRecord[]>(initialRanked);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const updateRegistration = (closed: boolean, newDeadlineIso: string | null) => {
    resetMessages();

    startTransition(async () => {
      try {
        const result = await setRegistrationClosedAction(closed, newDeadlineIso);
        if (!result.success || !result.settings || !result.registration) {
          setErrorMessage(result.error || "เกิดข้อผิดพลาดในการปรับปรุงสถานะการรับสมัคร");
          return;
        }

        setSettings(result.settings);
        setRegistration(result.registration);
        setSuccessMessage(
          closed
            ? "ปิดระบบรับสมัครออนไลน์เรียบร้อยแล้ว (ล็อกการยื่น/แก้ไขข้อมูลทั้งหมด)"
            : `ปลดล็อกระบบรับสมัครแล้ว สถานะปัจจุบัน: ${result.registration.description}`,
        );
        router.refresh();
      } catch (error: unknown) {
        setErrorMessage(readErrorMessage(error, "เกิดข้อผิดพลาดในการปรับปรุงสถานะการรับสมัคร"));
      }
    });
  };

  const handleCloseRegistration = () => updateRegistration(true, null);

  const handleReopenRegistration = (newDeadlineLocal: string) => {
    const deadline = newDeadlineLocal ? new Date(newDeadlineLocal) : null;
    if (deadline && Number.isNaN(deadline.getTime())) {
      setErrorMessage("รูปแบบวันปิดรับสมัครใหม่ไม่ถูกต้อง");
      return;
    }
    updateRegistration(false, deadline ? deadline.toISOString() : null);
  };

  const handleRunRanking = () => {
    resetMessages();

    startTransition(async () => {
      try {
        let result = await runRankingAction();

        if (!result.success && result.needsConfirmation && result.checklist) {
          const warnings = describeChecklistWarnings(result.checklist);
          const confirmed = confirm(
            `พบรายการที่ควรตรวจสอบก่อนจัดอันดับ:\n\n${warnings}\n\nต้องการจัดอันดับต่อทั้งที่มีรายการข้างต้นใช่หรือไม่?`,
          );
          if (!confirmed) {
            setErrorMessage("ยกเลิกการจัดอันดับ กรุณาตรวจสอบรายการในแผงตรวจสอบก่อนจัดอันดับ");
            router.refresh();
            return;
          }
          result = await runRankingAction({ confirmWarnings: true });
        }

        if (!result.success) {
          setErrorMessage(result.error || "เกิดข้อผิดพลาดในการประมวลผลจัดอันดับ");
          return;
        }

        if (result.settings) {
          setSettings(result.settings);
        }

        const updatedRanked = await getRankedApplicantsAction();
        setRankedList(updatedRanked);
        setSuccessMessage(
          `คำนวณและประมวลผลจัดอันดับเรียบร้อยแล้ว! คัดเลือกและจัดเรียงเรียบร้อย ${result.count} คน`,
        );
        router.refresh();
      } catch (error: unknown) {
        setErrorMessage(readErrorMessage(error, "เกิดข้อผิดพลาดทางเทคนิคในการจัดอันดับ"));
      }
    });
  };

  const handleExportExcel = () => {
    resetMessages();

    startTransition(async () => {
      try {
        const result = await exportRankedExcelAction();
        if (!result.success || !result.data) {
          setErrorMessage(result.error || "เกิดข้อผิดพลาดในการส่งออก Excel");
          return;
        }

        triggerExcelDownload(result.data);
        setSuccessMessage("ส่งออกไฟล์รายงาน พสวท. เรียบร้อยแล้ว กำลังเริ่มดาวน์โหลด...");
        router.refresh();
      } catch (error: unknown) {
        setErrorMessage(readErrorMessage(error, "เกิดข้อผิดพลาดในการส่งออกไฟล์ Excel"));
      }
    });
  };

  const handleResetWorkflow = () => {
    const confirmed = confirm(
      "คำเตือนความปลอดภัย:\n\nการกระทำนี้จะรีเซ็ตสถานะระบบกลับไปเริ่มต้นและเปลี่ยนผู้สมัครที่มีสถานะ (Ranked, Exported) กลับมาเป็น 'อนุมัติแล้ว' (Approved) เพื่อให้คุณแก้ไขรายละเอียดได้อีกครั้ง\n\nคุณแน่ใจว่าต้องการรีเซ็ตระบบใช่หรือไม่?",
    );

    if (!confirmed) {
      return;
    }

    resetMessages();

    startTransition(async () => {
      try {
        const result = await resetWorkflowAction();
        if (!result.success) {
          setErrorMessage(result.error || "เกิดข้อผิดพลาดในการรีเซ็ตระบบ");
          return;
        }

        if (result.settings) {
          setSettings(result.settings);
        }

        setRankedList([]);
        if (result.registration) {
          setRegistration(result.registration);
        }
        setSuccessMessage(
          `รีเซ็ตเฟสระบบเรียบร้อยแล้ว ปลดล็อกการรับสมัครและล้างผลการจัดอันดับ สถานะการรับสมัครปัจจุบัน: ${
            result.registration?.description ?? "-"
          }`,
        );
        router.refresh();
      } catch (error: unknown) {
        setErrorMessage(readErrorMessage(error, "เกิดข้อผิดพลาดในการรีเซ็ตระบบรับสมัคร"));
      }
    });
  };

  const filteredApplicants = useMemo(() => filterRankedApplicants(rankedList, searchQuery), [rankedList, searchQuery]);

  return {
    isPending,
    settings,
    registration,
    searchQuery,
    setSearchQuery,
    rankedList,
    filteredApplicants,
    errorMessage,
    successMessage,
    handleCloseRegistration,
    handleReopenRegistration,
    handleRunRanking,
    handleExportExcel,
    handleResetWorkflow,
  };
}
