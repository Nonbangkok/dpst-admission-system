import React from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/server/auth/admin-session";
import { CalendarClock } from "lucide-react";
import { getAcademicYear, getSystemSettings } from "@/lib/system-settings";
import { summarizeRegistration } from "@/lib/registration-window";
import DashboardWrapper from "../dashboard-wrapper";
import SettingsClient from "./settings-client";

export const revalidate = 0; // Always read the latest settings

export default async function AdminSettingsPage() {
  // Layouts don't protect page data: check the session before any data access
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const settings = getSystemSettings();

  return (
    <DashboardWrapper
      title="ตั้งค่าการรับสมัคร"
      subtitle="กำหนดวันเปิด/ปิดรับสมัคร และปีการศึกษาที่แสดงในเว็บไซต์และใบสมัคร"
      icon={CalendarClock}
    >
      <SettingsClient
        registrationOpenAt={settings.registrationOpenAt ?? null}
        registrationCloseAt={settings.registrationCloseAt ?? null}
        registration={summarizeRegistration(settings)}
        academicYear={getAcademicYear(settings)}
      />
    </DashboardWrapper>
  );
}
