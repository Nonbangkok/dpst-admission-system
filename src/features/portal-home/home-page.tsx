import { CheckCircle2, FileText, ShieldCheck } from "lucide-react";
import { PageShell } from "@/components/common/page-shell";
import { PortalCard } from "./components/portal-card";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";
import { Footer } from "@/components/shared/footer";

export default function PortalHomePage() {
  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-zinc-950 font-prompt">
      <Navbar />
      <PageShell contentClassName="pt-24 pb-24 relative z-10">
        <div className="mx-auto max-w-5xl space-y-4">
          {/* Header Breadcrumbs & Title */}
          <div className="space-y-4">
            <div className="flex pb-6 justify-center">
              <h1 className="inline-flex items-center justify-center px-5 py-1 bg-[#0b52a7] dark:bg-[#0c5dc0] text-white text-xl sm:text-1xl font-bold rounded-full tracking-wide shadow-sm select-none font-prompt">
                ระบบรับสมัครออนไลน์
              </h1>
            </div>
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

      </div>
      </PageShell>
      <Footer />
      <ContactFab />
    </div>
  );
}
