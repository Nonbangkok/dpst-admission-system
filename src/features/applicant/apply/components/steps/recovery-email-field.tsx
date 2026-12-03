"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { changeRecoveryEmail } from "@/features/applicant/actions";
import { useApplyForm } from "../../apply-form-context";
import { formStyles } from "../../form-ui";
import { cn } from "@/lib/utils";

/**
 * The email is where password-reset PINs go, so it is shown read-only here and only
 * changes after the applicant confirms their current password.
 */
export function RecoveryEmailField() {
  const { contactAddress, setContactAddress } = useApplyForm();
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const close = () => {
    setEditing(false);
    setNewEmail("");
    setCurrentPassword("");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await changeRecoveryEmail({ currentPassword, newEmail });
      if (!res.success) {
        setError(res.error || "เปลี่ยนอีเมลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      const saved = ("email" in res && res.email) || newEmail.trim();
      setContactAddress((prev) => ({ ...prev, email: saved }));
      setSuccess(("message" in res && res.message) || "เปลี่ยนอีเมลเรียบร้อยแล้ว");
      close();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sm:col-span-1">
      <Label htmlFor="email" className={formStyles.fieldLabel}>อีเมล</Label>
      <Input
        id="email"
        type="email"
        readOnly
        value={contactAddress.email}
        placeholder="ยังไม่มีอีเมล"
        className={cn(formStyles.fieldInput, "h-auto py-3 text-slate-500 dark:text-zinc-400 cursor-default")}
      />
      <span className={formStyles.fieldHint}>
        ใช้รับรหัส PIN เมื่อลืมรหัสผ่าน{" "}
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setSuccess(null);
              setEditing(true);
            }}
            className="font-bold text-[#0b52a7] dark:text-blue-400 underline cursor-pointer"
          >
            เปลี่ยนอีเมล
          </button>
        )}
      </span>
      {success && !editing && (
        <p className="mt-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{success}</p>
      )}

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="mt-3 p-3 space-y-3 border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/40"
        >
          <div>
            <Label htmlFor="newRecoveryEmail" className={formStyles.fieldLabel}>อีเมลใหม่</Label>
            <Input
              id="newRecoveryEmail"
              type="email"
              autoComplete="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className={cn(formStyles.fieldInput, "h-auto py-2")}
            />
          </div>
          <div>
            <Label htmlFor="recoveryEmailPassword" className={formStyles.fieldLabel}>
              รหัสผ่านปัจจุบัน
            </Label>
            <Input
              id="recoveryEmailPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={cn(formStyles.fieldInput, "h-auto py-2")}
            />
          </div>
          {error && <p className={formStyles.fieldError}>{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving} className="rounded-none text-xs font-bold bg-[#0b52a7] hover:bg-[#08407f]">
              {saving ? "กำลังบันทึก..." : "บันทึกอีเมลใหม่"}
            </Button>
            <Button type="button" variant="outline" onClick={close} disabled={saving} className="rounded-none text-xs">
              ยกเลิก
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
