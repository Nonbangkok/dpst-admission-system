"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Lock } from "lucide-react";
import { formatThaiDateTime, type RegistrationPhase } from "@/lib/registration-window";

function getRemaining(target: number) {
  const diff = Math.max(0, target - Date.now());
  return {
    d: Math.floor(diff / 86_400_000),
    h: Math.floor((diff % 86_400_000) / 3_600_000),
    m: Math.floor((diff % 3_600_000) / 60_000),
    s: Math.floor((diff % 60_000) / 1000),
  };
}

function toTime(iso: string | null): number | null {
  const parsed = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(parsed) ? null : parsed;
}

export function RegistrationCountdown({
  deadline,
  openAt,
  initialPhase,
}: {
  deadline: string | null;
  openAt: string | null;
  /** The phase when the server rendered the page; the client clock takes over after mount. */
  initialPhase: RegistrationPhase;
}) {
  const deadlineTime = toTime(deadline);
  const openTime = toTime(openAt);
  const closedManually = initialPhase === "closed_manually";

  // `now` stays null until mounted to avoid SSR/CSR hydration mismatch.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (closedManually || (deadlineTime === null && openTime === null)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the client clock is unknown until mount
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [closedManually, deadlineTime, openTime]);

  let phase = initialPhase;
  if (!closedManually && now !== null) {
    if (openTime !== null && now < openTime) phase = "not_open_yet";
    else if (deadlineTime !== null && now >= deadlineTime) phase = "closed_by_deadline";
    else phase = "open";
  }

  // Manually closed or the deadline has passed
  if (phase === "closed_manually" || phase === "closed_by_deadline") {
    return (
      <div className="flex items-center gap-3 border border-rose-200 dark:border-rose-900/50 border-l-4 border-l-rose-500 bg-rose-50/70 dark:bg-rose-950/20 p-4">
        <Lock className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
        <div>
          <p className="text-sm font-black text-rose-700 dark:text-rose-300">ปิดรับสมัครแล้ว</p>
          <p className="text-xs text-rose-600/80 dark:text-rose-400/80">
            ระบบปิดรับใบสมัครสำหรับรอบนี้แล้ว ขอบคุณที่ให้ความสนใจ
          </p>
        </div>
      </div>
    );
  }

  const notOpenYet = phase === "not_open_yet" && openTime !== null;
  const target = notOpenYet ? openTime : deadlineTime;

  // Open with no deadline configured → render nothing
  if (target === null) return null;

  const r = now !== null ? getRemaining(target) : null;
  const units: { label: string; value: number | undefined }[] = [
    { label: "วัน", value: r?.d },
    { label: "ชั่วโมง", value: r?.h },
    { label: "นาที", value: r?.m },
    { label: "วินาที", value: r?.s },
  ];
  // A fixed time zone, so the server and the browser render the same text
  const targetLabel = formatThaiDateTime(new Date(target).toISOString());

  return (
    <div className="border border-l-4 border-[#0b52a7] border-l-yellow-400 bg-[#0b52a7] text-white shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <CalendarClock className="h-6 w-6 text-yellow-400 shrink-0" />
          <div>
            <p className="text-[10px] font-black tracking-[0.15em] text-yellow-400 uppercase">
              {notOpenYet ? "ยังไม่เปิดรับสมัคร · จะเปิดรับสมัครในอีก" : "เหลือเวลารับสมัครอีก"}
            </p>
            <p className="text-xs text-white/70">
              {notOpenYet ? `เปิดรับสมัคร ${targetLabel}` : `ปิดรับ ${targetLabel}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {units.map((u) => (
            <div
              key={u.label}
              className="min-w-[58px] bg-white/10 border border-white/15 px-2 py-1.5 text-center"
            >
              <p className="text-xl sm:text-2xl font-black tabular-nums leading-none">
                {u.value === undefined ? "--" : String(u.value).padStart(2, "0")}
              </p>
              <p className="text-[9px] font-bold text-white/60 uppercase tracking-wide mt-1">
                {u.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
