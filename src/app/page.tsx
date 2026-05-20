import Link from "next/link";
import { GraduationCap, FileText, Settings, ShieldCheck, CheckCircle2 } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-slate-100 dark:from-zinc-950 dark:to-zinc-900 font-sans flex flex-col justify-between">
      {/* Top decorative gradient bar */}
      <div className="h-2 w-full bg-linear-to-r from-blue-600 via-indigo-600 to-purple-600" />

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 flex-1 flex flex-col justify-center w-full">
        {/* Header Section */}
        <div className="text-center space-y-4 mb-16">
          <div className="inline-flex items-center justify-center p-3 bg-blue-50 dark:bg-indigo-950/40 rounded-3xl text-blue-600 dark:text-indigo-400 mb-2 ring-4 ring-blue-100/50 dark:ring-indigo-950/20 transition-all duration-300 hover:scale-105">
            <GraduationCap className="h-10 w-10 sm:h-12 sm:w-12" />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
            ระบบรับสมัครนักเรียนเข้าโครงการ พสวท. สู่ความเป็นเลิศ
          </h1>
          <p className="text-xl sm:text-2xl font-semibold text-indigo-600 dark:text-indigo-400">
            ระดับมัธยมศึกษาตอนปลาย ศูนย์โรงเรียนเบญจมราชูทิศ
          </p>
          <div className="max-w-xl mx-auto h-[1px] bg-slate-200 dark:bg-zinc-800 my-6" />
          <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-600 dark:text-zinc-400">
            ขอต้อนรับนักเรียนและเจ้าหน้าที่ผู้เกี่ยวข้องเข้าสู่ระบบจัดการและสมัครเรียนออนไลน์ ปีการศึกษา 2569
          </p>
        </div>

        {/* Portal Grid */}
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto w-full">
          {/* Card 1: For Applicants */}
          <div className="group relative overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl shadow-md hover:shadow-xl border border-slate-200/60 dark:border-zinc-800 p-8 transition-all duration-300 flex flex-col justify-between hover:-translate-y-1">
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-bl-full group-hover:bg-blue-500/10 transition-colors" />
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 rounded-xl">
                  <FileText className="h-6 w-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  สำหรับผู้สมัคร (นักเรียน)
                </h2>
              </div>
              <p className="text-slate-600 dark:text-zinc-400 mb-8 leading-relaxed">
                กรอกใบสมัครออนไลน์ อัปโหลดหลักฐานเอกสาร ปพ.1 หรือรูปถ่ายชุดนักเรียน และตรวจสอบคุณสมบัติเบื้องต้นด้วยระบบอัตโนมัติ รวมถึงแก้ไขเอกสารตามที่เจ้าหน้าที่ส่งกลับ
              </p>
            </div>
            <div className="space-y-3">
              <Link
                href="/apply"
                className="flex items-center justify-center w-full py-3.5 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-all duration-200 shadow-sm shadow-blue-200 dark:shadow-none hover:shadow-md"
              >
                เข้าสู่ฟอร์มสมัครออนไลน์
              </Link>
              <Link
                href="/status"
                className="flex items-center justify-center w-full py-3.5 px-5 text-sm font-semibold text-slate-700 dark:text-zinc-300 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl transition-all duration-200"
              >
                ตรวจสอบสถานะการสมัคร
              </Link>
            </div>
          </div>

          {/* Card 2: For Administrators */}
          <div className="group relative overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl shadow-md hover:shadow-xl border border-slate-200/60 dark:border-zinc-800 p-8 transition-all duration-300 flex flex-col justify-between hover:-translate-y-1">
            <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-bl-full group-hover:bg-purple-500/10 transition-colors" />
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 rounded-xl">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  สำหรับเจ้าหน้าที่ (Admin)
                </h2>
              </div>
              <p className="text-slate-600 dark:text-zinc-400 mb-8 leading-relaxed">
                ระบบจัดการรายชื่อและตรวจสอบเอกสารแบบคู่ขนาน (Human-in-the-Loop Review Canvas), นำเข้าคะแนนสอบจากไฟล์ Excel ภายนอก, ประมวลผลและจัดเรียง Ranking ตลอดจนส่งออกไฟล์รายงานรายงาน พสวท.
              </p>
            </div>
            <div className="space-y-3">
              <Link
                href="/admin"
                className="flex items-center justify-center w-full py-3.5 px-5 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 active:bg-purple-800 rounded-xl transition-all duration-200 shadow-sm shadow-purple-200 dark:shadow-none hover:shadow-md"
              >
                เข้าสู่ระบบจัดการของผู้ดูแล
              </Link>
              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-zinc-500 py-2">
                <Settings className="h-3.5 w-3.5 animate-spin-slow" />
                <span>จำกัดสิทธิ์เฉพาะเจ้าหน้าที่ที่ได้รับอนุญาตเท่านั้น</span>
              </div>
            </div>
          </div>
        </div>

        {/* Informational Alerts */}
        <div className="mt-16 max-w-3xl mx-auto bg-blue-50/50 dark:bg-indigo-950/20 border border-blue-100 dark:border-indigo-950/50 rounded-xl p-4 flex gap-3 text-slate-700 dark:text-zinc-300">
          <CheckCircle2 className="h-5 w-5 text-blue-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <div className="text-sm leading-relaxed">
            <span className="font-bold text-blue-800 dark:text-indigo-300">ความปลอดภัยของข้อมูล:</span> ระบบนี้เป็นแบบ Self-Hosted และปฏิบัติตามมาตรฐานการคุ้มครองข้อมูลส่วนบุคคล (PDPA) อย่างเคร่งครัด เอกสารระเบียนการศึกษา (ปพ.1) และข้อมูลบัตรประชาชนทั้งหมดจะถูกเข้ารหัสและปกป้องอย่างปลอดภัยในไดเรกทอรีส่วนตัวของระบบ
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500 border-t border-slate-200/50 dark:border-zinc-800/50 bg-slate-50/50 dark:bg-zinc-950/50">
        © {new Date().getFullYear()} โรงเรียนเบญจมราชูทิศ. สงวนลิขสิทธิ์. พัฒนาขึ้นด้วยสถาปัตยกรรม Next.js & PostgreSQL
      </footer>
    </div>
  );
}
