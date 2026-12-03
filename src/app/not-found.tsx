import type { Metadata } from "next";
import Link from "next/link";
import { FileQuestion, Home, Newspaper } from "lucide-react";
import { Navbar } from "@/components/shared/navbar";
import { Footer } from "@/components/shared/footer";

export const metadata: Metadata = {
  title: "ไม่พบหน้าที่ต้องการ",
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-zinc-950 font-prompt text-slate-800 dark:text-zinc-200">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="max-w-lg w-full border border-slate-200 dark:border-zinc-800 border-l-4 border-l-[#0b52a7] bg-white dark:bg-zinc-900 p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 bg-[#0b52a7] flex items-center justify-center text-white shrink-0">
              <FileQuestion className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-black tracking-[0.15em] text-[#0b52a7] dark:text-blue-400 uppercase">ข้อผิดพลาด 404</p>
              <h1 className="text-xl font-black text-slate-900 dark:text-white">ไม่พบหน้าที่ต้องการ</h1>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
            หน้าที่คุณเปิดอาจถูกย้าย ถูกลบ หรือพิมพ์ที่อยู่ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง หรือกลับไปที่หน้าหลัก
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0b52a7] hover:bg-[#08407f] text-white font-bold text-sm transition-colors"
            >
              <Home className="h-4 w-4" />
              กลับหน้าหลัก
            </Link>
            <Link
              href="/news"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 font-bold text-sm transition-colors"
            >
              <Newspaper className="h-4 w-4" />
              ดูข่าวสาร
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
