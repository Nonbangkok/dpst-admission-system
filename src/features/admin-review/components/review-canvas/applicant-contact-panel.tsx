import React from "react";
import { Phone, Mail, MapPin } from "lucide-react";
import { Application } from "../../types";

interface ApplicantContactPanelProps {
  application: Application;
}

/** Joins the Thai address parts that were filled in. */
function formatAddress(app: Application): string {
  const parts = [
    app.addressNo,
    app.addressMoo && `หมู่ ${app.addressMoo}`,
    app.addressSoi && `ซอย ${app.addressSoi}`,
    app.addressRoad && `ถนน ${app.addressRoad}`,
    app.addressSubdistrict && `ต.${app.addressSubdistrict}`,
    app.addressDistrict && `อ.${app.addressDistrict}`,
    app.addressProvince && `จ.${app.addressProvince}`,
    app.addressZipcode,
  ].filter((part) => part && part.trim());
  return parts.join(" ");
}

function Row({ icon: Icon, label, value, href }: { icon: typeof Phone; label: string; value: string | null; href?: string }) {
  return (
    <div className="flex items-start gap-2.5 text-xs">
      <Icon className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className="text-slate-400 font-semibold">{label}</p>
        {value ? (
          href ? (
            <a href={href} className="font-bold text-[#0b52a7] dark:text-blue-400 hover:underline break-all">
              {value}
            </a>
          ) : (
            <p className="font-bold text-slate-800 dark:text-zinc-200 break-words">{value}</p>
          )
        ) : (
          <p className="font-semibold text-slate-400">ยังไม่กรอก</p>
        )}
      </div>
    </div>
  );
}

export function ApplicantContactPanel({ application }: ApplicantContactPanelProps) {
  const address = formatAddress(application);
  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5 shadow-sm space-y-3">
      <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-300">ข้อมูลติดต่อผู้สมัคร</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Row icon={Phone} label="เบอร์โทรศัพท์ผู้สมัคร" value={application.phone} href={application.phone ? `tel:${application.phone}` : undefined} />
        <Row icon={Phone} label="เบอร์โทรศัพท์ผู้ปกครอง" value={application.guardianPhone} href={application.guardianPhone ? `tel:${application.guardianPhone}` : undefined} />
        <Row icon={Mail} label="อีเมล (ใช้กู้คืนรหัสผ่าน)" value={application.email} href={application.email ? `mailto:${application.email}` : undefined} />
        <Row icon={MapPin} label="ที่อยู่" value={address || null} />
      </div>
    </div>
  );
}
