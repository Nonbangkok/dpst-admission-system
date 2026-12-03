"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Server errors only carry a digest in production: show it so staff can find the log entry
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-20 bg-white dark:bg-zinc-950 font-prompt text-slate-800 dark:text-zinc-200">
      <div className="max-w-lg w-full border border-slate-200 dark:border-zinc-800 border-l-4 border-l-rose-500 bg-white dark:bg-zinc-900 p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 bg-rose-500 flex items-center justify-center text-white shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-black tracking-[0.15em] text-rose-600 dark:text-rose-400 uppercase">เกิดข้อผิดพลาด</p>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">ขออภัย ระบบขัดข้องชั่วคราว</h1>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
          ไม่สามารถแสดงหน้านี้ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง หากยังพบปัญหา กรุณาติดต่อศูนย์โครงการ พสวท.
          {digest ? " พร้อมแจ้งรหัสอ้างอิงด้านล่าง" : ""}
        </p>
        {digest ? (
          <p className="text-xs font-mono text-slate-500 dark:text-zinc-500">รหัสอ้างอิง: {digest}</p>
        ) : null}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0b52a7] hover:bg-[#08407f] text-white font-bold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            ลองใหม่อีกครั้ง
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 font-bold text-sm transition-colors"
          >
            <Home className="h-4 w-4" />
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    </main>
  );
}
