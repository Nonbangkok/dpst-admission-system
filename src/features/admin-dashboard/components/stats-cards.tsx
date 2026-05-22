import React from "react";
import { Users, FileText, CheckCircle, AlertCircle, Calculator } from "lucide-react";

interface StatsCardsProps {
  stats: {
    total: number;
    draft: number;
    submitted: number;
    approved: number;
    rejected: number;
  };
}

export function StatsCards({ stats }: StatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 md:gap-6">
      {/* Total Applications Card */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-16 h-16 bg-slate-500/5 rounded-bl-3xl group-hover:bg-slate-500/10 transition-colors" />
        <div className="p-2.5 bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-slate-400 rounded-xl w-fit">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">ใบสมัครทั้งหมด</p>
          <h3 className="text-2xl md:text-3xl font-black text-slate-950 dark:text-white mt-1">
            {stats.total.toLocaleString()}
          </h3>
        </div>
      </div>

      {/* Drafts Card */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-bl-3xl group-hover:bg-blue-500/10 transition-colors" />
        <div className="p-2.5 bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 rounded-xl w-fit">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">บันทึกแบบร่าง</p>
          <h3 className="text-2xl md:text-3xl font-black text-blue-600 dark:text-blue-400 mt-1">
            {stats.draft.toLocaleString()}
          </h3>
        </div>
      </div>

      {/* Submitted Card */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-bl-3xl group-hover:bg-amber-500/10 transition-colors" />
        <div className="p-2.5 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 rounded-xl w-fit animate-pulse">
          <Calculator className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">ส่งใบสมัครแล้ว</p>
          <h3 className="text-2xl md:text-3xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {stats.submitted.toLocaleString()}
          </h3>
        </div>
      </div>

      {/* Approved Card */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-bl-3xl group-hover:bg-emerald-500/10 transition-colors" />
        <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-xl w-fit">
          <CheckCircle className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">อนุมัติผ่านเกณฑ์</p>
          <h3 className="text-2xl md:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.approved.toLocaleString()}
          </h3>
        </div>
      </div>

      {/* Rejected Card */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-16 h-16 bg-rose-500/5 rounded-bl-3xl group-hover:bg-rose-500/10 transition-colors" />
        <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-xl w-fit">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">ตีกลับแก้ไขเอกสาร</p>
          <h3 className="text-2xl md:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {stats.rejected.toLocaleString()}
          </h3>
        </div>
      </div>
    </div>
  );
}
