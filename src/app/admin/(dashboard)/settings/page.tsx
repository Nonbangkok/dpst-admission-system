import React from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/server/auth/admin-session";
import { CalendarClock } from "lucide-react";
import { getSystemSettings } from "@/lib/system-settings";
import { isRegistrationClosed } from "@/lib/registration-window";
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
      subtitle="กำหนดวันปิดรับสมัครที่ใช้แสดงนาฬิกานับถอยหลังในหน้ารับสมัคร"
      icon={CalendarClock}
    >
      <SettingsClient
        registrationCloseAt={settings.registrationCloseAt ?? null}
        isRegistrationClosed={isRegistrationClosed(settings)}
      />
    </DashboardWrapper>
  );
}
