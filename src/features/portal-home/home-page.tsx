import React from "react";
import Link from "next/link";
import { FileText, ArrowRight, Search, Info } from "lucide-react";
import { PageShell } from "@/components/common/page-shell";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";
import { Footer } from "@/components/shared/footer";

export default function PortalHomePage() {
  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-zinc-950 font-prompt">
      <Navbar />
      <PageShell contentClassName="pt-24 pb-24 relative z-10">
        <div className="mx-auto max-w-2xl space-y-8">
          {/* Header Title */}
          <div className="space-y-4">
            <div className="flex justify-center">
              <h1 className="inline-flex items-center justify-center px-5 py-1.5 bg-[#0b52a7] dark:bg-[#0c5dc0] text-white text-base sm:text-lg font-bold rounded-full tracking-wide shadow-sm select-none font-prompt">
                ระบบรับสมัคร
              </h1>
            </div>
          </div>

          {/* Centralized Admission Card */}
          <div className="bg-white/80 dark:bg-zinc-900/60 backdrop-blur-md border border-slate-200/50 dark:border-zinc-800/80 rounded-3xl p-8 sm:p-10 shadow-xl shadow-slate-900/5 dark:shadow-black/25 space-y-8 animate-in fade-in zoom-in-95 duration-300">
            {/* Welcoming Top section */}
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center rounded-3xl ">
                <div className="flex items-center gap-3">
                  <img src="/dpste_logo.png" alt="Emblems" className="h-14 w-auto object-contain" />
                  <img src="/dpste.png" alt="DPSTE Logo" className="h-12 w-auto object-contain select-none" />
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  โครงการ พสวท. โรงเรียนเบญจมราชูทิศ
                </h2>
                <p className="text-sm text-slate-550 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                  ระดับมัธยมศึกษาตอนปลาย (สู่ความเป็นเลิศ) <br />
                  ยินดีต้อนรับผู้สมัครเข้าสู่ระบบรับสมัครนักเรียนออนไลน์
                </p>
              </div>
            </div>

            {/* Core Action flow buttons */}
            <div className="space-y-4 pt-2">
              {/* Action 1: Apply Now */}
              <Link
                href="/apply"
                className="group relative flex items-center justify-between p-5 bg-gradient-to-r from-indigo-50/70 to-indigo-50/30 hover:from-indigo-600 hover:to-indigo-500 dark:from-indigo-950/20 dark:to-indigo-950/10 dark:hover:from-indigo-600 dark:hover:to-indigo-500 border border-indigo-100/50 dark:border-indigo-950/40 hover:border-indigo-600 rounded-2xl transition-all duration-300 shadow-xs hover:shadow-lg hover:shadow-indigo-500/20 cursor-pointer text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 rounded-xl group-hover:bg-white/10 group-hover:text-white transition-all shrink-0">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-800 dark:text-white group-hover:text-white transition-colors text-sm sm:text-base">
                      1. เข้าสู่ฟอร์มสมัครออนไลน์
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 group-hover:text-indigo-100 transition-colors mt-0.5">
                      กรอกประวัติการเรียนและอัปโหลดไฟล์หลักฐาน ปพ.1
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0 ml-2" />
              </Link>

              {/* Action 2: Check Status */}
              <Link
                href="/status"
                className="group relative flex items-center justify-between p-5 bg-slate-50/70 hover:bg-emerald-600 dark:bg-zinc-950/20 dark:hover:bg-emerald-600 border border-slate-100 dark:border-zinc-800/40 hover:border-emerald-650 rounded-2xl transition-all duration-300 shadow-xs hover:shadow-lg hover:shadow-emerald-500/20 cursor-pointer text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white dark:bg-zinc-900 text-emerald-650 dark:text-emerald-400 rounded-xl group-hover:bg-white/10 group-hover:text-white transition-all shrink-0">
                    <Search className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-800 dark:text-white group-hover:text-white transition-colors text-sm sm:text-base">
                      2. ตรวจสอบสถานะการสมัคร
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 group-hover:text-emerald-100 transition-colors mt-0.5">
                      ติดตามความคืบหน้าการตรวจเอกสารและผลการสมัครสอบ
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0 ml-2" />
              </Link>
            </div>

            {/* Application Guidelines Steps footer inside card */}
            <div className="border-t border-slate-100 dark:border-zinc-800/80 pt-6 space-y-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 dark:text-zinc-500">
                <Info className="h-4 w-4 shrink-0" />
                <span>ขั้นตอนสำคัญในการสมัครสอบคัดเลือก</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-slate-50/50 dark:bg-zinc-950/20 p-3 rounded-xl border border-slate-100/30 dark:border-zinc-800/30 space-y-1">
                  <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-[10px] font-black text-indigo-600 dark:text-indigo-400">
                    1
                  </span>
                  <p className="text-[10px] font-bold text-slate-700 dark:text-zinc-300">สมัครออนไลน์</p>
                  <p className="text-[9px] text-slate-400 dark:text-zinc-500">กรอกประวัติ & แนบไฟล์</p>
                </div>
                <div className="bg-slate-50/50 dark:bg-zinc-950/20 p-3 rounded-xl border border-slate-100/30 dark:border-zinc-800/30 space-y-1">
                  <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                    2
                  </span>
                  <p className="text-[10px] font-bold text-slate-700 dark:text-zinc-300">ตรวจหลักฐาน</p>
                  <p className="text-[9px] text-slate-400 dark:text-zinc-500">เจ้าหน้าที่ตรวจสอบสิทธิ์</p>
                </div>
                <div className="bg-slate-50/50 dark:bg-zinc-950/20 p-3 rounded-xl border border-slate-100/30 dark:border-zinc-800/30 space-y-1">
                  <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-[10px] font-black text-amber-600 dark:text-amber-400">
                    3
                  </span>
                  <p className="text-[10px] font-bold text-slate-700 dark:text-zinc-300">ประกาศผล</p>
                  <p className="text-[9px] text-slate-400 dark:text-zinc-500">สอบคัดเลือก & จัดอันดับ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </PageShell>
      <Footer />
      <ContactFab />
    </div>
  );
}
