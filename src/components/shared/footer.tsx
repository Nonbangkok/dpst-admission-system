import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="relative z-10 py-12 bg-slate-100/60 dark:bg-zinc-900/45 border-t border-slate-200/50 dark:border-zinc-800/80 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img src="/dpste_logo.png" alt="Emblems" className="h-10 w-auto object-contain" />
          <img src="/dpste.png" alt="DPST Text" className="h-7.5 w-auto object-contain" />
        </div>
        <div className="text-center md:text-right space-y-1">
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">
            ศูนย์โครงการ พสวท. โรงเรียนเบญจมราชูทิศ · <Link href="/contact" className="text-indigo-600 dark:text-indigo-400 hover:underline">ข้อมูลติดต่อ</Link>
          </p>
          <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold">
            © {new Date().getFullYear()} DPSTE BENJAMA. ALL RIGHTS RESERVED. CONTRIBUTE BY KITTITOUCH T.
          </p>
        </div>
      </div>
    </footer>
  );
}
