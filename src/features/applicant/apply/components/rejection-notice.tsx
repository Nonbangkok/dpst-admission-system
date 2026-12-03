"use client";

import { XCircle } from "lucide-react";
import { useApplyForm } from "../apply-form-context";

/** Staff's reason for sending the application back, shown on every step while editing. */
export function RejectionNotice() {
  const { applicationStatus, rejectionReason } = useApplyForm();
  if (applicationStatus !== "rejected") return null;

  return (
    <div
      role="alert"
      className="mb-6 bg-rose-50/65 dark:bg-rose-950/20 border border-l-4 border-rose-200 border-l-rose-500 dark:border-rose-900/65 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <div className="space-y-2 min-w-0">
          <h3 className="text-sm font-black text-rose-800 dark:text-rose-400">
            เจ้าหน้าที่ส่งใบสมัครกลับมาให้แก้ไข
          </h3>
          <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-rose-950/40 p-3">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
              สิ่งที่ต้องแก้ไข
            </span>
            <p className="text-sm font-bold text-slate-800 dark:text-white leading-relaxed whitespace-pre-line break-words">
              {rejectionReason || "กรุณาตรวจสอบข้อมูลและเอกสารแนบทั้งหมดอีกครั้งให้ถูกต้องครบถ้วน"}
            </p>
          </div>
          <p className="text-xs text-rose-700 dark:text-rose-400">
            แก้ไขข้อมูลตามที่แจ้ง แล้วกด &quot;ส่งบันทึกการแก้ไขใบสมัคร&quot; ในขั้นตอนสุดท้ายเพื่อส่งให้เจ้าหน้าที่ตรวจสอบอีกครั้ง
            ระบบจะบันทึกการแก้ไขให้อัตโนมัติระหว่างที่คุณกรอก
          </p>
        </div>
      </div>
    </div>
  );
}
