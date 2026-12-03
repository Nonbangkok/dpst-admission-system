"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Save, Loader2, CheckCircle, AlertCircle, Lock, Unlock, Trash2, GraduationCap } from "lucide-react";
import { updateAcademicYearAction, updateRegistrationScheduleAction } from "@/features/ranking/actions";
import type { RegistrationSummary } from "@/lib/registration-window";

/** Convert a stored UTC ISO string to a value for <input type="datetime-local"> (local time). */
function toInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

/** Convert a datetime-local value (local time) to a UTC ISO string, or null when empty. */
function toIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

type Message = { ok: boolean; text: string } | null;

const SAVE_FAILED = "บันทึกไม่สำเร็จ อาจหมดเวลาเข้าสู่ระบบหรือการเชื่อมต่อขัดข้อง กรุณาเข้าสู่ระบบใหม่แล้วลองอีกครั้ง";

interface SettingsClientProps {
  registrationOpenAt: string | null;
  registrationCloseAt: string | null;
  registration: RegistrationSummary;
  academicYear: number;
}

export default function SettingsClient({
  registrationOpenAt,
  registrationCloseAt,
  registration: initialRegistration,
  academicYear: initialAcademicYear,
}: SettingsClientProps) {
  const router = useRouter();
  const [openValue, setOpenValue] = useState(toInputValue(registrationOpenAt));
  const [closeValue, setCloseValue] = useState(toInputValue(registrationCloseAt));
  const [registration, setRegistration] = useState(initialRegistration);
  const [yearValue, setYearValue] = useState(String(initialAcademicYear));
  const [isPending, startTransition] = useTransition();
  const [scheduleMsg, setScheduleMsg] = useState<Message>(null);
  const [yearMsg, setYearMsg] = useState<Message>(null);

  const isClosed = registration.phase !== "open";
  // The deadline falls back to the REGISTRATION_DEADLINE env var when none is saved here
  const usesEnvDeadline = !registrationCloseAt && !closeValue && registration.deadline !== null;

  const saveSchedule = (clear: boolean) => {
    setScheduleMsg(null);
    const openAt = clear ? null : toIso(openValue);
    const closeAt = clear ? null : toIso(closeValue);
    startTransition(async () => {
      try {
        const res = await updateRegistrationScheduleAction(openAt, closeAt);
        if (!res.success || !res.registration) {
          setScheduleMsg({ ok: false, text: res.error || "ไม่สามารถบันทึกได้" });
          return;
        }
        if (clear) {
          setOpenValue("");
          setCloseValue("");
        }
        setRegistration(res.registration);
        setScheduleMsg({
          ok: true,
          text: `${clear ? "ล้างวันเปิด/ปิดรับสมัครเรียบร้อยแล้ว" : "บันทึกวันเปิด/ปิดรับสมัครเรียบร้อยแล้ว"} สถานะปัจจุบัน: ${res.registration.description}`,
        });
        router.refresh();
      } catch {
        setScheduleMsg({ ok: false, text: SAVE_FAILED });
      }
    });
  };

  const saveYear = () => {
    setYearMsg(null);
    const year = Number(yearValue);
    startTransition(async () => {
      try {
        const res = await updateAcademicYearAction(year);
        if (!res.success) {
          setYearMsg({ ok: false, text: res.error || "ไม่สามารถบันทึกได้" });
          return;
        }
        setYearMsg({ ok: true, text: `บันทึกปีการศึกษา ${res.academicYear} เรียบร้อยแล้ว` });
        router.refresh();
      } catch {
        setYearMsg({ ok: false, text: SAVE_FAILED });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Current open/closed status */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-l-4 border-l-slate-300 dark:border-l-zinc-600 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {isClosed ? (
            <Lock className="h-5 w-5 text-rose-500 shrink-0" />
          ) : (
            <Unlock className="h-5 w-5 text-emerald-500 shrink-0" />
          )}
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              สถานะระบบรับสมัคร: {registration.description}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              การล็อก/ปลดล็อกระบบด้วยตนเอง จัดการได้ที่เมนู{" "}
              <Link href="/admin/workflow" className="font-bold text-[#0b52a7] dark:text-blue-400 hover:underline">
                ประมวลผลจัดอันดับ
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* Schedule editor */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-l-4 border-l-[#0b52a7] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-[#0b52a7] dark:text-blue-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">กำหนดวันเปิด/ปิดรับสมัคร</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
          ก่อนวันเปิดรับสมัคร ระบบจะยังไม่รับสมัครและแสดงวันที่จะเปิดในหน้ารับสมัคร (/admission)
          วันปิดรับสมัครใช้แสดงนาฬิกานับถอยหลัง เมื่อถึงกำหนด ระบบจะปิดรับสมัครโดยอัตโนมัติ
          ยกเว้นผู้สมัครที่ถูกส่งกลับให้แก้ไข ซึ่งยังแก้ไขได้จนกว่าเจ้าหน้าที่จะปิดระบบด้วยตนเอง
          หากต้องการเปิดรับสมัครอีกครั้งหลังวันปิด ให้เลื่อนวันปิดรับสมัครออกไป หากเว้นว่างไว้ จะไม่จำกัดวันดังกล่าว
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wide mb-1.5">
              วันและเวลาเปิดรับสมัคร
            </span>
            <input
              type="datetime-local"
              value={openValue}
              onChange={(e) => setOpenValue(e.target.value)}
              disabled={isPending}
              className="w-full py-2.5 px-3 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 rounded-none text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0b52a7]/30"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wide mb-1.5">
              วันและเวลาปิดรับสมัคร
            </span>
            <input
              type="datetime-local"
              value={closeValue}
              onChange={(e) => setCloseValue(e.target.value)}
              disabled={isPending}
              className="w-full py-2.5 px-3 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 rounded-none text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0b52a7]/30"
            />
          </label>
        </div>

        {usesEnvDeadline && (
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
            ขณะนี้ใช้วันปิดรับสมัครจากตัวแปร REGISTRATION_DEADLINE บนเซิร์ฟเวอร์ หากบันทึกวันปิดรับสมัครที่นี่ จะใช้วันที่บันทึกแทน
          </p>
        )}

        <StatusMessage msg={scheduleMsg} />

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            onClick={() => saveSchedule(false)}
            disabled={isPending || (!openValue && !closeValue && !registrationOpenAt && !registrationCloseAt)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0b52a7] hover:bg-[#08407f] disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white font-bold text-sm shadow-sm cursor-pointer disabled:cursor-not-allowed transition-all"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            บันทึกวันเปิด/ปิดรับสมัคร
          </button>
          <button
            onClick={() => saveSchedule(true)}
            disabled={isPending || (!openValue && !closeValue && !registrationOpenAt && !registrationCloseAt)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 font-bold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Trash2 className="h-4 w-4" />
            ล้างวันที่
          </button>
        </div>
      </div>

      {/* Academic year */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-l-4 border-l-yellow-400 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-[#0b52a7] dark:text-blue-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">ปีการศึกษาที่รับสมัคร</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
          ปีการศึกษา (พ.ศ.) ที่แสดงในหน้าแรก และในคำรับรองของใบสมัคร
        </p>
        <label className="block">
          <span className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wide mb-1.5">
            ปีการศึกษา (พ.ศ.)
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={2560}
            max={2700}
            value={yearValue}
            onChange={(e) => setYearValue(e.target.value)}
            disabled={isPending}
            className="w-full sm:w-40 py-2.5 px-3 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 rounded-none text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0b52a7]/30"
          />
        </label>

        <StatusMessage msg={yearMsg} />

        <button
          onClick={saveYear}
          disabled={isPending || !yearValue}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0b52a7] hover:bg-[#08407f] disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white font-bold text-sm shadow-sm cursor-pointer disabled:cursor-not-allowed transition-all"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          บันทึกปีการศึกษา
        </button>
      </div>
    </div>
  );
}

function StatusMessage({ msg }: { msg: Message }) {
  if (!msg) return null;
  return (
    <div
      className={`flex items-center gap-2 p-3 text-xs font-semibold border ${
        msg.ok
          ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300"
          : "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300"
      }`}
    >
      {msg.ok ? <CheckCircle className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
      {msg.text}
    </div>
  );
}
