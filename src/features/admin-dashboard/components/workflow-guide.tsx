import React from "react";
import { Compass } from "lucide-react";

export function WorkflowGuide() {
  return (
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
            <span>ตรวจสอบใบสมัครที่มีสถานะ &quot;ส่งใบสมัครแล้ว&quot; โดยการอนุมัติหรือตีกลับแก้ไขในระบบ Review Canvas</span>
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
  );
}
