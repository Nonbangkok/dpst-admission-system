"use client";

import { Suspense } from "react";
import { RefreshCw } from "lucide-react";
import { BackLink } from "@/components/shared/back-link";
import { StatusSearchProvider } from "./status-search-context";
import { StatusSearchForm } from "./components/status-search-form";
import { StatusResults } from "./components/status-results";
import layoutStyles from "@/styles/layout.module.css";

function StatusLoading() {
  return (
    <div className={`${layoutStyles.pageGradient} flex items-center justify-center p-4`}>
      <div className="flex flex-col items-center gap-3">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600 dark:text-indigo-400" />
        <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
          กำลังโหลดระบบติดตามสถานะ...
        </span>
      </div>
    </div>
  );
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
