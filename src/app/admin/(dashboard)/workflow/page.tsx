import React from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/server/auth/admin-session";
import { getSystemSettings } from "@/lib/system-settings";
import { getRankedApplicantsAction, getRankingChecklistAction } from "@/features/ranking/actions";
import { summarizeRegistration } from "@/lib/registration-window";
import { GitBranch } from "lucide-react";
import WorkflowClient from "./workflow-client";
import DashboardWrapper from "../dashboard-wrapper";

export const revalidate = 0; // Keep dynamic and fresh

export default async function AdminWorkflowPage() {
  // Layouts don't protect page data: check the session before any data access
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const settings = getSystemSettings();
  const rankedApplicants = await getRankedApplicantsAction();
  const checklist = await getRankingChecklistAction();

  return (
    <DashboardWrapper
      title="แผงควบคุมสถานะและระบบจัดอันดับคัดเลือก"
      subtitle="จัดการรอบขั้นตอนการรับสมัคร ประมวลผลคะแนนผู้สมัคร และจัดอันดับคัดเลือกผู้ผ่านเข้ารอบสุดท้าย"
      icon={GitBranch}
    >
      <WorkflowClient
        settings={settings}
        registration={summarizeRegistration(settings)}
        checklist={checklist}
        initialRanked={rankedApplicants}
      />
    </DashboardWrapper>
  );
}
