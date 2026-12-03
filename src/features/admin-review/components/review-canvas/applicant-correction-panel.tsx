"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PencilLine } from "lucide-react";
import { Application } from "../../types";
import { correctApplicantInfoAction } from "../../actions";
import type { ActionFailureResult } from "../../hooks/use-review-canvas-controller";

const TITLES = ["เด็กชาย", "เด็กหญิง", "นาย", "นางสาว"];

interface ApplicantCorrectionPanelProps {
  application: Application;
  loadedVersion: string;
  disabled: boolean;
  onVersionChange: (version: string) => void;
  reportSuccess: (message: string) => void;
  reportError: (result: ActionFailureResult, fallback: string) => void;
  reportThrown: (error: unknown) => void;
}

const inputClass =
  "w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950/40 border border-slate-200 dark:border-zinc-800 rounded-none text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#0b52a7]/40 disabled:opacity-60";

/** Staff correction of name, GPAX and announcement order (validated and audit-logged on the server). */
export function ApplicantCorrectionPanel({
  application,
  loadedVersion,
  disabled,
  onVersionChange,
  reportSuccess,
  reportError,
  reportThrown,
}: ApplicantCorrectionPanelProps) {
  const router = useRouter();
  const [form, setForm] = useState({
    title: application.title ?? "",
    firstName: application.firstName,
    lastName: application.lastName,
    announcementOrder: application.announcementOrder?.toString() ?? "",
    gpax: application.gpax ?? "",
  });
  const [isSaving, setIsSaving] = useState(false);

  const titleOptions = TITLES.includes(form.title) || !form.title ? TITLES : [form.title, ...TITLES];

  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.announcementOrder.trim() === "" || form.gpax.trim() === "") {
      reportError({}, "กรุณากรอกลำดับประกาศและ GPAX เป็นตัวเลข");
      return;
    }
    if (!confirm("ยืนยันการแก้ไขชื่อ GPAX และลำดับประกาศของผู้สมัครรายนี้? การแก้ไขจะถูกบันทึกในประวัติการใช้งาน")) {
      return;
    }
    setIsSaving(true);
    try {
      const result = await correctApplicantInfoAction(application.id, loadedVersion, {
        title: form.title,
        firstName: form.firstName,
        lastName: form.lastName,
        announcementOrder: Number(form.announcementOrder),
        gpax: Number(form.gpax),
      });
      if (result.success) {
        onVersionChange(result.updatedAt);
        reportSuccess("แก้ไขข้อมูลผู้สมัครเรียบร้อยแล้ว");
        router.refresh();
      } else {
        if (result.code === "CONFLICT") router.refresh();
        reportError(result, "ไม่สามารถแก้ไขข้อมูลผู้สมัครได้");
      }
    } catch (error) {
      reportThrown(error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <details className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm group">
      <summary className="px-5 py-4 cursor-pointer text-sm font-bold text-slate-800 dark:text-zinc-300 flex items-center gap-2 select-none">
        <PencilLine className="h-4 w-4 text-slate-500" />
        แก้ไขชื่อ / GPAX / ลำดับประกาศ (โดยเจ้าหน้าที่)
      </summary>
      <form onSubmit={handleSubmit} className="px-5 pb-5 space-y-3">
        {disabled && (
          <p className="text-xs text-slate-500">
            แก้ไขได้เฉพาะใบสมัครที่ส่งแล้ว อนุมัติแล้ว หรือส่งกลับแก้ไข (ยังไม่จัดอันดับ)
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-400">คำนำหน้านาม</span>
            <select value={form.title} onChange={update("title")} disabled={disabled} className={inputClass}>
              <option value="">เลือกคำนำหน้า</option>
              {titleOptions.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-400">ชื่อจริง</span>
            <input value={form.firstName} onChange={update("firstName")} disabled={disabled} className={inputClass} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-400">นามสกุล</span>
            <input value={form.lastName} onChange={update("lastName")} disabled={disabled} className={inputClass} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-400">ลำดับประกาศรอบแรก</span>
            <input
              type="number"
              min={1}
              step={1}
              value={form.announcementOrder}
              onChange={update("announcementOrder")}
              disabled={disabled}
              className={inputClass}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-400">GPAX (ปัดเศษ 2 ตำแหน่ง)</span>
            <input
              type="number"
              min={0}
              max={4}
              step="any"
              value={form.gpax}
              onChange={update("gpax")}
              disabled={disabled}
              className={inputClass}
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={disabled || isSaving}
          className="py-2.5 px-4 bg-[#0b52a7] hover:bg-[#08407f] text-white font-bold text-xs rounded-none transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          บันทึกการแก้ไขข้อมูลผู้สมัคร
        </button>
      </form>
    </details>
  );
}
