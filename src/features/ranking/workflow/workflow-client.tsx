"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Award, CheckCircle2, ClipboardList, Clock, Download, FileSpreadsheet, Loader2, Lock, RotateCcw, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkflowController } from "@/features/ranking/workflow/hooks/use-workflow-controller";
import type { RankingChecklist } from "@/features/ranking/actions";
import type { RegistrationSummary } from "@/lib/registration-window";
import { WorkflowAlertBanner } from "@/features/ranking/workflow/components/workflow-alert-banner";
import { WorkflowStepCard } from "@/features/ranking/workflow/components/workflow-step-card";
import { RankedApplicantsTable } from "@/features/ranking/workflow/components/ranked-applicants-table";
import type { RankedApplicantRecord } from "@/features/ranking/workflow/types";
import type { SystemSettings } from "@/lib/system-settings";

type WorkflowClientProps = {
  settings: SystemSettings;
  registration: RegistrationSummary;
  checklist: RankingChecklist;
  initialRanked: RankedApplicantRecord[];
};

const PENDING_LABELS: Record<RegistrationSummary["phase"], string> = {
  open: "เปิดรับสมัคร",
  not_open_yet: "ยังไม่ถึงวันเปิดรับสมัคร",
  closed_by_deadline: "หมดเวลา (ยังไม่ล็อก)",
  closed_manually: "ล็อกระบบแล้ว",
};

