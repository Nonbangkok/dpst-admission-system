import React from "react";
import { Application } from "../../types";

interface ApplicantProfilePanelProps {
  application: Application;
}

export function ApplicantProfilePanel({ application }: ApplicantProfilePanelProps) {
  return (
    <div>
      <h1 className="text-md sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
        {application.firstName} {application.lastName}
        <span className="text-xs font-bold text-slate-400 font-mono">
          (ลำดับประกาศ: {application.announcementOrder})
        </span>
      </h1>
      <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 font-mono">
        เลขบัตรประชาชน: {application.nationalId} • โรงเรียนเดิม: {application.schoolName} ({application.schoolProvince})
      </p>
    </div>
  );
}
