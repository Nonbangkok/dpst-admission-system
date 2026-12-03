import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { roundHalfUpToTwoDecimals } from "@/features/ranking/grades";
import { Application, Grade } from "../types";
import {
  updateApplicationGradesAction,
  approveApplicationAction,
  rejectApplicationAction,
} from "../actions";

const toVersion = (value: Date | string) => new Date(value).toISOString();

const UNSAVED_EDITS_ERROR = "มีการแก้ไขผลการเรียนที่ยังไม่ได้บันทึก กรุณากด \"บันทึกคะแนนเกรด\" ก่อนอนุมัติใบสมัคร";

/** Message for a server action that threw instead of returning (network, expired session, server error). */
export function describeActionFailure(error: unknown): string {
  console.error("Admin action failed:", error);
  return "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้ หรือเซสชันผู้ดูแลระบบหมดอายุ กรุณาลองใหม่ หรือเข้าสู่ระบบใหม่อีกครั้ง";
}

export type ActionFailureResult = { error?: string; code?: string };

function gradesDiffer(a: Grade[], b: Grade[]): boolean {
  if (a.length !== b.length) return true;
  return a.some((g) => {
    const orig = b.find((o) => o.id === g.id);
    return (
      !orig ||
      g.courseCode !== orig.courseCode ||
      g.courseName !== orig.courseName ||
      g.credit !== orig.credit ||
      g.grade !== orig.grade
    );
  });
}

