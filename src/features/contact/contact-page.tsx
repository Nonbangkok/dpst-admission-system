"use client";

import React from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  ArrowLeft,
  Clock,
  ExternalLink,
  GraduationCap,
  User,
} from "lucide-react";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";
import { Footer } from "@/components/shared/footer";

export default function ContactPage() {
  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 overflow-hidden font-sans font-prompt">
      {/* Background patterns */}
      <div className="pointer-events-none absolute inset-0 opacity-45 dpst-grid-pattern z-0" />
      <div className="pointer-events-none absolute -top-48 -left-36 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />
      <div className="pointer-events-none absolute -right-36 top-36 h-96 w-96 rounded-full bg-emerald-400/8 blur-3xl dark:bg-emerald-500/8" />

      {/* Header Navbar */}
      <Navbar />

      {/* Main Content */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-24 space-y-4">
        {/* Navigation Breadcrumb */}
        {/* Header Breadcrumbs & Title */}
        <div className="space-y-4">
          <div className="flex pb-6 justify-center">
            <h1 className="inline-flex items-center justify-center px-5 py-1 bg-[#0b52a7] dark:bg-[#0c5dc0] text-white text-xl sm:text-1xl font-bold rounded-full tracking-wide shadow-sm select-none font-prompt">
              ติดต่อสอบถามข้อมูล
            </h1>
          </div>
        </div>

        {/* Contact info grid layout */}
        <div className="grid md:grid-cols-12 gap-8 items-stretch pt-4">
          
          {/* Left Side: Detail Cards */}
          <div className="md:col-span-7 space-y-6">
            
            {/* Map Address Card */}
            <div className="bg-white dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-850 rounded-3xl p-6 sm:p-8 shadow-md hover:shadow-lg transition-all duration-300 flex flex-col gap-4">
              <div className="flex gap-4 sm:gap-6">
                <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/45 border border-indigo-200/50 dark:border-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  <MapPin className="h-6 w-6" />
                </div>
                <div className="space-y-2 flex-1">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white leading-none">สถานที่ติดต่อ / ที่อยู่</h3>
                  <p className="text-xs font-bold text-slate-500 dark:text-zinc-400">ศูนย์โครงการ พสวท. โรงเรียนเบญจมราชูทิศ</p>
                  <p className="text-xs text-slate-600 dark:text-zinc-450 leading-relaxed pt-1">
                    159 หมู่ที่ 3 ถนนนาพรุ-ท่าแพ ตำบลโพธิ์เสด็จ อำเภอเมือง จังหวัดนครศรีธรรมราช 80000
                  </p>
                </div>
              </div>
              
              {/* Google Map Embed */}
              <div className="w-full mt-2 overflow-hidden rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-inner h-60 relative group">
                <iframe
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3945.714578144299!2d99.92074391151604!3d8.43817449156686!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x305300b64389fb45%3A0x167feecface97cdc!2sBenjamarachutit%20Nakhon%20Sri%20Thammarat%20School!5e0!3m2!1sen!2sth!4v1716712345678!5m2!1sen!2sth"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen={true}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="rounded-2xl transition-transform duration-500 group-hover:scale-[1.01]"
                ></iframe>
                <a 
                  href="https://www.google.com/maps/place/Benjamarachutit+Nakhon+Sri+Thammarat+School/@8.4381745,99.9207439,17z/data=!3m1!4b1!4m6!3m5!1s0x305300b64389fb45:0x167feecface97cdc!8m2!3d8.4381745!4d99.9233242!16s%2Fg%2F121kkcrt?hl=en-US&entry=ttu&g_ep=EgoyMDI2MDUyMC4wIKXMDSoASAFQAw%3D%3D"
                  target="_blank"
                  rel="noreferrer"
                  className="absolute bottom-3 right-3 bg-white/90 hover:bg-white text-[#0b52a7] dark:bg-zinc-900/90 dark:hover:bg-zinc-900 text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-1 transition-all"
                >
                  <span>ดูแผนที่ขนาดใหญ่</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {/* Project Coordinator Card */}
            <div className="bg-white dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-850 rounded-3xl p-6 sm:p-8 shadow-md hover:shadow-lg transition-all duration-300 flex gap-4 sm:gap-6">
              <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/45 border border-indigo-200/50 dark:border-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                <User className="h-6 w-6" />
              </div>
              <div className="space-y-2 flex-1">
                <h3 className="text-lg font-black text-slate-900 dark:text-white leading-none">ผู้ประสานงานโครงการ พสวท.</h3>
                <p className="text-xs font-bold text-slate-500 dark:text-zinc-400">ข้อมูลติดต่อโดยตรงของอาจารย์ผู้ประสานงาน</p>
                <div className="pt-2 space-y-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                    ครูซัลวาณีย์ เจ๊ะมะหมัด
                  </p>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold">
                    ผู้ประสานงานโครงการฯ
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 pt-1.5 text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      084-859-3989
                    </span>
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      Salwanee@benjama.ac.th
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Side: Working hours & Logo card */}
          <div className="md:col-span-5 flex flex-col justify-between gap-6 bg-white dark:bg-zinc-900/50 text-slate-800 dark:text-zinc-200 border border-slate-200/60 dark:border-zinc-850 rounded-3xl p-6 sm:p-8 shadow-md hover:shadow-lg transition-all duration-300">
            <div className="space-y-8">
              {/* Working Hours */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Clock className="h-5 w-5" />
                  <span className="text-xs font-black uppercase tracking-wider">วันและเวลาราชการ</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-sm border-b border-slate-100 dark:border-zinc-800/80 pb-2">
                    <span className="text-slate-500 dark:text-zinc-400 font-semibold">วันจันทร์ - วันศุกร์</span>
                    <span className="font-bold">08:30 น. - 16:30 น.</span>
                  </div>
                  <div className="flex justify-between items-center text-sm text-slate-500 dark:text-zinc-400 pt-1">
                    <span>วันเสาร์ - วันอาทิตย์</span>
                    <span className="font-semibold text-[10px] bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300 px-2.5 py-0.5 rounded-full border border-rose-200/50 dark:border-rose-900/30">
                      ปิดทำการ
                    </span>
                  </div>
                </div>
              </div>

              {/* Emblems logos */}
              <div className="space-y-4 border-t border-slate-100 dark:border-zinc-800/80 pt-6">
                <div className="flex items-center gap-3">
                  <img src="/dpste_logo.png" alt="Emblems" className="h-12 w-auto object-contain" />
                  <img src="/dpste.png" alt="DPST Text" className="h-9 w-auto object-contain" />
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed font-semibold">
                  โครงการพัฒนาและส่งเสริมผู้มีความสามารถพิเศษทางวิทยาศาสตร์และเทคโนโลยี ศูนย์โรงเรียนเบญจมราชูทิศ นครศรีธรรมราช
                </p>
              </div>
            </div>

            {/* Quick Links / Socials */}
            <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-zinc-800/80">
              <a
                href="https://www.benjama.ac.th"
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-zinc-950/40 hover:bg-slate-100/80 dark:hover:bg-zinc-900/60 border border-slate-100 dark:border-zinc-800/40 rounded-xl transition-all text-xs font-bold group"
              >
                <span className="flex items-center gap-2 text-slate-700 dark:text-zinc-300">
                  <GraduationCap className="h-4 w-4" />
                  เว็บไซต์โรงเรียนเบญจมราชูทิศ
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-450 group-hover:text-indigo-650 dark:group-hover:text-indigo-400 transition-colors" />
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-zinc-950/40 hover:bg-slate-100/80 dark:hover:bg-zinc-900/60 border border-slate-100 dark:border-zinc-800/40 rounded-xl transition-all text-xs font-bold group"
              >
                <span className="flex items-center gap-2 text-slate-700 dark:text-zinc-300">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 text-slate-700 dark:text-zinc-300 shrink-0">
                    <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1V12h3l-.5 3h-2.5v6.8c4.56-.93 8-4.96 8-9.8z" />
                  </svg>
                  เพจ Facebook โครงการ
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-450 group-hover:text-indigo-650 dark:group-hover:text-indigo-400 transition-colors" />
              </a>
            </div>

          </div>

        </div>

      </main>
      <Footer />

      {/* Floating Action Button */}
      <ContactFab />
    </div>
  );
}
