"use client";

import { GraduationCap, Check, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APPLY_STEPS } from "../../constants";
import { useApplyForm } from "../../apply-form-context";
import layoutStyles from "@/styles/apply-layout.module.css";
import { cn } from "@/lib/utils";

export function DesktopSidebar() {
  const {
    step,
    nationalIdInput,
    draftSaving,
    handleLogout,
    visitedSteps,
    stepValidities,
    goToStep,
  } = useApplyForm();

  return (
    <aside className={layoutStyles.sidebar}>
      <div className={layoutStyles.sidebarHeader}>
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 dark:bg-indigo-950 text-blue-600 dark:text-indigo-400 rounded-lg shrink-0">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm leading-tight">
              ระบบรับสมัคร พสวท. (สู่ความเป็นเลิศ)
            </h2>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono block truncate">
              ผู้สมัคร: {nationalIdInput}
            </span>
          </div>
        </div>
      </div>

      <nav className={layoutStyles.sidebarNav}>
        <div className="relative flex flex-col gap-1">
          <div className={layoutStyles.stepConnector} />
          <div
            className={layoutStyles.stepConnectorActive}
            style={{ height: `${((step - 1) / 5) * (100 - 100 / 6)}%` }}
          />

          {APPLY_STEPS.map((s) => {
            const Icon = s.icon;
            const isCurrent = step === s.id;
            const isVisited = visitedSteps[s.id];
            const isValid = stepValidities[s.id];

            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(s.id)}
                className={cn(
                  "w-full text-left relative flex items-center gap-3 py-3 px-2 rounded-xl transition-all duration-200 focus:outline-none",
                  isCurrent
                    ? "bg-blue-50/80 dark:bg-blue-950/20"
                    : "hover:bg-slate-50 dark:hover:bg-zinc-800/30"
                )}
              >
                <div
                  className={cn(
                    "relative z-10 h-11 w-11 rounded-xl flex items-center justify-center border-2 transition-all duration-300 shrink-0",
                    isCurrent
                      ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/25"
                      : isVisited
                        ? isValid
                          ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 shadow-sm"
                        : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-400 dark:text-zinc-500"
                  )}
                >
                  {isVisited && isValid && !isCurrent ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <Icon className="h-5 w-5" />
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                    ขั้นตอนที่ {s.id}
                  </span>
                  <span
                    className={cn(
                      "text-xs font-bold transition-colors",
                      isCurrent
                        ? "text-blue-700 dark:text-blue-400"
                        : isVisited
                          ? isValid
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                          : "text-slate-400 dark:text-zinc-500"
                    )}
                  >
                    {s.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      <div className={layoutStyles.sidebarFooter}>
        <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-zinc-500 font-semibold mb-2">
          <span>ความคืบหน้า</span>
          <span>{Math.round(((step - 1) / 5) * 100)}%</span>
        </div>
        <div className={layoutStyles.progressBar}>
          <div
            className={layoutStyles.progressFill}
            style={{ width: `${((step - 1) / 5) * 100}%` }}
          />
        </div>
        {draftSaving && (
          <p className="text-[9px] text-slate-400 dark:text-zinc-500 mt-2 text-center">
            กำลังบันทึกแบบร่าง...
          </p>
        )}
      </div>

      <div className={layoutStyles.sidebarFooter}>
        <Button
          type="button"
          variant="outline"
          onClick={handleLogout}
          className="w-full gap-1.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 border-rose-100 dark:border-rose-950/30"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>ออกจากระบบ</span>
        </Button>
      </div>
    </aside>
  );
}