export function useReviewCanvasController(application: Application) {
  const router = useRouter();

  // Check if application is read-only (status is ranked or exported)
  const isReadOnly = application.status === "ranked" || application.status === "exported";

  const serverVersion = toVersion(application.updatedAt);

  // 1. Course grades on screen, the server copy they were loaded from, and that copy's version.
  //    `loadedVersion` is what Save and Approve send: the version the reviewer actually sees.
  const [grades, setGrades] = useState<Grade[]>(application.grades);
  const [baseline, setBaseline] = useState<Grade[]>(application.grades);
  const [loadedVersion, setLoadedVersion] = useState(serverVersion);
  const [syncedVersion, setSyncedVersion] = useState(serverVersion);
  // Server data changed while the reviewer had unsaved edits
  const [hasConflict, setHasConflict] = useState(false);

  // Check if there are any edits made to grades compared to what was loaded
  const isChanged = useMemo(() => gradesDiffer(grades, baseline), [grades, baseline]);

  // 2. State for Reject workflow
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState(application.rejectionReason || "");

  // 3. UI states for Actions
  const [isSaving, setIsSaving] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  // Show a link to the login page: the admin session expired (or the server couldn't be reached)
  const [needsLogin, setNeedsLogin] = useState(false);

  const clearMessages = () => {
    setActionError(null);
    setActionSuccess(null);
    setNeedsLogin(false);
  };
  const reportSuccess = (message: string) => {
    setActionError(null);
    setNeedsLogin(false);
    setActionSuccess(message);
  };
  const reportError = (result: ActionFailureResult, fallback: string) => {
    setActionSuccess(null);
    setActionError(result.error || fallback);
    setNeedsLogin(result.code === "UNAUTHORIZED");
  };
  const reportThrown = (error: unknown) => {
    setActionSuccess(null);
    setActionError(describeActionFailure(error));
    setNeedsLogin(true);
  };

  // New server data (router.refresh, revalidation): adopt it unless it would wipe unsaved edits.
  if (serverVersion !== syncedVersion) {
    setSyncedVersion(serverVersion);
    const isOwnChange = serverVersion === loadedVersion;
    if (!isChanged) {
      setGrades(application.grades);
      setBaseline(application.grades);
      setLoadedVersion(serverVersion);
      setHasConflict(false);
      if (!isOwnChange) {
        setActionSuccess(null);
        setNeedsLogin(false);
        setActionError("ข้อมูลใบสมัครนี้เพิ่งถูกแก้ไข หน้าจอแสดงข้อมูลล่าสุดแล้ว กรุณาตรวจทานอีกครั้งก่อนดำเนินการ");
      }
    } else if (!isOwnChange) {
      setHasConflict(true);
    }
  }

  /** Records a version produced by this reviewer's own action, so it isn't mistaken for someone else's edit. */
  const adoptVersion = (version: string) => {
    setLoadedVersion(version);
  };

  /** Drops local grade edits and shows the latest server data. */
  const reloadLatest = () => {
    setGrades(application.grades);
    setBaseline(application.grades);
    setLoadedVersion(serverVersion);
    setHasConflict(false);
    clearMessages();
    router.refresh();
  };

  // Compute live averages on the client side whenever grades change
  const liveAverages = useMemo(() => {
    let mathSum = 0;
    let mathCredits = 0;
    let sciSum = 0;
    let sciCredits = 0;
    let engSum = 0;
    let engCredits = 0;

    grades.forEach((g) => {
      const crVal = parseFloat(g.credit);
      const grVal = parseFloat(g.grade);

      if (!isNaN(crVal) && !isNaN(grVal)) {
        if (g.subjectGroup === "math") {
          mathSum += grVal * crVal;
          mathCredits += crVal;
        } else if (g.subjectGroup === "science") {
          sciSum += grVal * crVal;
          sciCredits += crVal;
        } else if (g.subjectGroup === "english") {
          engSum += grVal * crVal;
          engCredits += crVal;
        }
      }
    });

    return {
      gpax: application.gpax ?? "0.00", // from the transcript: covers every subject, not just these
      mathGpa: mathCredits > 0 ? roundHalfUpToTwoDecimals(mathSum / mathCredits).toFixed(2) : "0.00",
      scienceGpa: sciCredits > 0 ? roundHalfUpToTwoDecimals(sciSum / sciCredits).toFixed(2) : "0.00",
      englishGpa: engCredits > 0 ? roundHalfUpToTwoDecimals(engSum / engCredits).toFixed(2) : "0.00",
    };
  }, [grades, application.gpax]);

  // Handle live inputs edit
  const handleGradeChange = (id: number, field: keyof Grade, value: string) => {
    setGrades((prev) =>
      prev.map((g) => {
        if (g.id === id) {
          return { ...g, [field]: value };
        }
        return g;
      })
    );
  };

  // Group grades by Semester for beautiful listing
  const semesterGrades = useMemo(() => {
    const semesters: Record<number, Grade[]> = {};
    grades.forEach((g) => {
      if (!semesters[g.semester]) {
        semesters[g.semester] = [];
      }
      semesters[g.semester].push(g);
    });
    // Sort courses in each semester by ID or subject
    Object.keys(semesters).forEach((sem) => {
      semesters[Number(sem)].sort((a, b) => a.id - b.id);
    });
    return semesters;
  }, [grades]);

  // Save modified grades action
  const handleSaveGrades = async () => {
    setIsSaving(true);
    clearMessages();

    const saving = grades;
    const edits = saving.map((g) => ({
      id: g.id,
      credit: g.credit,
      grade: g.grade,
      courseCode: g.courseCode,
      courseName: g.courseName,
    }));

    try {
      const result = await updateApplicationGradesAction(application.id, loadedVersion, edits);
      if (result.success) {
        setBaseline(saving);
        adoptVersion(result.updatedAt);
        reportSuccess("บันทึกข้อมูลผลการเรียนที่แก้ไขเรียบร้อยแล้ว!");
        router.refresh();
      } else {
        if (result.code === "CONFLICT") {
          setHasConflict(true);
          router.refresh();
        }
        reportError(result, "ไม่สามารถบันทึกข้อมูลได้");
      }
    } catch (error) {
      reportThrown(error);
    } finally {
      setIsSaving(false);
    }
  };

  // Approve action
  const handleApprove = async () => {
    if (isChanged) {
      reportError({ error: UNSAVED_EDITS_ERROR }, UNSAVED_EDITS_ERROR);
      return;
    }
    if (hasConflict) {
      reportError({}, "ข้อมูลบนหน้าจอไม่ใช่ฉบับล่าสุด กรุณาโหลดข้อมูลล่าสุดก่อนอนุมัติ");
      return;
    }
    if (!confirm("คุณยืนยันที่จะอนุมัติเอกสารและผลการเรียนของผู้สมัครรายนี้ใช่หรือไม่?")) {
      return;
    }

    setIsApproving(true);
    clearMessages();

    try {
      const result = await approveApplicationAction(application.id, {
        updatedAt: loadedVersion,
        status: application.status,
        attachmentIds: application.attachments.map((a) => a.id),
      });
      if (result.success) {
        adoptVersion(result.updatedAt);
        reportSuccess("อนุมัติใบสมัครนี้ผ่านเกณฑ์สำเร็จ!");
        router.refresh();
      } else {
        if (result.code === "CONFLICT") router.refresh();
        reportError(result, "เกิดข้อผิดพลาดในการอนุมัติ");
      }
    } catch (error) {
      reportThrown(error);
    } finally {
      setIsApproving(false);
    }
  };

  // Reject action
  const handleReject = async () => {
    if (!rejectReason.trim()) {
      alert("กรุณากรอกเหตุผลระบุข้อผิดพลาดเพื่อให้ผู้สมัครแก้ไข");
      return;
    }

    setIsRejecting(true);
    clearMessages();

    try {
      const result = await rejectApplicationAction(application.id, rejectReason);
      setIsRejectModalOpen(false);
      if (result.success) {
        adoptVersion(result.updatedAt);
        const emailNote =
          result.emailOutcome === "sent"
            ? " และส่งอีเมลแจ้งผู้สมัครแล้ว"
            : result.emailOutcome === "failed"
              ? " (ส่งอีเมลแจ้งผู้สมัครไม่สำเร็จ กรุณาติดต่อผู้สมัครทางโทรศัพท์)"
              : " (ผู้สมัครไม่มีอีเมล กรุณาติดต่อทางโทรศัพท์)";
        reportSuccess(`ส่งกลับใบสมัครเพื่อให้แก้ไขข้อมูลเรียบร้อยแล้ว${emailNote}`);
        router.refresh();
      } else {
        reportError(result, "เกิดข้อผิดพลาดในการส่งกลับ");
      }
    } catch (error) {
      reportThrown(error);
    } finally {
      setIsRejecting(false);
    }
  };

  return {
    isReadOnly,
    grades,
    isChanged,
    hasConflict,
    loadedVersion,
    adoptVersion,
    reloadLatest,
    isRejectModalOpen,
    setIsRejectModalOpen,
    rejectReason,
    setRejectReason,
    isSaving,
    isApproving,
    isRejecting,
    actionError,
    actionSuccess,
    needsLogin,
    reportSuccess,
    reportError,
    reportThrown,
    liveAverages,
    semesterGrades,
    handleGradeChange,
    handleSaveGrades,
    handleApprove,
    handleReject,
  };
}
