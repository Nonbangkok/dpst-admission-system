"use client";

import { GraduationCap, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApplyForm } from "../../apply-form-context";
import layoutStyles from "@/styles/apply-layout.module.css";

export function MobileHeader() {
  const { nationalIdInput, handleLogout } = useApplyForm();

  return (
    <header className={layoutStyles.mobileHeader}>
      <div className="px-4 flex justify-between items-center w-full">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 bg-blue-50 dark:bg-indigo-950 text-blue-600 dark:text-indigo-400 rounded-lg shrink-0">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 dark:text-white text-xs leading-none truncate">
              ระบบรับสมัคร พสวท.
            </h2>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-mono truncate block">
              {nationalIdInput}
            </span>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={handleLogout}
          className="gap-1 py-1.5 px-2.5 h-auto text-[10px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 shrink-0"
        >
          <LogOut className="h-3 w-3" />
          <span>ออก</span>
        </Button>
      </div>
    </header>
  );
}
