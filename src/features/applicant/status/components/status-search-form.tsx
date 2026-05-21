"use client";

import { Search, CheckCircle2, ShieldAlert, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useStatusSearch } from "../status-search-context";
import statusStyles from "@/styles/status.module.css";
export function StatusSearchForm() {
  const {
    nationalId,
    setNationalId,
    loading,
    errorMsg,
    isValidId,
    onSubmit,
  } = useStatusSearch();

  return (
    <div className={statusStyles.searchCard}>
      <div className={statusStyles.searchCardAccent} />

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="search-national-id" className="uppercase tracking-wider text-xs font-bold">
            เลขประจำตัวประชาชน (13 หลัก)
          </Label>
          <div className="flex flex-col sm:flex-row gap-3 mt-2">
            <div className="relative flex-1">
              <Input
                id="search-national-id"
                type="text"
                maxLength={13}
                placeholder="กรอกเลขประจำตัวประชาชน"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value.replace(/[^0-9]/g, ""))}
                className="py-3.5 h-auto font-mono text-center tracking-widest text-lg"
                required
              />
              {nationalId.length === 13 && (
                <div className="absolute right-3.5 top-3.5">
                  {isValidId ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  ) : (
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600"
                      title="Checksum ไม่ถูกต้อง"
                    >
                      <ShieldAlert className="h-4 w-4" />
                    </span>
                  )}
                </div>
              )}
            </div>
            <Button
              type="submit"
              disabled={loading || !isValidId}
              className="py-3.5 h-auto font-bold whitespace-nowrap"
            >
              {loading ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <Search className="h-5 w-5" />
                  <span>ตรวจสอบสถานะ</span>
                </>
              )}
            </Button>
          </div>
          {nationalId.length === 13 && !isValidId && (
            <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              เลขประจำตัวประชาชนไม่ถูกต้องตามหลักการคำนวณ กรุณากรอกเลขให้ถูกต้อง
            </p>
          )}
        </div>

        {errorMsg && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}
      </form>
    </div>
  );
}
