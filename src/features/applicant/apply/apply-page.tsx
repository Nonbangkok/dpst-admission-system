"use client";

import { RefreshCw } from "lucide-react";
import { ApplyFormProvider, useApplyForm } from "./apply-form-context";
import { LoginView } from "./components/login-view";
import { ApplyWizard } from "./components/apply-wizard";
import layoutStyles from "@/styles/apply-layout.module.css";

function ApplyPageContent() {
  const { step, sessionRestoring } = useApplyForm();

  if (sessionRestoring) {
    return (
      <div className={layoutStyles.loginPage}>
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600 dark:text-indigo-400" />
          <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
            กำลังกู้คืนเซสชันและข้อมูลที่กรอกไว้...
          </span>
        </div>
      </div>
    );
  }

  if (step === 0) {
    return <LoginView />;
  }

  return <ApplyWizard />;
}

export default function ApplyPage() {
  return (
    <ApplyFormProvider>
      <ApplyPageContent />
    </ApplyFormProvider>
  );
}
