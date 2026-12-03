"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, KeyRound, Loader2, Mail, Trash2, Unlink, Wrench } from "lucide-react";
import { Application } from "../../types";
import {
  deleteApplicationAction,
  exportApplicantDataAction,
  releaseAnnouncementOrderAction,
  resetApplicantPasswordAction,
  updateRecoveryEmailAction,
} from "../../actions";
import type { ActionFailureResult } from "../../hooks/use-review-canvas-controller";

interface AccountToolsPanelProps {
  application: Application;
  onVersionChange: (version: string) => void;
  reportSuccess: (message: string) => void;
  reportError: (result: ActionFailureResult, fallback: string) => void;
  reportThrown: (error: unknown) => void;
}

type Busy = "email" | "password" | "release" | "export" | "delete" | null;

const buttonClass =
  "py-2 px-3 font-bold text-xs rounded-none transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";

/** Staff tools for stuck accounts and PDPA requests. Each action asks for confirmation and is audit-logged. */
export function AccountToolsPanel({
  application,
  onVersionChange,
  reportSuccess,
  reportError,
  reportThrown,
}: AccountToolsPanelProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<Busy>(null);
  const [email, setEmail] = useState(application.email ?? "");
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  const canRelease =
    application.announcementOrder !== null && application.status !== "ranked" && application.status !== "exported";
  const canDelete = application.status === "draft" || application.status === "rejected";

  async function run<T extends { success: boolean }>(kind: Exclude<Busy, null>, action: () => Promise<T>) {
    setBusy(kind);
    try {
      return await action();
    } catch (error) {
      reportThrown(error);
      return null;
    } finally {
      setBusy(null);
    }
  }

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm(`ยืนยันเปลี่ยนอีเมลกู้คืนรหัสผ่านของผู้สมัครเป็น ${email.trim()} ?`)) return;
    const result = await run("email", () => updateRecoveryEmailAction(application.id, email));
    if (!result) return;
    if (result.success) {
      reportSuccess("เปลี่ยนอีเมลกู้คืนรหัสผ่านเรียบร้อยแล้ว (รหัส PIN ที่ขอไว้ก่อนหน้าถูกยกเลิก)");
      router.refresh();
    } else reportError(result, "ไม่สามารถเปลี่ยนอีเมลได้");
  };

  const handleResetPassword = async () => {
    if (
      !confirm(
        "ยืนยันตั้งรหัสผ่านชั่วคราวใหม่ให้ผู้สมัครรายนี้? รหัสผ่านเดิมจะใช้ไม่ได้ทันที และผู้สมัครจะถูกออกจากระบบทุกอุปกรณ์"
      )
    )
      return;
    setTemporaryPassword(null);
    const result = await run("password", () => resetApplicantPasswordAction(application.id));
    if (!result) return;
    if (result.success) {
      setTemporaryPassword(result.temporaryPassword);
      reportSuccess("ตั้งรหัสผ่านชั่วคราวเรียบร้อยแล้ว กรุณาแจ้งรหัสผ่านแก่ผู้สมัครหลังยืนยันตัวตนแล้วเท่านั้น");
    } else reportError(result, "ไม่สามารถรีเซ็ตรหัสผ่านได้");
  };

  const handleRelease = async () => {
    const sendsBack = application.status === "submitted" || application.status === "approved";
    if (
      !confirm(
        `ยืนยันล้างลำดับประกาศ ${application.announcementOrder} ออกจากใบสมัครนี้?` +
          (sendsBack ? " ใบสมัครจะถูกส่งกลับให้ผู้สมัครกรอกลำดับประกาศที่ถูกต้องแล้วส่งใหม่" : "")
      )
    )
      return;
    const result = await run("release", () => releaseAnnouncementOrderAction(application.id));
    if (!result) return;
    if (result.success) {
      onVersionChange(result.updatedAt);
      reportSuccess(
        result.sentBack
          ? "ล้างลำดับประกาศและส่งใบสมัครกลับให้แก้ไขเรียบร้อยแล้ว"
          : "ล้างลำดับประกาศออกจากใบสมัครเรียบร้อยแล้ว"
      );
      router.refresh();
    } else {
      if (result.code === "CONFLICT") router.refresh();
      reportError(result, "ไม่สามารถล้างลำดับประกาศได้");
    }
  };

  const handleExport = async () => {
    const result = await run("export", () => exportApplicantDataAction(application.id));
    if (!result) return;
    if (!result.success) {
      reportError(result, "ไม่สามารถส่งออกข้อมูลได้");
      return;
    }
    const url = URL.createObjectURL(new Blob([result.json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = result.fileName;
    link.click();
    URL.revokeObjectURL(url);
    reportSuccess("ส่งออกข้อมูลผู้สมัคร (JSON) เรียบร้อยแล้ว");
  };

  const handleDelete = async () => {
    const typed = prompt(
      "การลบใบสมัครจะลบข้อมูล ผลการเรียน และไฟล์แนบทั้งหมดอย่างถาวร ไม่สามารถกู้คืนได้\n\nพิมพ์เลขประจำตัวประชาชน 13 หลักของผู้สมัครเพื่อยืนยัน:"
    );
    if (typed === null) return;
    const result = await run("delete", () => deleteApplicationAction(application.id, typed));
    if (!result) return;
    if (result.success) {
      alert("ลบใบสมัครและไฟล์แนบเรียบร้อยแล้ว");
      router.push("/admin/review");
      router.refresh();
    } else reportError(result, "ไม่สามารถลบใบสมัครได้");
  };

  return (
    <details className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
      <summary className="px-5 py-4 cursor-pointer text-sm font-bold text-slate-800 dark:text-zinc-300 flex items-center gap-2 select-none">
        <Wrench className="h-4 w-4 text-slate-500" />
        เครื่องมือช่วยเหลือบัญชีผู้สมัคร และคำขอข้อมูลส่วนบุคคล
      </summary>
      <div className="px-5 pb-5 space-y-5 text-xs">
        {/* Recovery email */}
        <form onSubmit={handleEmail} className="space-y-1.5">
          <p className="font-bold text-slate-500">เปลี่ยนอีเมลสำหรับกู้คืนรหัสผ่าน</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="flex-1 px-3 py-2 bg-slate-50 dark:bg-zinc-950/40 border border-slate-200 dark:border-zinc-800 rounded-none text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#0b52a7]/40"
            />
            <button
              type="submit"
              disabled={busy !== null || email.trim() === (application.email ?? "")}
              className={`${buttonClass} bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200`}
            >
              {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              เปลี่ยนอีเมล
            </button>
          </div>
        </form>

        {/* Temporary password */}
        <div className="space-y-1.5">
          <p className="font-bold text-slate-500">รีเซ็ตรหัสผ่าน (กรณีผู้สมัครเข้าถึงอีเมลไม่ได้)</p>
          <button
            type="button"
            onClick={handleResetPassword}
            disabled={busy !== null}
            className={`${buttonClass} bg-amber-500 hover:bg-amber-600 text-white`}
          >
            {busy === "password" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            ตั้งรหัสผ่านชั่วคราว
          </button>
          {temporaryPassword && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-900/40 space-y-1">
              <p className="text-amber-800 dark:text-amber-300 font-bold">
                รหัสผ่านชั่วคราว (แสดงครั้งเดียว ระบบไม่ได้เก็บไว้):
              </p>
              <p className="font-mono text-lg font-black tracking-widest text-slate-900 dark:text-white select-all">
                {temporaryPassword}
              </p>
              <button
                type="button"
                onClick={() => setTemporaryPassword(null)}
                className="text-[11px] font-bold text-amber-700 dark:text-amber-400 underline cursor-pointer"
              >
                ซ่อนรหัสผ่าน
              </button>
            </div>
          )}
        </div>

        {/* Release announcement order */}
        <div className="space-y-1.5">
          <p className="font-bold text-slate-500">
            ล้างลำดับประกาศ (กรณีกรอกลำดับของผู้อื่น) — ปัจจุบัน: {application.announcementOrder ?? "ไม่มี"}
          </p>
          <button
            type="button"
            onClick={handleRelease}
            disabled={busy !== null || !canRelease}
            className={`${buttonClass} bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200`}
          >
            {busy === "release" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4" />}
            ล้างลำดับประกาศ
          </button>
        </div>

        {/* PDPA: export / delete */}
        <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-zinc-800">
          <p className="font-bold text-slate-500">คำขอข้อมูลส่วนบุคคล (PDPA)</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={busy !== null}
              className={`${buttonClass} bg-[#0b52a7] hover:bg-[#08407f] text-white`}
            >
              {busy === "export" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              ส่งออกข้อมูลผู้สมัคร (JSON)
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy !== null || !canDelete}
              title={canDelete ? undefined : "ลบได้เฉพาะใบสมัครสถานะแบบร่างหรือส่งกลับแก้ไข"}
              className={`${buttonClass} bg-rose-600 hover:bg-rose-700 text-white`}
            >
              {busy === "delete" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              ลบใบสมัครและไฟล์แนบ
            </button>
          </div>
          {!canDelete && (
            <p className="text-slate-400">ลบได้เฉพาะใบสมัครสถานะแบบร่างหรือส่งกลับแก้ไข (ส่งกลับแก้ไขก่อนหากต้องการลบ)</p>
          )}
        </div>
      </div>
    </details>
  );
}
