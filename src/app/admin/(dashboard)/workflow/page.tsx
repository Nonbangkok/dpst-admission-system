import React from "react";
import { getSystemSettings } from "@/lib/system-settings";
import { getRankedApplicantsAction } from "@/features/ranking/actions";
import WorkflowClient from "./workflow-client";

export const revalidate = 0; // Keep dynamic and fresh

export default async function AdminWorkflowPage() {
  const settings = getSystemSettings();
  const rankedApplicants = await getRankedApplicantsAction();

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto w-full h-full overflow-y-auto space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-300 font-sans">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
          แผงควบคุมสถานะและระบบจัดอันดับคัดเลือก
        </h1>
        <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1">
          ปิดรับสมัครชั่วคราว ดำเนินการล็อกข้อมูล (Freeze) ประมวลผลอันดับตามกติกาทีละเฟส และดาวน์โหลดรายงานสรุป พสวท.
        </p>
      </div>

      <WorkflowClient settings={settings} initialRanked={rankedApplicants} />
    </div>
  );
}