export default function WorkflowClient({
  settings: initialSettings,
  registration: initialRegistration,
  checklist,
  initialRanked,
}: WorkflowClientProps) {
  const [newDeadline, setNewDeadline] = useState("");
  const {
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
  } = useWorkflowController(initialSettings, initialRegistration, initialRanked);

  // Reopening after the deadline needs a new deadline, or registration would stay closed
  const needsNewDeadline = settings.isRegistrationClosed && registration.deadlinePassed;

  return (
    <div className="space-y-8">
      {errorMessage ? <WorkflowAlertBanner kind="error" message={errorMessage} /> : null}
      {successMessage ? <WorkflowAlertBanner kind="success" message={successMessage} /> : null}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <WorkflowStepCard
          step="ขั้นตอนที่ 1"
          title="ล็อกฟอร์มสมัครเรียน"
          description="ปิดรับสมัครเพื่อล็อกการกรอกใบสมัคร รักษาสิทธิ์ และป้องกันการแก้ไขของนักเรียนขณะจัดประมวลผลอันดับ"
          icon={
            settings.isRegistrationClosed ? (
              <Lock className="h-4.5 w-4.5 text-emerald-500" />
            ) : (
              <Unlock className="h-4.5 w-4.5 text-slate-400" />
            )
          }
          complete={settings.isRegistrationClosed}
          pendingLabel={PENDING_LABELS[registration.phase]}
          completedLabel="ล็อกระบบแล้ว"
        >
          <div className="space-y-3">
            <p className="text-[11px] font-semibold leading-relaxed text-slate-600 dark:text-zinc-400">
              สถานะปัจจุบัน: {registration.description}
            </p>

            {settings.isRegistrationClosed ? (
              <>
                {needsNewDeadline ? (
                  <label className="block space-y-1">
                    <span className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400">
                      วันปิดรับสมัครใหม่ (จำเป็น เพราะวันปิดรับสมัครเดิมผ่านไปแล้ว)
                    </span>
                    <input
                      type="datetime-local"
                      value={newDeadline}
                      onChange={(event) => setNewDeadline(event.target.value)}
                      disabled={isPending}
                      className="w-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-white"
                    />
                  </label>
                ) : null}
                <Button
                  onClick={() => handleReopenRegistration(newDeadline)}
                  disabled={isPending || (needsNewDeadline && !newDeadline)}
                  className="h-10 w-full rounded-none bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      {needsNewDeadline ? "เลื่อนวันและเปิดรับสมัครใหม่" : "เปิดรับสมัครใหม่"}
                    </>
                  )}
                </Button>
              </>
            ) : (
              <Button
                onClick={handleCloseRegistration}
                disabled={isPending}
                className="h-10 w-full rounded-none bg-[#0b52a7] text-white hover:bg-[#08407f]"
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    ปิดระบบรับสมัคร (ล็อก)
                  </>
                )}
              </Button>
            )}
            <p className="text-[10px] text-slate-500 dark:text-zinc-500">
              กำหนดวันเปิด/ปิดรับสมัครได้ที่{" "}
              <Link href="/admin/settings" className="font-bold text-[#0b52a7] hover:underline dark:text-blue-400">
                ตั้งค่าการรับสมัคร
              </Link>
            </p>
          </div>
        </WorkflowStepCard>

        <WorkflowStepCard
          step="ขั้นตอนที่ 2"
          title="ประมวลผลจัดอันดับ"
          description="รันระบบ Engine จัดเรียงตามกฎเกณฑ์วิทยาลับ 9 ขั้น (Tie-breaker) โดยนำเข้าและร่วมกับคะแนนสอบรอบแรก"
          icon={<Award className="h-4.5 w-4.5 text-slate-400" />}
          complete={settings.isRanked}
          pendingLabel="รอดำเนินการ"
          completedLabel="ประมวลผลแล้ว"
        >
          <Button
            onClick={handleRunRanking}
            disabled={isPending || !settings.isRegistrationClosed}
            className="h-10 rounded-none bg-[#0b52a7] text-white hover:bg-[#08407f] disabled:bg-slate-200 disabled:text-slate-500"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : settings.isRanked ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                ประมวลใหม่ (Rerun)
              </>
            ) : (
              <>
                <Award className="h-3.5 w-3.5" />
                ประมวลผล (Run Engine)
              </>
            )}
          </Button>
        </WorkflowStepCard>

        <WorkflowStepCard
          step="ขั้นตอนที่ 3"
          title="ดาวน์โหลดผลคัดเลือก"
          description="ส่งออกตารางใบสมัครทั้งหมดที่จัดเรียงเสร็จสมบูรณ์ลงไฟล์ Excel ตามโครงสร้างคอลัมน์ A ถึง N ตามระเบียบการ"
          icon={<Download className="h-4.5 w-4.5 text-slate-400" />}
          complete={false}
          pendingLabel="ปลายทาง"
          completedLabel="ปลายทาง"
        >
          <Button
            onClick={handleExportExcel}
            disabled={isPending || !settings.isRanked}
            className="h-10 rounded-none bg-amber-500 text-white hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-500"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                ดาวน์โหลด Excel (A-N)
              </>
            )}
          </Button>
        </WorkflowStepCard>
      </div>

      <RankingChecklistPanel checklist={checklist} isRanked={settings.isRanked} />

      <div className="flex items-start gap-4 rounded-none border border-amber-500/10 bg-amber-500/5 p-5 dark:bg-amber-500/[0.02]">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
        <div className="space-y-1.5">
          <h4 className="text-xs font-bold text-amber-800 dark:text-amber-500">หมายเหตุสำคัญสำหรับการประมวลผลจัดอันดับ:</h4>
          <ul className="list-disc space-y-1 pl-4 text-[11px] font-semibold text-amber-700/80 dark:text-zinc-400">
            <li>นักเรียนที่จะเข้าสู่ขั้นตอนประมวลผลจัดอันดับ (Run Ranking) จะต้องผ่านการ &quot;อนุมัติหลักฐาน&quot; (Approved) ในหน้าตรวจสอบคู่ขนานทั้งหมดแล้วเท่านั้น</li>
            <li>คะแนนสอบของวิชาคณิตศาสตร์และวิทยาศาสตร์จะต้องนำเข้าในเมนู &quot;นำเข้าคะแนนภายนอก&quot; ก่อนเริ่มรันประมวลผล หากไม่มีคะแนนจะคำนวณเป็น 0</li>
            <li>หากผลการเรียนเฉลี่ยและคะแนนเท่ากันทุกวิชา ระบบจะทำการเปรียบเทียบในระดับ Tie-breaker ลำดับที่ 9 (ลำดับรายชื่อตามประกาศ พสวท. รอบแรก โดยมีค่าที่เล็กกว่าได้รับสิทธิ์ก่อน)</li>
          </ul>
        </div>
      </div>

      {settings.isRanked ? (
        <RankedApplicantsTable
          applicants={filteredApplicants}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          totalCount={rankedList.length}
        />
      ) : null}

      <div className="flex items-center justify-between border-t border-slate-100 pt-6 dark:border-zinc-800">
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-slate-800 dark:text-zinc-300">ความยืดหยุ่นในกระบวนการทำงาน:</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-500">
            คุณสามารถย้อนสถานะระบบและใบสมัครทั้งหมดกลับมาเป็นสถานะปกติเพื่อทำการแก้ไขเกรดหรือรันการสอบรอบใหม่ได้
          </p>
        </div>
        <Button
          onClick={handleResetWorkflow}
          disabled={isPending}
          variant="outline"
          className="h-9 rounded-none text-xs font-extrabold"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          รีเซ็ตเฟสระบบ
        </Button>
      </div>

      {!settings.isRanked ? (
        <div className="flex items-center gap-2 rounded-none border border-slate-200/70 bg-white/70 px-4 py-3 text-xs font-semibold text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
          <Clock className="h-4 w-4 text-slate-400" />
          ผลการจัดอันดับจะแสดงในตารางทันทีหลังจากประมวลผลเสร็จสิ้น
        </div>
      ) : null}
    </div>
  );
}

