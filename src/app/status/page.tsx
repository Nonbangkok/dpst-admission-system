"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  GraduationCap,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  ArrowRight,
  RefreshCw,
  FileText,
  User,
  MapPin,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { getApplicationStatus } from "@/features/applicant/actions";
import { Suspense } from "react";

// Client-side National ID checksum validator
function isClientValidNationalId(id: string): boolean {
  if (!/^\d{13}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(id.charAt(i), 10) * (13 - i);
  }
  const checksum = (11 - (sum % 11)) % 10;
  return checksum === parseInt(id.charAt(12), 10);
}

export default function StatusPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-linear-to-b from-slate-50 to-slate-100 dark:from-zinc-950 dark:to-zinc-900 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600 dark:text-indigo-400" />
          <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">กำลังโหลดระบบติดตามสถานะ...</span>
        </div>
      </div>
    }>
      <StatusContent />
    </Suspense>
  );
}

function StatusContent() {
  const router = useRouter();
  
  // To handle auto-search from query param
  const searchParams = useSearchParams();
  const initialId = searchParams.get("nationalId") || "";

  const [nationalId, setNationalId] = useState<string>(initialId);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [application, setApplication] = useState<any | null>(null);
  const [searched, setSearched] = useState<boolean>(false);

  // Validate ID
  const isValidId = useMemo(() => {
    return isClientValidNationalId(nationalId);
  }, [nationalId]);

  // Handle Search function
  const handleSearch = async (idToSearch: string) => {
    if (!isClientValidNationalId(idToSearch)) {
      setErrorMsg("กรุณากรอกเลขประจำตัวประชาชน 13 หลักให้ถูกต้อง");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setSearched(true);
    try {
      const res = await getApplicationStatus(idToSearch);
      if (!res.success) {
        setErrorMsg(res.error || "ไม่พบข้อมูลการสมัครสำหรับเลขบัตรประชาชนนี้");
        setApplication(null);
      } else {
        setApplication(res);
      }
    } catch (err) {
      setErrorMsg("ไม่สามารถดึงข้อมูลได้สำเร็จในขณะนี้ กรุณาลองใหม่อีกครั้ง");
      setApplication(null);
    } finally {
      setLoading(false);
    }
  };

  // Perform search on mount if query param is set
  useEffect(() => {
    if (initialId && isClientValidNationalId(initialId)) {
      handleSearch(initialId);
    }
  }, [initialId]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(nationalId);
  };

  // Status mapping and styling helpers
  const getStatusDetails = (status: string) => {
    switch (status) {
      case "draft":
        return {
          title: "อยู่ระหว่างกรอกข้อมูล (แบบร่าง)",
          description: "ใบสมัครของคุณยังกรอกไม่เสร็จสมบูรณ์หรืออยู่ในสถานะแบบร่าง",
          colorClass: "text-amber-600 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50",
          icon: Clock,
        };
      case "submitted":
        return {
          title: "ยื่นใบสมัครแล้ว (Submitted)",
          description: "ระบบได้รับใบสมัครและเอกสารแนบเรียบร้อยแล้ว อยู่ระหว่างเจ้าหน้าที่ตรวจสอบคุณสมบัติ",
          colorClass: "text-blue-600 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/50",
          icon: Clock,
        };
      case "approved":
        return {
          title: "ผ่านการตรวจสอบเอกสารแล้ว (Approved)",
          description: "เอกสารและเกรดของคุณถูกต้องตรงตามเงื่อนไข รอการประมวลผลจัดอันดับ (Ranking)",
          colorClass: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50",
          icon: CheckCircle2,
        };
      case "rejected":
        return {
          title: "ต้องแก้ไขข้อมูล/เอกสาร (Rejected)",
          description: "เจ้าหน้าที่พบข้อมูลหรือเอกสารที่ไม่ถูกต้อง โปรดคลิกเพื่อทำการแก้ไขข้อมูลโดยด่วน",
          colorClass: "text-rose-600 bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50",
          icon: XCircle,
        };
      case "frozen":
        return {
          title: "ล็อกประวัติสมัครแล้ว (Frozen)",
          description: "ระบบปิดรับสมัครและทำการล็อกประวัติสมัครแล้ว ไม่สามารถแก้ไขได้เพิ่มเติมอีก",
          colorClass: "text-slate-600 bg-slate-100 dark:bg-zinc-800 border-slate-300 dark:border-zinc-700",
          icon: CheckCircle2,
        };
      case "ranked":
        return {
          title: "ประมวลผลจัดอันดับเรียบร้อย (Ranked)",
          description: "ประกาศรายชื่อผู้มีสิทธิ์เข้าศึกษาโครงการ พสวท. (สู่ความเป็นเลิศ) เรียบร้อยแล้ว",
          colorClass: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/50",
          icon: CheckCircle2,
        };
      case "exported":
        return {
          title: "ส่งออกผลสัมฤทธิ์แล้ว (Exported)",
          description: "ข้อมูลสมัครและอันดับผลสอบได้ส่งไปยังคณะกรรมการจัดสรรทุน พสวท. แล้ว",
          colorClass: "text-violet-600 bg-violet-50 dark:bg-violet-950/20 border-violet-200 dark:border-violet-900/50",
          icon: CheckCircle2,
        };
      default:
        return {
          title: "ไม่ทราบสถานะ",
          description: "สถานะใบสมัครไม่ชัดเจน กรุณาติดต่อผู้ดูแลระบบ",
          colorClass: "text-slate-500 bg-slate-50 dark:bg-zinc-900",
          icon: AlertCircle,
        };
    }
  };

  const statusList = ["submitted", "approved", "ranked"];
  const currentStatusIndex = application ? statusList.indexOf(application.status === "rejected" ? "submitted" : application.status === "exported" ? "ranked" : application.status === "frozen" ? "approved" : application.status) : -1;

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-slate-100 dark:from-zinc-950 dark:to-zinc-900 font-sans flex text-slate-800 dark:text-zinc-100">
      {/* Left Sidebar: Header + Navigation (Desktop) */}
      <aside className="hidden lg:flex flex-col w-72 shrink-0 fixed inset-y-0 left-0 z-50 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border-r border-slate-200/50 dark:border-zinc-800/80 shadow-xs">
        <div className="h-2 w-full bg-linear-to-r from-blue-600 via-indigo-600 to-purple-600 shrink-0" />
        <div className="p-6 border-b border-slate-100 dark:border-zinc-800 flex-1 flex flex-col">
          <Link href="/" className="flex items-center gap-2.5 group mb-8">
            <div className="p-2 bg-blue-50 dark:bg-indigo-950/60 text-blue-600 dark:text-indigo-400 rounded-xl group-hover:scale-105 transition-transform shrink-0">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-slate-900 dark:text-white text-sm leading-tight">
                โครงการ พสวท. (สู่ความเป็นเลิศ)
              </h2>
              <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                โรงเรียนเบญจมราชูทิศ
              </span>
            </div>
          </Link>

          <nav className="flex flex-col gap-2 mt-auto">
            <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider px-2 mb-1">
              เมนู
            </span>
            <Link
              href="/"
              className="flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800/50 rounded-xl transition-colors"
            >
              หน้าหลักระบบ
            </Link>
            <Link
              href="/apply"
              className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold text-blue-600 dark:text-indigo-400 bg-blue-50/80 dark:bg-indigo-950/30 hover:bg-blue-100 dark:hover:bg-indigo-950/50 rounded-xl transition-colors"
            >
              <span>หน้าหลักฟอร์มสมัคร</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </Link>
          </nav>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-72">
        {/* Top decorative gradient bar (mobile) */}
        <div className="lg:hidden h-2 w-full bg-linear-to-r from-blue-600 via-indigo-600 to-purple-600 shrink-0" />

        {/* Mobile Header bar */}
        <header className="lg:hidden sticky top-0 z-40 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-slate-200/50 dark:border-zinc-800/80 py-3 shadow-xs">
          <div className="px-4 flex justify-between items-center w-full">
            <Link href="/" className="flex items-center gap-2 group min-w-0">
              <div className="p-1.5 bg-blue-50 dark:bg-indigo-950/60 text-blue-600 dark:text-indigo-400 rounded-lg shrink-0">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-extrabold text-slate-900 dark:text-white text-xs leading-none truncate">
                  โครงการ พสวท.
                </h2>
                <span className="text-[9px] text-slate-400 dark:text-zinc-500 truncate block">
                  ติดตามสถานะ
                </span>
              </div>
            </Link>
            <Link
              href="/apply"
              className="text-[10px] font-bold text-blue-600 dark:text-indigo-400 flex items-center gap-0.5 transition-colors shrink-0"
            >
              <span>สมัคร</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* Main Container */}
        <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-8 lg:py-12 pb-24">
        {/* Page Title */}
        <div className="text-center space-y-3 mb-10">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            ตรวจสอบสถานะการสมัครเรียน
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
            ป้อนเลขประจำตัวประชาชน 13 หลักเพื่อดึงข้อมูลขั้นตอนการคัดเลือกปัจจุบันและข้อความแจ้งผลเอกสารของนักเรียน
          </p>
        </div>

        {/* Search Bar Box */}
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/60 dark:border-zinc-800/80 shadow-2xl p-6 sm:p-8 mb-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-bl-full pointer-events-none" />
          
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-2">
                เลขประจำตัวประชาชน (13 หลัก)
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <input
                    id="search-national-id"
                    type="text"
                    maxLength={13}
                    placeholder="กรอกเลขประจำตัวประชาชน"
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value.replace(/[^0-9]/g, ""))}
                    className="w-full py-3.5 px-4 text-slate-900 dark:text-white bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white dark:focus:bg-zinc-900 font-mono text-center tracking-widest text-lg transition-all"
                    required
                  />
                  {nationalId.length === 13 && (
                    <div className="absolute right-3.5 top-3.5">
                      {isValidId ? (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" />
                        </span>
                      ) : (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600" title="Checksum ไม่ถูกต้อง">
                          <ShieldAlert className="h-4 w-4" />
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading || !isValidId}
                  className="py-3.5 px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 dark:disabled:text-zinc-500 hover:shadow-md text-white font-bold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  {loading ? (
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <Search className="h-5 w-5" />
                      <span>ตรวจสอบสถานะ</span>
                    </>
                  )}
                </button>
              </div>
              {nationalId.length === 13 && !isValidId && (
                <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400 animate-in fade-in duration-200">
                  เลขประจำตัวประชาชนไม่ถูกต้องตามหลักการคำนวณ กรุณากรอกเลขให้ถูกต้อง
                </p>
              )}
            </div>

            {errorMsg && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-950/50 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </form>
        </div>

        {/* Search Results */}
        {searched && !loading && application && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Status Card Banner */}
            {(() => {
              const details = getStatusDetails(application.status);
              const StatusIcon = details.icon;
              return (
                <div className={`border rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-4 sm:gap-6 ${details.colorClass} shadow-md`}>
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-inherit shadow-sm shrink-0">
                    <StatusIcon className="h-8 w-8" />
                  </div>
                  <div className="space-y-2 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                      สถานะใบสมัครปัจจุบัน
                    </span>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                      {details.title}
                    </h2>
                    <p className="text-xs sm:text-sm font-semibold opacity-85 leading-relaxed">
                      {details.description}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Stepper horizontal timeline */}
            {application.status !== "draft" && (
              <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/60 dark:border-zinc-800/80 p-6 sm:p-8 shadow-xs">
                <h3 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest mb-8 text-center sm:text-left">
                  เส้นทางการพิจารณาและคัดเลือก
                </h3>
                
                <div className="relative">
                  {/* Line Background */}
                  <div className="absolute top-5 left-8 right-8 h-[2px] bg-slate-200 dark:bg-zinc-800 -z-10 hidden sm:block" />
                  <div
                    className="absolute top-5 left-8 h-[2px] bg-blue-600 -z-10 hidden sm:block transition-all duration-500"
                    style={{
                      width: `${
                        currentStatusIndex <= 0 ? 0 : currentStatusIndex === 1 ? 50 : 100
                      }%`,
                    }}
                  />

                  {/* Stepper items */}
                  <div className="flex flex-col sm:flex-row justify-between gap-6 sm:gap-4">
                    {[
                      {
                        title: "ยื่นใบสมัครแล้ว",
                        desc: "สมัครและอัปโหลดสมบูรณ์",
                        statusKey: "submitted",
                        time: application.submittedAt,
                      },
                      {
                        title: "เอกสารผ่านการอนุมัติ",
                        desc: "ผ่านเกณฑ์เบื้องต้นแล้ว",
                        statusKey: "approved",
                        time: application.reviewedAt || application.frozenAt,
                      },
                      {
                        title: "การจัดอันดับและประกาศผล",
                        desc: "เสร็จสิ้นตามเกณฑ์พิจารณา",
                        statusKey: "ranked",
                        time: application.rankedAt,
                      },
                    ].map((step, idx) => {
                      const isDone = currentStatusIndex >= idx;
                      const isCurrent = currentStatusIndex === idx;
                      
                      return (
                        <div key={idx} className="flex sm:flex-col items-center sm:text-center gap-4 sm:gap-2 flex-1">
                          {/* Node Icon */}
                          <div
                            className={`h-10 w-10 rounded-2xl flex items-center justify-center border font-bold text-sm transition-all duration-300 ring-4 shrink-0 ${
                              isCurrent
                                ? "bg-blue-600 border-blue-600 text-white ring-blue-100 dark:ring-blue-950/30 scale-105"
                                : isDone
                                ? "bg-emerald-100 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 ring-transparent"
                                : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 ring-transparent"
                            }`}
                          >
                            {isDone && !isCurrent ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <span>{idx + 1}</span>
                            )}
                          </div>
                          
                          {/* Text labels */}
                          <div className="flex flex-col sm:items-center">
                            <span className={`text-xs font-bold ${isDone ? "text-slate-800 dark:text-white" : "text-slate-400 dark:text-zinc-500"}`}>
                              {step.title}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-zinc-500 max-w-[150px] leading-tight">
                              {step.desc}
                            </span>
                            {step.time && isDone && (
                              <span className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400 mt-1 font-bold">
                                {new Date(step.time).toLocaleDateString("th-TH", {
                                  day: "numeric",
                                  month: "short",
                                  year: "2-digit",
                                })}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Rejection Notification / Correction Action Box */}
            {application.status === "rejected" && (
              <div className="bg-rose-50/50 dark:bg-rose-950/20 border-2 border-dashed border-rose-300 dark:border-rose-900/60 rounded-3xl p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-rose-100 dark:bg-rose-950 text-rose-600 rounded-xl shrink-0">
                    <XCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-rose-800 dark:text-rose-400 uppercase tracking-wider">
                      แจ้งเตือนเหตุผลในการให้แก้ไขข้อมูล
                    </h3>
                    <p className="text-xs text-rose-600 dark:text-rose-500 mt-1 font-semibold">
                      กรุณาปรับปรุงตามที่ระบุเพื่อประโยชน์สูงสุดในการจัดสรรทุน พสวท.
                    </p>
                  </div>
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-rose-950/40 p-5 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                    รายละเอียดการแก้ไขจากเจ้าหน้าที่
                  </span>
                  <p className="text-sm font-bold text-slate-800 dark:text-white leading-relaxed">
                    {application.rejectionReason || "กรุณาตรวจสอบรูปภาพ ปพ.1 หรือเกรดเฉลี่ยรายวิชาใหม่อีกครั้งให้ครบถ้วน"}
                  </p>
                </div>

                <button
                  onClick={() => router.push(`/apply`)}
                  className="w-full py-4 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl hover:shadow-lg hover:shadow-rose-100 dark:hover:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>เข้าสู่หน้าแก้ไขใบสมัครของคุณทันที</span>
                </button>
              </div>
            )}

            {/* Basic Candidate Metadata Cards */}
            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/60 dark:border-zinc-800/80 p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex justify-between items-center border-b pb-4">
                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  รายละเอียดข้อมูลผู้สมัคร
                </h3>
                <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-zinc-500">
                  ประกาศลำดับที่ #{application.announcementOrder}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="flex items-center gap-2.5">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold uppercase">ชื่อ-นามสกุล</span>
                    <span className="font-bold text-slate-800 dark:text-white">
                      {application.title} {application.firstName} {application.lastName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold uppercase">โรงเรียนเดิม</span>
                    <span className="font-bold text-slate-800 dark:text-white">
                      {application.schoolName} ({application.schoolProvince})
                    </span>
                  </div>
                </div>
              </div>

              {/* GPA display */}
              <div className="border-t border-slate-100 dark:border-zinc-800 pt-6">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-4">
                  สรุปเกรดเฉลี่ยรายวิชาพื้นฐานสะสม 5 เทอม
                </span>
                
                <div className="grid grid-cols-4 gap-3 text-center">
                  {[
                    { label: "GPAX รวม", val: application.gpax },
                    { label: "คณิตฯ", val: application.mathGpa },
                    { label: "วิทย์ฯ", val: application.scienceGpa },
                    { label: "อังกฤษ", val: application.englishGpa },
                  ].map((g, idx) => (
                    <div key={idx} className="bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/50 dark:border-zinc-800/80 p-3.5 rounded-2xl">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 block mb-1">{g.label}</span>
                      <span className="text-sm font-black font-mono text-slate-800 dark:text-white">
                        {g.val !== null ? g.val.toFixed(2) : "-"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Files summary */}
              <div className="border-t border-slate-100 dark:border-zinc-800 pt-6">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">
                  เอกสารประกอบการสมัคร
                </span>
                
                <div className="space-y-2">
                  {application.attachments.map((attach: any) => {
                    const labelMap = {
                      photo: "รูปถ่ายนักเรียน (ชุดนักเรียน)",
                      transcript: "ใบระเบียนการศึกษา (ปพ.1)",
                      id_card: "สำเนาบัตรประชาชน",
                    };
                    return (
                      <div
                        key={attach.id}
                        className="flex items-center justify-between p-3 bg-slate-50 dark:bg-zinc-800/30 border border-slate-200/50 dark:border-zinc-800/50 rounded-xl text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                          <span className="font-bold text-slate-700 dark:text-zinc-300">
                            {labelMap[attach.documentType as keyof typeof labelMap] || attach.documentType}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 max-w-[180px] sm:max-w-xs truncate font-bold">
                          {attach.originalName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
