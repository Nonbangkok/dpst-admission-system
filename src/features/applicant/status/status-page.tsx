"use client";

import { Suspense } from "react";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { BackLink } from "@/components/shared/back-link";
import { StatusSearchProvider } from "./status-search-context";
import { StatusSearchForm } from "./components/status-search-form";
import { StatusResults } from "./components/status-results";
import layoutStyles from "@/styles/layout.module.css";

function StatusLoading() {
  return <LoadingScreen message="กำลังโหลดระบบติดตามสถานะ..." />;
}

function StatusContent() {
  return (
    <div className={layoutStyles.pageGradient}>
      <div className={layoutStyles.gradientBar} />
      <main className={layoutStyles.contentShell}>
        <BackLink />
        <div className={layoutStyles.pageTitle}>
          <h1 className={layoutStyles.pageHeading}>ตรวจสอบสถานะการสมัครเรียน</h1>
          <p className={layoutStyles.pageDescription}>
            ป้อนเลขประจำตัวประชาชน 13 หลักเพื่อดึงข้อมูลขั้นตอนการคัดเลือกปัจจุบันและข้อความแจ้งผลเอกสารของนักเรียน
          </p>
        </div>
        <StatusSearchForm />
        <StatusResults />
      </main>
    </div>
  );
}

export default function StatusPage() {
  return (
    <Suspense fallback={<StatusLoading />}>
      <StatusSearchProvider>
        <StatusContent />
      </StatusSearchProvider>
    </Suspense>
  );
}
