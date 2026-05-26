"use client";

import Link from "next/link";
import {
  Check,
  AlertTriangle,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useApplyForm } from "../apply-form-context";
import layoutStyles from "@/styles/apply-layout.module.css";
import formStyles from "@/styles/form.module.css";
import { cn } from "@/lib/utils";

export function LoginView() {
  const {
    nationalIdInput,
    setNationalIdInput,
    isValidNationalId,
    errorMsg,
    loading,
    handleLogin,
  } = useApplyForm();

  return (
    <div className={layoutStyles.loginPage}>
      <Card className={cn(formStyles.loginCard, "gap-0 py-8")}>
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-bl-full" />

        <CardContent className="flex flex-col items-center mb-8 text-center space-y-3 pt-0">
          <div className="flex items-center gap-3.5 p-4 bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800/50 rounded-2xl shadow-sm mb-2 shrink-0">
            <img src="/dpste_logo.png" alt="DPSTE Seal" className="h-12 w-auto object-contain shrink-0" />
            <img src="/dpste.png" alt="DPSTE Logo" className="h-8 w-auto object-contain shrink-0" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            สมัครออนไลน์โครงการ พสวท.
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-xs">
            ระบุเลขบัตรประชาชนของคุณเพื่อลงทะเบียนสมัครใหม่ หรือเพื่อล็อกอินกลับเข้ามาแก้ไขประวัติเดิมของคุณ
          </p>
        </CardContent>

        <CardContent className="pt-0">
          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <Label className="text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-2">
                เลขประจำตัวประชาชน (13 หลัก)
              </Label>
              <div className="relative">
                <Input
                  type="text"
                  maxLength={13}
                  placeholder="กรอกเลขประจำตัวประชาชน"
                  value={nationalIdInput}
                  onChange={(e) =>
                    setNationalIdInput(e.target.value.replace(/[^0-9]/g, ""))
                  }
                  className="py-3.5 px-4 text-center tracking-widest text-lg font-mono h-auto bg-slate-50 dark:bg-zinc-800/50"
                  required
                />
                {nationalIdInput.length === 13 && (
                  <div className="absolute right-3.5 top-3.5">
                    {isValidNationalId ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : (
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600"
                        title="Checksum ไม่ถูกต้อง"
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                )}
              </div>
              {nationalIdInput.length === 13 && !isValidNationalId && (
                <p className={formStyles.fieldError}>
                  กรุณากรอกเลขประจำตัวประชาชนให้ถูกต้อง
                </p>
              )}
            </div>

            {errorMsg && (
              <Alert variant="destructive" className="border-rose-100 dark:border-rose-950/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              disabled={loading || !isValidNationalId}
              className="w-full py-4 h-auto font-bold rounded-xl gap-2"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <span>เข้าสู่หน้าใบสมัคร</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-8 text-center">
            <Link
              href="/"
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 transition-colors"
            >
              กลับไปยังหน้าหลักระบบ
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
