"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle, BadgeAlert, RefreshCw } from "lucide-react";
import { Application } from "../../types";
import { useReviewCanvasController } from "../../hooks/use-review-canvas-controller";
import { ApplicantProfilePanel } from "./applicant-profile-panel";
import { GpaSummaryPanel } from "./gpa-summary-panel";
import { GradeEditorTable } from "./grade-editor-table";
import { AttachmentViewer } from "./attachment-viewer";
import { ReviewActionPanel } from "./review-action-panel";
import { RejectDialog } from "./reject-dialog";
import { ApplicantContactPanel } from "./applicant-contact-panel";
import { ApplicantCorrectionPanel } from "./applicant-correction-panel";
import { AccountToolsPanel } from "./account-tools-panel";

interface ReviewCanvasProps {
  application: Application;
  /** Review list with the reviewer's filters and page kept */
  backHref: string;
  /** Next application in the same filtered queue, if any */
  nextHref: string | null;
}

export default function ReviewCanvas({ application, backHref, nextHref }: ReviewCanvasProps) {
  const router = useRouter();
  const {
    isReadOnly,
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
  } = useReviewCanvasController(application);

  return (
    <div className="flex flex-col h-full w-full relative overflow-hidden bg-slate-50 dark:bg-zinc-950">
      {/* Upper floating toolbar */}
      <div className="bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 z-20 shrink-0">
        {/* Left Side: Back button & Applicant metadata */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push(backHref)}
            className="p-2 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-400 rounded-none transition-all cursor-pointer"
            title="กลับไปหน้ารายชื่อ"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <ApplicantProfilePanel application={application} />
        </div>

        {/* Right Side: Status & Notification */}
        <div className="flex items-center gap-3.5 flex-wrap">
          {/* Global Notification Banner */}
          {(actionSuccess || actionError) && (
            <div
              className={`px-4 py-2 rounded-none text-xs font-bold flex items-center gap-2 animate-in fade-in duration-300 ${
                actionSuccess
                  ? "bg-emerald-50 border border-emerald-500/20 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300"
                  : "bg-rose-50 border border-rose-500/20 text-rose-700 dark:bg-rose-950/20 dark:text-rose-300"
              }`}
            >
              {actionSuccess ? <CheckCircle className="h-4 w-4" /> : <BadgeAlert className="h-4 w-4" />}
              <span>{actionSuccess || actionError}</span>
              {!actionSuccess && needsLogin && (
                <a href="/admin/login" className="underline font-black whitespace-nowrap">
                  เข้าสู่ระบบใหม่
                </a>
              )}
            </div>
          )}

          {nextHref && (
            <Link
              href={nextHref}
              onClick={(e) => {
                if (isChanged && !confirm("มีการแก้ไขผลการเรียนที่ยังไม่ได้บันทึก ต้องการไปยังใบสมัครถัดไปโดยไม่บันทึกหรือไม่?")) {
                  e.preventDefault();
                }
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#0b52a7]/10 hover:bg-[#0b52a7]/20 dark:bg-blue-950/30 text-[#0b52a7] dark:text-blue-400 text-xs font-bold transition-all"
            >
              <span>ใบสมัครถัดไป</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}

          {/* Status bubble */}
          <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
            <span className="text-slate-400">สถานะขณะนี้:</span>
            {application.status === "submitted" && (
              <span className="px-2.5 py-1 bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 rounded-none border border-amber-100 dark:border-amber-900/30">
                รอดำเนินการ (Submitted)
              </span>
            )}
            {application.status === "approved" && (
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 rounded-none border border-emerald-100 dark:border-emerald-900/30">
                อนุมัติแล้ว (Approved)
              </span>
            )}
            {application.status === "rejected" && (
              <span className="px-2.5 py-1 bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 rounded-none border border-rose-100 dark:border-rose-900/30">
                ส่งกลับแก้ไข (Rejected)
              </span>
            )}
            {application.status === "draft" && (
              <span className="px-2.5 py-1 bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 rounded-none border border-slate-200 dark:border-zinc-700">
                แบบร่าง (Draft)
              </span>
            )}
            {application.status === "ranked" && (
              <span className="px-2.5 py-1 bg-yellow-400/15 text-yellow-700 dark:bg-yellow-400/10 dark:text-yellow-500 rounded-none border border-yellow-400/40 dark:border-yellow-600/30 font-bold">
                จัดอันดับแล้ว (Ranked)
              </span>
            )}
            {application.status === "exported" && (
              <span className="px-2.5 py-1 bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400 rounded-none border border-blue-100 dark:border-blue-900/30 font-bold">
                ส่งออกแล้ว (Exported)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main split canvas */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden w-full">
        {/* Left Side: scrollable forms and edit grades */}
        <div className="w-full md:w-1/2 overflow-y-auto p-6 space-y-6 border-r border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/20">
          {hasConflict && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300 space-y-2">
              <p className="font-bold">
                ผู้สมัครแก้ไขใบสมัครนี้ระหว่างที่คุณกำลังแก้ไขผลการเรียน การแก้ไขบนหน้าจอยังไม่ได้บันทึกและอ้างอิงข้อมูลชุดเก่า
              </p>
              <button
                type="button"
                onClick={reloadLatest}
                className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                ทิ้งการแก้ไขและโหลดข้อมูลล่าสุด
              </button>
            </div>
          )}

          <GpaSummaryPanel
            liveAverages={liveAverages}
            rejectionReason={application.rejectionReason}
          />

          <ApplicantContactPanel application={application} />

          <GradeEditorTable
            semesterGrades={semesterGrades}
            isReadOnly={isReadOnly}
            handleGradeChange={handleGradeChange}
          />

          {!isReadOnly && (
            <ReviewActionPanel
              status={application.status}
              isChanged={isChanged}
              isSaving={isSaving}
              isApproving={isApproving}
              isRejecting={isRejecting}
              handleSaveGrades={handleSaveGrades}
              handleApprove={handleApprove}
              openRejectModal={() => setIsRejectModalOpen(true)}
            />
          )}

          <ApplicantCorrectionPanel
            key={new Date(application.updatedAt).getTime()}
            application={application}
            loadedVersion={loadedVersion}
            disabled={!["submitted", "approved", "rejected"].includes(application.status) || hasConflict}
            onVersionChange={adoptVersion}
            reportSuccess={reportSuccess}
            reportError={reportError}
            reportThrown={reportThrown}
          />

          <AccountToolsPanel
            application={application}
            onVersionChange={adoptVersion}
            reportSuccess={reportSuccess}
            reportError={reportError}
            reportThrown={reportThrown}
          />
        </div>

        {/* Right Side: scrollable transcript viewer and image controls */}
        <div className="w-full md:w-1/2 flex flex-col overflow-hidden bg-slate-900 border-l border-slate-950">
          <AttachmentViewer attachments={application.attachments} />
        </div>
      </div>

      <RejectDialog
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        rejectReason={rejectReason}
        setRejectReason={setRejectReason}
        handleReject={handleReject}
        isRejecting={isRejecting}
      />
    </div>
  );
}
