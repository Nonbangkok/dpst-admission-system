import { CheckCircle2, FileText, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";
import { PageShell } from "@/components/common/page-shell";
import { SectionHeading } from "@/components/common/section-heading";
import { PortalCard } from "./components/portal-card";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";

function PortalFooter() {
  return (
    <footer className="mt-12 border-t border-slate-200/70 dark:border-zinc-700/70 pt-6 text-center text-xs text-slate-500 dark:text-zinc-400">
      © {new Date().getFullYear()} โรงเรียนเบญจมราชูทิศ · ระบบรับสมัคร พสวท.
    </footer>
  );
}

function SecurityNotice() {
  return (
    <div className="mt-12 rounded-2xl border border-indigo-200/65 bg-indigo-50/70 p-4 text-sm text-slate-700 dark:border-indigo-900/40 dark:bg-indigo-950/25 dark:text-zinc-300">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
        <p>
          <span className="font-semibold text-indigo-800 dark:text-indigo-300">ความปลอดภัยของข้อมูล:</span> ระบบนี้จัดเก็บเอกสารส่วนบุคคลในพื้นที่ส่วนตัวและควบคุมการเข้าถึงตามสิทธิ์
          เพื่อรองรับข้อกำหนดด้าน PDPA อย่างเคร่งครัด
        </p>
      </div>
    </div>
  );
}

export default function PortalHomePage() {
  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-zinc-950 font-prompt">
      <Navbar />
      <PageShell contentClassName="pt-28 pb-12 lg:pt-32 lg:pb-16 relative z-10">
        <div className="mx-auto max-w-5xl">
        <div className="mb-12 flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/75 bg-white/80 px-4 py-1.5 text-xs font-semibold tracking-wide text-indigo-700 dark:border-indigo-900/55 dark:bg-zinc-900/70 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Admission Portal 2026
          </div>
        </div>

        <div className="mb-14 text-center">
          <div className="mb-4 inline-flex items-center justify-center rounded-3xl bg-indigo-50 p-3 text-indigo-600 ring-4 ring-indigo-100/70 dark:bg-indigo-950/35 dark:text-indigo-300 dark:ring-indigo-950/45">
            <GraduationCap className="h-11 w-11" />
          </div>
          <SectionHeading
            className="space-y-4"
            titleClassName="text-3xl sm:text-4xl"
            descriptionClassName="mx-auto max-w-3xl text-base sm:text-lg"
            title="ระบบรับสมัครนักเรียนเข้าโครงการ พสวท. สู่ความเป็นเลิศ"
            description="ระดับมัธยมศึกษาตอนปลาย ศูนย์โรงเรียนเบญจมราชูทิศ สำหรับผู้สมัครและเจ้าหน้าที่ในขั้นตอนสมัคร ตรวจสอบ และจัดอันดับ"
          />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <PortalCard
            title="สำหรับผู้สมัคร (นักเรียน)"
            description="กรอกใบสมัครออนไลน์ อัปโหลดเอกสาร ปพ.1 และตรวจสอบสถานะแบบเรียลไทม์ในระบบเดียว"
            icon={FileText}
            accent="indigo"
            actions={[
              { href: "/apply", label: "เข้าสู่ฟอร์มสมัครออนไลน์", tone: "primary" },
              { href: "/status", label: "ตรวจสอบสถานะการสมัคร", tone: "secondary" },
            ]}
          />

          <PortalCard
            title="สำหรับเจ้าหน้าที่ (Admin)"
            description="ตรวจเอกสารแบบคู่ขนาน นำเข้าคะแนน และประมวลผลจัดอันดับตามกติกา Tie-break อย่างโปร่งใส"
            icon={ShieldCheck}
            accent="emerald"
            actions={[
              { href: "/admin", label: "เข้าสู่ระบบจัดการเจ้าหน้าที่", tone: "primary" },
            ]}
          />
        </div>

        <SecurityNotice />
        <PortalFooter />
      </div>
    </PageShell>
    <ContactFab />
    </div>
  );
}
