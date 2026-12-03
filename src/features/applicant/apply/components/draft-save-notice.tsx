"use client";

import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useApplyForm } from "../apply-form-context";

/** Tells the applicant when their changes were not (fully) saved to the server. */
export function DraftSaveNotice() {
  const { draftSave, hasUnsentEdits, errorMsg } = useApplyForm();

  let message: string | null = null;
  let tone: "error" | "warning" = "warning";
  if (draftSave.status === "error") {
    tone = "error";
    message = `บันทึกแบบร่างลงระบบไม่สำเร็จ: ${draftSave.message} — ข้อมูลยังเก็บไว้ในเครื่องนี้ชั่วคราว ระบบจะลองบันทึกอีกครั้งเมื่อคุณแก้ไขข้อมูล`;
  } else if (draftSave.status === "saved" && draftSave.warning && draftSave.warning !== errorMsg) {
    message = `${draftSave.warning} (ข้อมูลส่วนอื่นบันทึกเรียบร้อยแล้ว)`;
  } else if (draftSave.status === "local" && hasUnsentEdits) {
    message =
      'การแก้ไขของคุณยังไม่ถูกส่งให้เจ้าหน้าที่และเก็บไว้ในเครื่องนี้เท่านั้น กรุณากด "ส่งบันทึกการแก้ไขใบสมัคร" ในขั้นตอนสุดท้ายเมื่อแก้ไขเสร็จ';
  }
  if (!message) return null;

  return (
    <Alert
      variant={tone === "error" ? "destructive" : "default"}
      className={
        tone === "error"
          ? "mb-6 border-rose-100 dark:border-rose-950/50 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400"
          : "mb-6 border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300"
      }
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <AlertDescription className="text-xs">{message}</AlertDescription>
    </Alert>
  );
}
