"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  toggleRegistrationClosedAction,
  runRankingAction,
  exportRankedExcelAction,
  resetWorkflowAction,
} from "@/features/ranking/actions";
import { SystemSettings } from "@/lib/system-settings";
import {
  Lock,
  Unlock,
  Archive,
  Award,
  Download,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Check,
  AlertTriangle,
  Loader2,
  FileSpreadsheet
} from "lucide-react";

interface WorkflowClientProps {
  settings: SystemSettings;
  initialRanked: any[];
}

export default function WorkflowClient({ settings: initialSettings, initialRanked }: WorkflowClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [settings, setSettings] = useState<SystemSettings>(initialSettings);
  const [rankedList, setRankedList] = useState<any[]>(initialRanked);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Handle Toggle Registration Open/Closed
  const handleToggleRegistration = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      try {
        const res = await toggleRegistrationClosedAction();
        if (res.success && res.settings) {
          setSettings(res.settings);
          setSuccessMessage(
            res.settings.isRegistrationClosed
              ? "ปิดระบบรับสมัครออนไลน์เรียบร้อยแล้ว (ล็อกการยื่น/แก้ไขข้อมูลทั้งหมด)"
              : "เปิดระบบรับสมัครออนไลน์อีกครั้งเรียบร้อยแล้ว"
          );
          router.refresh();
        }
      } catch (err: any) {
        setErrorMessage(err.message || "เกิดข้อผิดพลาดในการปรับปรุงสถานะการรับสมัคร");
      }
    });
  };



  // Handle Run Ranking Calculations
  const handleRunRanking = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      try {
        const res = await runRankingAction();
        if (res.success) {
          if (res.settings) setSettings(res.settings);
          setSuccessMessage(`คำนวณและประมวลผลจัดอันดับเรียบร้อยแล้ว! คัดเลือกและจัดเรียงเรียบร้อย ${res.count} คน`);
          // Fetch updated ranked list
          router.refresh();
          // Timeout to allow server cache to invalidate
          setTimeout(async () => {
            const { getRankedApplicantsAction } = await import("@/features/ranking/actions");
            const updated = await getRankedApplicantsAction();
            setRankedList(updated);
          }, 300);
        } else {
          setErrorMessage(res.error || "เกิดข้อผิดพลาดในการประมวลผลจัดอันดับ");
        }
      } catch (err: any) {
        setErrorMessage(err.message || "เกิดข้อผิดพลาดทางเทคนิคในการจัดอันดับ");
      }
    });
  };

  // Handle Export Excel & Download
  const handleExportExcel = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      try {
        const res = await exportRankedExcelAction();
        if (res.success && res.data) {
          setSuccessMessage("ส่งออกไฟล์รายงาน พสวท. เรียบร้อยแล้ว กำลังเริ่มดาวน์โหลด...");
          
          // Trigger file download in browser
          const base64Data = res.data;
          const blobUrl = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${base64Data}`;
          const link = document.createElement("a");
          link.href = blobUrl;
          link.download = `DPST_Ranked_Report_2026_${new Date().toISOString().split("T")[0]}.xlsx`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          router.refresh();
        } else {
          setErrorMessage(res.error || "เกิดข้อผิดพลาดในการส่งออก Excel");
        }
      } catch (err: any) {
        setErrorMessage(err.message || "เกิดข้อผิดพลาดในการส่งออกไฟล์ Excel");
      }
    });
  };

  // Handle System Reset (Developer/Admin Correction Workflow)
  const handleResetWorkflow = () => {
    if (
      !confirm(
        "คำเตือนความปลอดภัย:\n\nการกระทำนี้จะรีเซ็ตสถานะระบบกลับไปเริ่มต้นและเปลี่ยนผู้สมัครที่มีสถานะ (Ranked, Exported) กลับมาเป็น 'อนุมัติแล้ว' (Approved) เพื่อให้คุณแก้ไขรายละเอียดได้อีกครั้ง\n\nคุณแน่ใจว่าต้องการรีเซ็ตระบบใช่หรือไม่?"
      )
    ) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      try {
        const res = await resetWorkflowAction();
        if (res.success) {
          if (res.settings) setSettings(res.settings);
          setRankedList([]);
          setSuccessMessage("ระบบรับสมัครและจัดอันดับถูกย้อนกลับสู่สถานะเปิดใบสมัครเสร็จสิ้น");
          router.refresh();
        } else {
          setErrorMessage(res.error || "เกิดข้อผิดพลาดในการรีเซ็ตระบบ");
        }
      } catch (err: any) {
        setErrorMessage(err.message || "เกิดข้อผิดพลาดในการรีเซ็ตระบบรับสมัคร");
      }
    });
  };

  // Filter ranked candidates
  const filteredApplicants = rankedList.filter((app) => {
    const fullName = `${app.firstName} ${app.lastName}`.toLowerCase();
    const examId = app.examId?.toLowerCase() || "";
    const school = app.schoolName?.toLowerCase() || "";
    const search = searchQuery.toLowerCase();
    return fullName.includes(search) || examId.includes(search) || school.includes(search);
  });

  return (
    <div className="space-y-8">
      {/* Alert Notifications */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/20 text-rose-800 dark:text-rose-400 rounded-2xl border border-rose-200/50 dark:border-rose-950/30 flex items-start gap-3 animate-in fade-in duration-200">
          <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">การดำเนินการล้มเหลว</p>
            <p className="text-xs font-semibold mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400 rounded-2xl border border-emerald-200/50 dark:border-emerald-950/30 flex items-start gap-3 animate-in fade-in duration-200">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">การดำเนินการสำเร็จ</p>
            <p className="text-xs font-semibold mt-0.5">{successMessage}</p>
          </div>
        </div>
      )}

      {/* Grid of Steps */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Step 1 Card */}
        <div className={`bg-white dark:bg-zinc-900 border rounded-3xl p-6 shadow-sm flex flex-col justify-between transition-all duration-200 ${
          settings.isRegistrationClosed ? "border-emerald-500/35 bg-emerald-500/[0.01]" : "border-slate-200/60 dark:border-zinc-800"
        }`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 rounded-full font-mono">
                ขั้นตอนที่ 1
              </span>
              {settings.isRegistrationClosed ? (
                <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Check className="h-3 w-3" /> ล็อกระบบแล้ว
                </span>
              ) : (
                <span className="text-[10px] font-extrabold text-amber-500 flex items-center gap-1 animate-pulse">
                  <Clock className="h-3 w-3" /> เปิดรับสมัคร
                </span>
              )}
            </div>
            
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                {settings.isRegistrationClosed ? <Lock className="h-4.5 w-4.5 text-emerald-500" /> : <Unlock className="h-4.5 w-4.5 text-slate-400" />}
                ล็อกฟอร์มสมัครเรียน
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 leading-relaxed">
                ปิดรับสมัครเพื่อล็อกการกรอกใบสมัคร รักษาสิทธิ์ และป้องกันการแก้ไขของนักเรียนขณะจัดประมวลผลอันดับ
              </p>
            </div>
          </div>

          <button
            onClick={handleToggleRegistration}
            disabled={isPending}
            className={`w-full mt-6 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              settings.isRegistrationClosed
                ? "bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-950/20"
            } disabled:opacity-50`}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : settings.isRegistrationClosed ? (
              <>
                <Unlock className="h-3.5 w-3.5" />
                เปิดรับสมัครใหม่
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                ปิดระบบรับสมัคร
              </>
            )}
          </button>
        </div>

        {/* Step 2 Card */}
        <div className={`bg-white dark:bg-zinc-900 border rounded-3xl p-6 shadow-sm flex flex-col justify-between transition-all duration-200 ${
          settings.isRanked ? "border-emerald-500/35 bg-emerald-500/[0.01]" : "border-slate-200/60 dark:border-zinc-800"
        }`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 rounded-full font-mono">
                ขั้นตอนที่ 2
              </span>
              {settings.isRanked ? (
                <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Check className="h-3 w-3" /> ประมวลผลแล้ว
                </span>
              ) : (
                <span className="text-[10px] font-extrabold text-slate-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> รอดำเนินการ
                </span>
              )}
            </div>
            
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="h-4.5 w-4.5 text-slate-400" />
                ประมวลผลจัดอันดับ
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 leading-relaxed">
                รันระบบ Engine จัดเรียงตามกฎเกณฑ์วิทยาลับ 9 ขั้น (Tie-breaker) โดยนำเข้าและร่วมกับคะแนนสอบรอบแรก
              </p>
            </div>
          </div>

          <button
            onClick={handleRunRanking}
            disabled={isPending || !settings.isRegistrationClosed}
            className={`w-full mt-6 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              settings.isRanked && settings.isRegistrationClosed
                ? "bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-950/20"
                : !settings.isRegistrationClosed
                ? "bg-slate-100 dark:bg-zinc-800 text-slate-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-950/20"
            } disabled:opacity-50`}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : settings.isRanked ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                ประมวลใหม่ (Rerun)
              </>
            ) : (
              <>
                <Award className="h-3.5 w-3.5" />
                ประมวลผล (Run Engine)
              </>
            )}
          </button>
        </div>

        {/* Step 3 Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between transition-all duration-200">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 rounded-full font-mono">
                ขั้นตอนที่ 3
              </span>
              <span className="text-[10px] font-extrabold text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3" /> ปลายทาง
              </span>
            </div>
            
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Download className="h-4.5 w-4.5 text-slate-400" />
                ดาวน์โหลดผลคัดเลือก
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 leading-relaxed">
                ส่งออกตารางใบสมัครทั้งหมดที่จัดเรียงเสร็จสมบูรณ์ลงไฟล์ Excel ตามโครงสร้างคอลัมน์ A ถึง N ตามระเบียบการ
              </p>
            </div>
          </div>

          <button
            onClick={handleExportExcel}
            disabled={isPending || !settings.isRanked}
            className={`w-full mt-6 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              !settings.isRanked
                ? "bg-slate-100 dark:bg-zinc-800 text-slate-400 cursor-not-allowed"
                : "bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-950/20"
            } disabled:opacity-50`}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <FileSpreadsheet className="h-3.5 w-3.5" />
                ดาวน์โหลด Excel (A-N)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Warnings & Help Notes */}
      <div className="p-5 bg-amber-500/5 dark:bg-amber-500/[0.02] border border-amber-500/10 rounded-3xl flex items-start gap-4">
        <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <h4 className="text-xs font-bold text-amber-800 dark:text-amber-500">หมายเหตุสำคัญสำหรับการประมวลผลจัดอันดับ:</h4>
          <ul className="list-disc pl-4 text-[11px] font-semibold text-amber-700/80 dark:text-zinc-400 space-y-1">
            <li>นักเรียนที่จะเข้าสู่ขั้นตอนประมวลผลจัดอันดับ (Run Ranking) จะต้องผ่านการ "อนุมัติหลักฐาน" (Approved) ในหน้าตรวจสอบคู่ขนานทั้งหมดแล้วเท่านั้น</li>
            <li>คะแนนสอบของวิชาคณิตศาสตร์และวิทยาศาสตร์จะต้องนำเข้าในเมนู "นำเข้าคะแนนภายนอก" ก่อนเริ่มรันประมวลผล หากไม่มีคะแนนจะคำนวณเป็น 0</li>
            <li>หากผลการเรียนเฉลี่ยและคะแนนเท่ากันทุกวิชา ระบบจะทำการเปรียบเทียบในระดับ Tie-breaker ลำดับที่ 9 (ลำดับรายชื่อตามประกาศ พสวท. รอบแรก โดยมีค่าที่เล็กกว่าได้รับสิทธิ์ก่อน)</li>
          </ul>
        </div>
      </div>

      {/* Ranked Applicants Datatable */}
      {settings.isRanked && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="h-5 w-5 text-indigo-500" />
                สรุปอันดับผลการประเมินคัดเลือกอย่างเป็นทางการ ({rankedList.length} คน)
              </h2>
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 mt-1">
                การจัดอันดับได้รับการประมวลผลเรียบร้อยแล้ว แสดงผลตามเกณฑ์คะแนนเฉลี่ยถ่วงน้ำหนักและผลสอบ พสวท.
              </p>
            </div>
            
            {/* Search filter */}
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="ค้นชื่อ, โรงเรียน หรือเลขที่สอบ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs font-semibold pl-10 pr-4 py-2 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-indigo-500 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-zinc-800/80">
            {filteredApplicants.length > 0 ? (
              <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-zinc-800/40 border-b border-slate-100 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 font-bold uppercase">
                    <th className="py-3.5 px-4 font-bold text-center w-16">อันดับ</th>
                    <th className="py-3.5 px-4 font-bold text-center w-28">เลขประจำตัวสอบ</th>
                    <th className="py-3.5 px-4 font-bold">ชื่อ-นามสกุล</th>
                    <th className="py-3.5 px-4 font-bold">โรงเรียนเดิม</th>
                    <th className="py-3.5 px-4 font-bold text-center">คะแนนสอบรวม</th>
                    <th className="py-3.5 px-4 font-bold text-center">คณิตสอบ</th>
                    <th className="py-3.5 px-4 font-bold text-center">วิทย์สอบ</th>
                    <th className="py-3.5 px-4 font-bold text-center">ลำดับประกาศ</th>
                    <th className="py-3.5 px-4 font-bold text-center">GPA คณิต</th>
                    <th className="py-3.5 px-4 font-bold text-center">GPA วิทย์</th>
                    <th className="py-3.5 px-4 font-bold text-center">GPA คณิต+วิทย์</th>
                    <th className="py-3.5 px-4 font-bold text-center">GPA อังกฤษ</th>
                    <th className="py-3.5 px-4 font-bold text-center">GPAX รวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50">
                  {filteredApplicants.map((app) => {
                    const isTopThree = app.rank <= 3;
                    const badgeStyles =
                      app.rank === 1
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 font-black"
                        : app.rank === 2
                        ? "bg-slate-200 text-slate-800 dark:bg-zinc-800 dark:text-zinc-300 border border-slate-300 dark:border-zinc-700 font-bold"
                        : app.rank === 3
                        ? "bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-500/20 font-bold"
                        : "bg-slate-100 text-slate-600 dark:bg-zinc-800/50 dark:text-zinc-400";
                    return (
                      <tr
                        key={app.id}
                        className={`hover:bg-slate-50/40 dark:hover:bg-zinc-800/20 transition-colors ${
                          isTopThree ? "bg-indigo-500/[0.01]" : ""
                        }`}
                      >
                        <td className="py-3.5 px-4 text-center">
                          <span className={`inline-flex items-center justify-center w-6 h-6 text-[10px] rounded-full ${badgeStyles}`}>
                            {app.rank}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-700 dark:text-zinc-300">
                          {app.examId}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                          {app.title} {app.firstName} {app.lastName}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-zinc-400">
                          {app.schoolName}
                        </td>
                        <td className="py-3.5 px-4 text-center font-black text-indigo-600 dark:text-indigo-400">
                          {Number(app.totalExamScore).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-700 dark:text-zinc-300">
                          {Number(app.examMathScore).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-700 dark:text-zinc-300">
                          {Number(app.examScienceScore).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-500 dark:text-zinc-500 font-mono">
                          {app.announcementOrder}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-indigo-600/80 dark:text-indigo-400/80">
                          {Number(app.mathGpa).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-purple-600/80 dark:text-purple-400/80">
                          {Number(app.scienceGpa).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-black text-teal-600/80 dark:text-teal-400/80 font-mono">
                          {(Number(app.mathGpa) + Number(app.scienceGpa)).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-emerald-600/80 dark:text-emerald-400/80">
                          {Number(app.englishGpa).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-black text-slate-950 dark:text-white">
                          {Number(app.gpax).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-12 bg-slate-50/50 dark:bg-zinc-950/10">
                <p className="text-sm font-semibold text-slate-500 dark:text-zinc-500">
                  ไม่พบผู้สมัครที่ตรงกับคำค้นหาของคุณ
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Developer Reset Section */}
      <div className="pt-6 border-t border-slate-100 dark:border-zinc-800 flex justify-between items-center">
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-slate-800 dark:text-zinc-300">ความยืดหยุ่นในกระบวนการทำงาน:</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-500">
            คุณสามารถย้อนสถานะระบบและใบสมัครทั้งหมดกลับมาเป็นสถานะปกติเพื่อทำการแก้ไขเกรดหรือรันการสอบรอบใหม่ได้
          </p>
        </div>
        <button
          onClick={handleResetWorkflow}
          disabled={isPending}
          className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 dark:bg-zinc-800 dark:hover:bg-rose-950/20 dark:hover:text-rose-400 text-slate-600 dark:text-zinc-300 text-xs font-extrabold rounded-xl transition-all cursor-pointer border border-transparent hover:border-rose-200 dark:hover:border-rose-900/30"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          รีเซ็ตเฟสระบบ
        </button>
      </div>
    </div>
  );
}
