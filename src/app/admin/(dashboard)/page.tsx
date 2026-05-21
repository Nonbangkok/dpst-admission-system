import React from "react";
import Link from "next/link";
import { db } from "@/db";
import { applications } from "@/db/schema";
import { eq, sql, desc } from "drizzle-orm";
import {
  Users,
  FileText,
  CheckCircle,
  AlertCircle,
  GraduationCap,
  Calculator,
  Compass,
  ArrowUpRight,
  TrendingUp
} from "lucide-react";

export const revalidate = 0; // Disable static cache to keep stats completely real-time

export default async function AdminDashboardPage() {
  // 1. Fetch counts grouped by status
  const allApps = await db.select({ count: sql<number>`count(*)` }).from(applications);
  const draftApps = await db.select({ count: sql<number>`count(*)` }).from(applications).where(eq(applications.status, "draft"));
  const submittedApps = await db.select({ count: sql<number>`count(*)` }).from(applications).where(eq(applications.status, "submitted"));
  const approvedApps = await db.select({ count: sql<number>`count(*)` }).from(applications).where(eq(applications.status, "approved"));
  const rejectedApps = await db.select({ count: sql<number>`count(*)` }).from(applications).where(eq(applications.status, "rejected"));

  const stats = {
    total: Number(allApps[0]?.count || 0),
    draft: Number(draftApps[0]?.count || 0),
    submitted: Number(submittedApps[0]?.count || 0),
    approved: Number(approvedApps[0]?.count || 0),
    rejected: Number(rejectedApps[0]?.count || 0),
  };

  // 2. Fetch subject GPAX and grade averages (cast as numeric to calculate correctly)
  const averages = await db.select({
    avgGpax: sql<number>`COALESCE(ROUND(AVG(CAST(gpax AS numeric)), 2), 0)`,
    avgMath: sql<number>`COALESCE(ROUND(AVG(CAST(math_gpa AS numeric)), 2), 0)`,
    avgSci: sql<number>`COALESCE(ROUND(AVG(CAST(science_gpa AS numeric)), 2), 0)`,
    avgEng: sql<number>`COALESCE(ROUND(AVG(CAST(english_gpa AS numeric)), 2), 0)`,
  }).from(applications);

  const avgStats = averages[0] || { avgGpax: 0, avgMath: 0, avgSci: 0, avgEng: 0 };

  // 3. Fetch latest 5 submitted applications for quick access
  const latestSubmissions = await db
    .select({
      id: applications.id,
      firstName: applications.firstName,
      lastName: applications.lastName,
      nationalId: applications.nationalId,
      gpax: applications.gpax,
      status: applications.status,
      submittedAt: applications.submittedAt,
    })
    .from(applications)
    .where(eq(applications.status, "submitted"))
    .orderBy(desc(applications.submittedAt))
    .limit(5);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto w-full h-full overflow-y-auto space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-300 font-sans">
      {/* Upper header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            แดชบอร์ดภาพรวมระบบ
            <TrendingUp className="h-6 w-6 text-indigo-500" />
          </h1>
          <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1">
            สรุปข้อมูลสถิติใบสมัคร ผลการเรียนเฉลี่ย และสถานะการจัดอันดับ พสวท. ปีการศึกษา 2569
          </p>
        </div>
        <div className="text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 px-4 py-2 rounded-2xl border border-indigo-100 dark:border-indigo-950/50 font-bold self-start md:self-auto">
          อัปเดตแบบเรียลไทม์ (Human-in-the-Loop)
        </div>
      </div>

      {/* Main Stats Counters Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 md:gap-6">
        {/* Total Applications Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-slate-500/5 rounded-bl-3xl group-hover:bg-slate-500/10 transition-colors" />
          <div className="p-2.5 bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-slate-400 rounded-xl w-fit">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">ใบสมัครทั้งหมด</p>
            <h3 className="text-2xl md:text-3xl font-black text-slate-950 dark:text-white mt-1">
              {stats.total.toLocaleString()}
            </h3>
          </div>
        </div>

        {/* Drafts Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-bl-3xl group-hover:bg-blue-500/10 transition-colors" />
          <div className="p-2.5 bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 rounded-xl w-fit">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">บันทึกแบบร่าง</p>
            <h3 className="text-2xl md:text-3xl font-black text-blue-600 dark:text-blue-400 mt-1">
              {stats.draft.toLocaleString()}
            </h3>
          </div>
        </div>

        {/* Submitted Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-bl-3xl group-hover:bg-amber-500/10 transition-colors" />
          <div className="p-2.5 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 rounded-xl w-fit animate-pulse">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">ส่งใบสมัครแล้ว</p>
            <h3 className="text-2xl md:text-3xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {stats.submitted.toLocaleString()}
            </h3>
          </div>
        </div>

        {/* Approved Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-bl-3xl group-hover:bg-emerald-500/10 transition-colors" />
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-xl w-fit">
            <CheckCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">อนุมัติผ่านเกณฑ์</p>
            <h3 className="text-2xl md:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {stats.approved.toLocaleString()}
            </h3>
          </div>
        </div>

        {/* Rejected Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-rose-500/5 rounded-bl-3xl group-hover:bg-rose-500/10 transition-colors" />
          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-xl w-fit">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">ตีกลับแก้ไขเอกสาร</p>
            <h3 className="text-2xl md:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1">
              {stats.rejected.toLocaleString()}
            </h3>
          </div>
        </div>
      </div>

      {/* GPA averages distribution section */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Grade Analytics */}
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              วิเคราะห์ผลการเรียนเฉลี่ยของผู้สมัคร พสวท.
            </h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 mt-1">
              คำนวณถ่วงน้ำหนักโดยเฉลี่ยสะสม 5 ภาคเรียนจากใบสมัครทั้งหมดในระบบ
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* GPAX Box */}
            <div className="p-4 bg-slate-50 dark:bg-zinc-800/40 rounded-2xl text-center space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">GPAX รวม 5 เทอม</p>
              <p className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white">
                {Number(avgStats.avgGpax).toFixed(2)}
              </p>
              <p className="text-[10px] text-slate-400 font-semibold">เกณฑ์ขั้นต่ำ &ge; 3.00</p>
            </div>

            {/* Math GPA Box */}
            <div className="p-4 bg-indigo-50/55 dark:bg-indigo-950/20 rounded-2xl text-center space-y-1">
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">เฉลี่ยคณิตศาสตร์</p>
              <p className="text-2xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400">
                {Number(avgStats.avgMath).toFixed(2)}
              </p>
              <p className="text-[10px] text-indigo-400 dark:text-indigo-500 font-semibold">วิชาหลักคัดเลือก</p>
            </div>

            {/* Science GPA Box */}
            <div className="p-4 bg-purple-50/55 dark:bg-purple-950/20 rounded-2xl text-center space-y-1">
              <p className="text-xs font-semibold text-purple-700 dark:text-purple-400">เฉลี่ยวิทยาศาสตร์</p>
              <p className="text-2xl md:text-3xl font-black text-purple-600 dark:text-purple-400">
                {Number(avgStats.avgSci).toFixed(2)}
              </p>
              <p className="text-[10px] text-purple-400 dark:text-purple-500 font-semibold">วิชาหลักคัดเลือก</p>
            </div>

            {/* English GPA Box */}
            <div className="p-4 bg-sky-50/55 dark:bg-sky-950/20 rounded-2xl text-center space-y-1">
              <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">เฉลี่ยภาษาอังกฤษ</p>
              <p className="text-2xl md:text-3xl font-black text-sky-600 dark:text-sky-400">
                {Number(avgStats.avgEng).toFixed(2)}
              </p>
              <p className="text-[10px] text-sky-400 dark:text-sky-500 font-semibold">วิชาสมทบตรวจสอบ</p>
            </div>
          </div>

          <div className="h-[2px] bg-slate-100 dark:bg-zinc-800" />

          {/* Quick System Navigation Indicators */}
          <div className="grid md:grid-cols-2 gap-4">
            <Link
              href="/admin/review"
              className="flex items-center justify-between p-4 bg-linear-to-r from-slate-50 to-slate-100/50 hover:from-slate-100 hover:to-slate-200/50 dark:from-zinc-900 dark:to-zinc-800 dark:hover:from-zinc-800/80 dark:hover:to-zinc-800/40 border border-slate-200/60 dark:border-zinc-800 rounded-2xl transition-all duration-200 group text-slate-800 dark:text-zinc-200"
            >
              <div>
                <p className="text-sm font-bold">เริ่มตรวจสอบเอกสารคู่ขนาน</p>
                <p className="text-[10px] text-slate-500 mt-0.5">ตรวจเช็คเกณฑ์และรูป ปพ.1 รายคน</p>
              </div>
              <ArrowUpRight className="h-5 w-5 text-slate-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
            </Link>

            <Link
              href="/admin/workflow"
              className="flex items-center justify-between p-4 bg-linear-to-r from-slate-50 to-slate-100/50 hover:from-slate-100 hover:to-slate-200/50 dark:from-zinc-900 dark:to-zinc-800 dark:hover:from-zinc-800/80 dark:hover:to-zinc-800/40 border border-slate-200/60 dark:border-zinc-800 rounded-2xl transition-all duration-200 group text-slate-800 dark:text-zinc-200"
            >
              <div>
                <p className="text-sm font-bold">ควบคุมกระบวนการและจัดอันดับ</p>
                <p className="text-[10px] text-slate-500 mt-0.5">ประมวลผลสอบปิดระบบและส่งออกข้อมูล</p>
              </div>
              <ArrowUpRight className="h-5 w-5 text-slate-400 group-hover:text-purple-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
            </Link>
          </div>
        </div>

        {/* Quick Instructions / Dynamic Help */}
        <div className="bg-linear-to-b from-indigo-950 to-slate-950 border border-indigo-900/35 rounded-3xl p-6 text-white flex flex-col justify-between shadow-lg shadow-slate-950/20">
          <div className="space-y-4">
            <div className="p-2.5 bg-white/10 rounded-xl w-fit">
              <Compass className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">ขั้นตอนการดำเนินงาน พสวท.</h2>
              <p className="text-xs text-indigo-300 mt-1">สรุปขั้นตอนที่เจ้าหน้าที่ต้องทำตามหลักกติกาทีละเฟส</p>
            </div>
            <ul className="space-y-3 text-xs pl-0.5 text-slate-300">
              <li className="flex items-start gap-2">
                <span className="font-extrabold text-indigo-400 shrink-0">1.</span>
                <span>ตรวจสอบใบสมัครที่มีสถานะ "ส่งใบสมัครแล้ว" โดยการอนุมัติหรือตีกลับแก้ไขในระบบ Review Canvas</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-extrabold text-indigo-400 shrink-0">2.</span>
                <span>นำเข้าผลคะแนนสอบรอบแรกผ่านไฟล์ Excel (จากข้อสอบกลาง พสวท.) ในเมนูนำเข้าคะแนนสอบ</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-extrabold text-indigo-400 shrink-0">3.</span>
                <span>ดำเนินการปิดระบบรับสมัคร (Manual Closing) และทำการฟรีซชุดข้อมูลใบสมัครที่ผ่านเกณฑ์</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-extrabold text-indigo-400 shrink-0">4.</span>
                <span>ประมวลผลจัดเรียงอันดับ Ranking ตามเกณฑ์และทำการดึงตารางสรุปคอลัมน์ A ถึง N</span>
              </li>
            </ul>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold mt-6 pt-4 border-t border-white/5">
            ความคุ้มครองข้อมูลส่วนบุคคล (PDPA Compliance) มีผลบังคับใช้
          </div>
        </div>
      </div>

      {/* Recent Submissions Queue */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              คิวใบสมัครส่งใหม่รอดำเนินการล่าสุด (Submitted Queue)
            </h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500 mt-0.5">
              แสดงใบสมัครที่ส่งเข้ามารอการคัดกรองเอกสารระเบียน ปพ.1 ลำดับ 5 คนแรกสุด
            </p>
          </div>
          <Link
            href="/admin/review"
            className="text-xs font-extrabold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors shrink-0"
          >
            ดูคิวผู้สมัครทั้งหมด &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          {latestSubmissions.length > 0 ? (
            <table className="w-full text-left text-sm border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 font-bold text-xs uppercase">
                  <th className="py-3 px-4 font-bold">ชื่อ-นามสกุล</th>
                  <th className="py-3 px-4 font-bold">เลขประจำตัวประชาชน</th>
                  <th className="py-3 px-4 font-bold text-center">GPAX 5 เทอม</th>
                  <th className="py-3 px-4 font-bold text-center">สถานะ</th>
                  <th className="py-3 px-4 font-bold text-center">วันที่ยื่นคำขอ</th>
                  <th className="py-3 px-4 font-bold text-center">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50">
                {latestSubmissions.map((app) => (
                  <tr
                    key={app.id}
                    className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                      {app.firstName} {app.lastName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-zinc-400 font-mono">
                      {app.nationalId}
                    </td>
                    <td className="py-3.5 px-4 text-center font-black text-indigo-600 dark:text-indigo-400">
                      {app.gpax ? Number(app.gpax).toFixed(2) : "-"}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 text-xs font-bold rounded-full border border-amber-100 dark:border-amber-900/30">
                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full shrink-0" />
                        รอดำเนินการ
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-500 dark:text-zinc-500">
                      {app.submittedAt
                        ? new Date(app.submittedAt).toLocaleDateString("th-TH", {
                            day: "numeric",
                            month: "short",
                            year: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          }) + " น."
                        : "-"}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Link
                        href={`/admin/review/${app.id}`}
                        className="inline-flex items-center justify-center px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-950/55 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-xl transition-all duration-200 hover:scale-[1.02]"
                      >
                        เปิด Canvas ตรวจทาน
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="text-center py-10 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl bg-slate-50/50 dark:bg-zinc-950/20">
              <p className="text-sm font-semibold text-slate-500 dark:text-zinc-500">
                ไม่มีใบสมัครที่ส่งเข้ามาใหม่ในขณะนี้
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