function RankingChecklistPanel({ checklist, isRanked }: { checklist: RankingChecklist; isRanked: boolean }) {
  const items: { ok: boolean; text: string; detail?: string; href?: string; linkText?: string }[] = [
    {
      ok: checklist.unreviewedCount === 0,
      text:
        checklist.unreviewedCount === 0
          ? "ตรวจสอบใบสมัครที่ยื่นแล้วครบทุกใบ"
          : `มีใบสมัครที่ยื่นแล้วแต่ยังไม่ได้ตรวจสอบ ${checklist.unreviewedCount} คน — จะไม่ถูกนำมาจัดอันดับจนกว่าจะอนุมัติ`,
      href: checklist.unreviewedCount === 0 ? undefined : "/admin/review",
      linkText: "ไปหน้าตรวจสอบใบสมัคร",
    },
    {
      ok: checklist.missingScoreCount === 0,
      text:
        checklist.missingScoreCount === 0
          ? "ผู้สมัครที่อนุมัติแล้วมีคะแนนสอบครบทุกคน"
          : `มีผู้สมัครที่อนุมัติแล้วแต่ไม่มีคะแนนสอบ ${checklist.missingScoreCount} คน — จะถูกคิดคะแนนสอบเป็น 0`,
      detail:
        checklist.missingScoreCount === 0
          ? undefined
          : `${checklist.missingScoreSamples.join(", ")}${checklist.missingScoreCount > checklist.missingScoreSamples.length ? " และคนอื่น ๆ" : ""}`,
      href: checklist.missingScoreCount === 0 ? undefined : "/admin/import",
      linkText: "ไปหน้านำเข้าคะแนน",
    },
  ];
  if (isRanked) {
    items.push({
      ok: checklist.approvedNotRankedCount === 0,
      text:
        checklist.approvedNotRankedCount === 0
          ? "ผู้สมัครที่อนุมัติแล้วอยู่ในผลการจัดอันดับครบทุกคน"
          : `มีผู้สมัครที่อนุมัติหลังการจัดอันดับครั้งล่าสุด ${checklist.approvedNotRankedCount} คน — กดประมวลใหม่ (Rerun) ก่อนส่งออก`,
    });
  }

  return (
    <div className="space-y-3 rounded-none border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h4 className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-zinc-200">
        <ClipboardList className="h-4 w-4 text-[#0b52a7]" />
        ตรวจสอบก่อนจัดอันดับ
      </h4>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.text} className="flex items-start gap-2 text-[11px] font-semibold">
            {item.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            )}
            <div className={item.ok ? "text-slate-600 dark:text-zinc-400" : "text-amber-800 dark:text-amber-400"}>
              <p>
                {item.text}
                {item.href ? (
                  <>
                    {" "}
                    <Link href={item.href} className="font-bold text-[#0b52a7] hover:underline dark:text-blue-400">
                      {item.linkText}
                    </Link>
                  </>
                ) : null}
              </p>
              {item.detail ? <p className="mt-0.5 font-medium text-slate-500 dark:text-zinc-500">{item.detail}</p> : null}
            </div>
          </li>
        ))}
      </ul>
      {items.some((item) => !item.ok) ? (
        <p className="text-[10px] text-slate-500 dark:text-zinc-500">
          หากต้องการจัดอันดับทั้งที่มีรายการข้างต้น ระบบจะขอให้ยืนยันอีกครั้งก่อนประมวลผล
        </p>
      ) : null}
    </div>
  );
}
