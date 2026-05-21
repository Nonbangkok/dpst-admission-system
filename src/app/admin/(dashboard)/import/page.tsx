"use client";

import React, { useState, useRef } from "react";
import { parseExcelScoresAction, commitExcelScoresAction, PreflightResult } from "@/features/exam-import/actions";
import {
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle,
  Loader2,
  AlertCircle,
  TrendingUp,
  Search,
  Eye,
  Settings,
  Download,
  HelpCircle
} from "lucide-react";

export default function ExcelImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [parseResult, setParseResult] = useState<PreflightResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [filterMismatchOnly, setFilterMismatchOnly] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = () => {
    const headers = ["เลขประจำตัวสอบ", "ลำดับประกาศ", "คะแนนคณิตศาสตร์", "คะแนนวิทยาศาสตร์"];
    const rows = [
      ["EX69001", "1", "85.50", "78.00"],
      ["EX69002", "2", "74.00", "88.50"],
      ["EX69003", "3", "92.00", "91.00"],
    ];
    
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "dpst_exam_scores_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Convert file to base64 and call parsing action
  const processFile = async (selectedFile: File) => {
    if (!selectedFile.name.endsWith(".xlsx")) {
      setErrorMsg("กรุณาเลือกไฟล์ Excel นามสกุล .xlsx เท่านั้น");
      return;
    }

    setFile(selectedFile);
    setIsParsing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setParseResult(null);

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const arrBuffer = e.target?.result as ArrayBuffer;
        if (!arrBuffer) {
          setErrorMsg("ไม่สามารถอ่านข้อมูลไฟล์ได้");
          setIsParsing(false);
          return;
        }

        // Convert array buffer to base64 securely
        const bytes = new Uint8Array(arrBuffer);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = window.btoa(binary);

        const result = await parseExcelScoresAction(base64);

        setIsParsing(false);
        if (result.success) {
          setParseResult(result);
        } else {
          setErrorMsg(result.error || "เกิดข้อผิดพลาดในการวิเคราะห์ไฟล์");
          if (result.isEncrypted) {
            // Focus warning
            console.warn("Excel is Password-Protected.");
          }
        }
      };
      reader.readAsArrayBuffer(selectedFile);
    } catch (e: any) {
      console.error(e);
      setErrorMsg("เกิดข้อผิดพลาด: " + e.message);
      setIsParsing(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Commit parsed rows inside SQL Transaction
  const handleCommitScores = async () => {
    if (!parseResult || parseResult.rows.length === 0) return;

    setIsCommitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const scoresToCommit = parseResult.rows.map((r) => ({
      examId: r.examId,
      announcementOrder: r.announcementOrder,
      mathScore: r.mathScore,
      scienceScore: r.scienceScore,
    }));

    const result = await commitExcelScoresAction(scoresToCommit);

    setIsCommitting(false);
    if (result.success) {
      setSuccessMsg(`นำเข้าข้อมูลคะแนนสอบรอบแรก พสวท. สำเร็จทั้งหมด ${result.count} รายการแล้ว!`);
      setParseResult(null);
      setFile(null);
    } else {
      setErrorMsg(result.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูลเข้าเซิร์ฟเวอร์");
    }
  };

  // Filter parsed rows depending on mismatch filter checkbox
  const displayedRows = parseResult
    ? parseResult.rows.filter((r) => !filterMismatchOnly || r.status === "mismatch")
    : [];

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto w-full h-full overflow-y-auto space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-300 font-sans">
      {/* Header section */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
          นำเข้าคะแนนสอบรอบแรก พสวท.
          <FileSpreadsheet className="h-7 w-7 text-indigo-500" />
        </h1>
        <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400 mt-1">
          นำเข้าตารางผลคะแนนสอบรอบแรก (คณิต-วิทย์) ในรูปแบบไฟล์ Excel (.xlsx) เพื่อเตรียมประมวลผลจัดเรียง Ranking คัดเลือก
        </p>
      </div>

      {/* Global Toast Banners */}
      {errorMsg && (
        <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/30 text-rose-700 dark:text-rose-400 p-4 rounded-3xl animate-in shake duration-300">
          <AlertCircle className="h-5.5 w-5.5 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">เกิดข้อขัดข้องในการตรวจสอบ</p>
            <p className="text-xs font-semibold mt-1 leading-relaxed">{errorMsg}</p>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/30 text-emerald-700 dark:text-emerald-400 p-4 rounded-3xl animate-in fade-in duration-300">
          <CheckCircle className="h-5.5 w-5.5 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">ดำเนินการนำเข้าข้อมูลเสร็จสิ้น</p>
            <p className="text-xs font-semibold mt-1 leading-relaxed">{successMsg}</p>
          </div>
        </div>
      )}

      {/* Drag & Drop Zone Card */}
      {!parseResult && (
        <>
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-12 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[300px] ${
              isDragActive
                ? "border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/15"
                : "border-slate-350 dark:border-zinc-800 hover:border-indigo-400 dark:hover:border-indigo-950 bg-white dark:bg-zinc-900 hover:bg-slate-50/50 dark:hover:bg-zinc-800/10"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInputChange}
              accept=".xlsx"
              className="hidden"
            />

            {isParsing ? (
              <div className="space-y-4">
                <Loader2 className="h-12 w-12 text-indigo-500 animate-spin mx-auto" />
                <div>
                  <p className="text-base font-bold text-slate-800 dark:text-zinc-200">
                    กำลังประมวลผลวิเคราะห์ไฟล์ (Preflight Check)...
                  </p>
                  <p className="text-xs text-slate-500 mt-1 font-semibold">
                    ระบบกำลังอ่านข้อมูลแถวคอลัมน์ และจับคู่รายชื่อผู้สมัครสะสมในระบบเพื่อประเมินความเข้ากันได้
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5 max-w-md">
                <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-3xl w-fit mx-auto">
                  <Upload className="h-8 w-8" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-base font-black text-slate-900 dark:text-white">
                    ลากไฟล์ข้อมูล Excel มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์
                  </p>
                  <p className="text-xs font-semibold text-slate-500 dark:text-zinc-500">
                    รองรับรูปแบบเฉพาะนามสกุลไฟล์ <span className="font-bold text-indigo-500 font-mono">.xlsx</span> เท่านั้น
                  </p>
                </div>
                <div className="text-[10px] bg-slate-100 dark:bg-zinc-800 p-3 rounded-2xl text-slate-500 leading-relaxed font-semibold">
                  <span className="font-bold block text-slate-600 dark:text-zinc-400 mb-1">
                    💡 คำแนะนำคอลัมน์ Excel:
                  </span>
                  ไฟล์ Excel ควรมีหัวตารางระบุ เลขประจำตัวสอบ, ลำดับประกาศ, คะแนนคณิตศาสตร์, คะแนนวิทยาศาสตร์ หากหัวตารางไม่ตรง ระบบจะตรวจหาคอลัมน์เรียงตามลำดับข้อมูลให้อัตโนมัติ
                </div>
              </div>
            )}
          </div>

          {/* รูปแบบไฟล์ Excel ที่ยอมรับและแนะนำ */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    รูปแบบโครงสร้างไฟล์ Excel ที่ระบบแนะนำ
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    ไฟล์นำเข้าควรระบุหัวตารางในแถวแรก (Row 1) และเรียงลำดับคอลัมน์ที่ต้องการดังนี้
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  downloadTemplate();
                }}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl transition-all cursor-pointer shadow-md shadow-emerald-900/10 hover:shadow-emerald-800/15"
              >
                <Download className="h-4 w-4" />
                <span>ดาวน์โหลดเทมเพลตตัวอย่าง (.csv)</span>
              </button>
            </div>

            {/* Mock Spreadsheet Grid */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 dark:text-zinc-500 select-none">
                <HelpCircle className="h-4 w-4" />
                <span>ตัวอย่างการกรอกข้อมูลและโครงสร้างหัวตาราง (Excel Sheet View):</span>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xs">
                <table className="w-full text-left text-xs border-collapse min-w-[650px] bg-slate-50/30 dark:bg-zinc-950/10">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-zinc-800/80 border-b border-slate-200 dark:border-zinc-700 text-slate-400 dark:text-zinc-550 font-bold select-none text-[10px]">
                      <th className="py-1 px-3 border-r border-slate-200 dark:border-zinc-700 text-center w-12 bg-slate-200/50 dark:bg-zinc-850"></th>
                      <th className="py-1 px-3 border-r border-slate-200 dark:border-zinc-700 text-center uppercase">A</th>
                      <th className="py-1 px-3 border-r border-slate-200 dark:border-zinc-700 text-center uppercase">B</th>
                      <th className="py-1 px-3 border-r border-slate-200 dark:border-zinc-700 text-center uppercase">C</th>
                      <th className="py-1 px-3 text-center uppercase">D</th>
                    </tr>
                    <tr className="bg-indigo-50/35 dark:bg-indigo-950/10 border-b border-slate-200 dark:border-zinc-700 text-indigo-900 dark:text-indigo-400 font-extrabold text-[11px]">
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center font-bold bg-slate-100 dark:bg-zinc-800 text-slate-400 select-none w-12">1</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-bold">
                        เลขประจำตัวสอบ
                        <span className="text-[9px] font-semibold text-slate-450 dark:text-zinc-500 block font-mono mt-0.5">exam_id</span>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-bold">
                        ลำดับประกาศ
                        <span className="text-[9px] font-semibold text-slate-450 dark:text-zinc-500 block font-mono mt-0.5">announcement_order</span>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-bold">
                        คะแนนคณิตศาสตร์
                        <span className="text-[9px] font-semibold text-slate-450 dark:text-zinc-500 block font-mono mt-0.5">math_score</span>
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        คะแนนวิทยาศาสตร์
                        <span className="text-[9px] font-semibold text-slate-450 dark:text-zinc-500 block font-mono mt-0.5">science_score</span>
                      </td>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 font-mono text-[11px] text-slate-700 dark:text-zinc-350">
                    <tr className="hover:bg-slate-100/30 dark:hover:bg-zinc-800/10">
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center font-bold bg-slate-100 dark:bg-zinc-800 text-slate-400 select-none w-12">2</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-bold text-slate-900 dark:text-white">EX69001</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-extrabold text-indigo-600 dark:text-indigo-400 text-center">1</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center">85.50</td>
                      <td className="py-2.5 px-3 text-center">78.00</td>
                    </tr>
                    <tr className="hover:bg-slate-100/30 dark:hover:bg-zinc-800/10">
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center font-bold bg-slate-100 dark:bg-zinc-800 text-slate-400 select-none w-12">3</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-bold text-slate-900 dark:text-white">EX69002</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-extrabold text-indigo-600 dark:text-indigo-400 text-center">2</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center">74.00</td>
                      <td className="py-2.5 px-3 text-center">88.50</td>
                    </tr>
                    <tr className="hover:bg-slate-100/30 dark:hover:bg-zinc-800/10">
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center font-bold bg-slate-100 dark:bg-zinc-800 text-slate-400 select-none w-12">4</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-bold text-slate-900 dark:text-white">EX69003</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 font-extrabold text-indigo-600 dark:text-indigo-400 text-center">3</td>
                      <td className="py-2.5 px-3 border-r border-slate-200 dark:border-zinc-700 text-center">92.00</td>
                      <td className="py-2.5 px-3 text-center">91.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Field guidelines */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="bg-slate-50 dark:bg-zinc-950/20 p-4 rounded-2xl border border-slate-100 dark:border-zinc-850 space-y-2">
                <h4 className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  รายละเอียดคอลัมน์สำคัญ
                </h4>
                <ul className="text-xs text-slate-650 dark:text-zinc-400 space-y-2 font-semibold pl-2">
                  <li>
                    <span className="font-bold text-slate-800 dark:text-zinc-300">1. เลขประจำตัวสอบ (Column A):</span> รหัสระบุตัวตนของการสอบรอบแรกของผู้สมัคร (เช่น <code className="bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded font-mono font-bold text-indigo-500">EX69001</code>)
                  </li>
                  <li>
                    <span className="font-bold text-slate-800 dark:text-zinc-300">2. ลำดับประกาศ (Column B):</span> เลขลำดับในประกาศผลสอบรอบแรก ซึ่งเป็นคีย์สำหรับ **เชื่อมโยงจับคู่** กับข้อมูลใบสมัครสะสมในระบบพอร์ทัล
                  </li>
                </ul>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-950/20 p-4 rounded-2xl border border-slate-100 dark:border-zinc-850 space-y-2">
                <h4 className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  กฎระเบียบการกรอกคะแนน
                </h4>
                <ul className="text-xs text-slate-650 dark:text-zinc-400 space-y-2 font-semibold pl-2">
                  <li>
                    <span className="font-bold text-slate-800 dark:text-zinc-300">3. คะแนนคณิตศาสตร์ (Column C):</span> คะแนนเต็มปกติ รองรับทศนิยมสูงสุด 2 ตำแหน่ง
                  </li>
                  <li>
                    <span className="font-bold text-slate-800 dark:text-zinc-300">4. คะแนนวิทยาศาสตร์ (Column D):</span> คะแนนเต็มปกติ รองรับทศนิยมสูงสุด 2 ตำแหน่ง
                  </li>
                </ul>
              </div>
            </div>

            <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-bold bg-slate-100/50 dark:bg-zinc-950/10 p-3 rounded-2xl leading-relaxed">
              💡 **คำแนะนำการจับคู่ (Automatic Mapping):** ระบบวิเคราะห์หัวตารางอัจฉริยะ (Smart Header Resolver) ของพอร์ทัลจะทำการจับคู่คอลัมน์โดยไม่จำกัดตัวพิมพ์เล็ก-ใหญ่ และพิจารณาจากคำที่มี เช่น &quot;เลขประจำตัวสอบ&quot;, &quot;ลำดับประกาศ&quot;, &quot;คณิต&quot;, &quot;วิทย์&quot; เพื่อให้สามารถใช้ไฟล์ Excel จากคณะกรรมการกลางนำเข้าได้อย่างยืดหยุ่นที่สุด
            </div>
          </div>
        </>
      )}

      {/* Preflight Summary Table Canvas */}
      {parseResult && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
          {/* File summary bar */}
          <div className="bg-slate-100 dark:bg-zinc-800 p-4 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-600 text-white rounded-xl">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{file?.name}</p>
                <p className="text-[10px] text-slate-500 font-semibold font-mono">
                  ขนาดไฟล์: {Math.round((file?.size || 0) / 1024)} KB • วิเคราะห์ผ่านเกณฑ์เรียบร้อย
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setParseResult(null);
                setFile(null);
              }}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 dark:hover:text-rose-400 bg-white dark:bg-zinc-950 px-4 py-2 rounded-xl transition-all cursor-pointer self-start sm:self-auto border border-slate-200 dark:border-zinc-800"
            >
              ยกเลิกและเลือกไฟล์ใหม่
            </button>
          </div>

          {/* Preflight statistics cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Total Row Parse */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-2">
              <p className="text-xs font-bold text-slate-400">จำนวนแถวที่ประมวลผลทั้งหมด</p>
              <h3 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white">
                {parseResult.totalRows.toLocaleString()} <span className="text-xs font-semibold text-slate-400">รายการ</span>
              </h3>
              <p className="text-[10px] text-slate-500 font-medium">ไม่นับรวมแถวหัวตารางและแถวว่างเปล่า</p>
            </div>

            {/* Matched Applicant */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-2">
              <p className="text-xs font-bold text-emerald-500">จับคู่ตรงกับผู้สมัครในฐานข้อมูล</p>
              <h3 className="text-2xl md:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                {parseResult.matchedCount.toLocaleString()} <span className="text-xs font-semibold text-slate-400">รายการ</span>
              </h3>
              <p className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle className="h-3.5 w-3.5" />
                มีใบสมัครสมบูรณ์ในฐานข้อมูล ค้นหาจับคู่ได้ถูกต้อง
              </p>
            </div>

            {/* Mismatched / Warning */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-2">
              <p className="text-xs font-bold text-amber-500">ไม่พบเลขลำดับประกาศในฐานข้อมูล</p>
              <h3 className="text-2xl md:text-3xl font-black text-amber-600 dark:text-amber-400">
                {parseResult.mismatchCount.toLocaleString()} <span className="text-xs font-semibold text-slate-400">รายการ</span>
              </h3>
              <p className="text-[10px] text-amber-600 font-semibold flex items-start gap-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>คำเตือน: คะแนนเหล่านี้จะถูกเซฟเก็บไว้ แต่จะไม่ผูกโยงชื่อสมัครสะสม</span>
              </p>
            </div>
          </div>

          {/* Preflight Summary Table */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-850 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ตารางจำแนกผลวิเคราะห์ความเข้ากันได้ (Preflight Summary Table)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  โปรดตรวจสอบความครบถ้วนก่อนยืนยันกดบันทึกเขียนทับคะแนน (Upsert Transaction) ลงฐานข้อมูล
                </p>
              </div>

              {/* Mismatch toggle checkbox filter */}
              {parseResult.mismatchCount > 0 && (
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/20 px-3 py-2 rounded-xl border border-amber-100 dark:border-amber-900/30">
                  <input
                    type="checkbox"
                    checked={filterMismatchOnly}
                    onChange={(e) => setFilterMismatchOnly(e.target.checked)}
                    className="h-3.5 w-3.5 cursor-pointer accent-amber-500 rounded-md"
                  />
                  <span>กรองแสดงเฉพาะคอลัมน์ที่ไม่พบคู่ตรง ({parseResult.mismatchCount})</span>
                </label>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 font-bold uppercase">
                    <th className="py-2.5 px-3 font-bold text-center">แถวที่</th>
                    <th className="py-2.5 px-3 font-bold">เลขประจำตัวสอบรอบแรก</th>
                    <th className="py-2.5 px-3 font-bold text-center">ลำดับประกาศสอบ</th>
                    <th className="py-2.5 px-3 font-bold">ชื่อ-นามสกุลผู้สมัครที่จับคู่</th>
                    <th className="py-2.5 px-3 font-bold text-center">คะแนนคณิต</th>
                    <th className="py-2.5 px-3 font-bold text-center">คะแนนวิทย์</th>
                    <th className="py-2.5 px-3 font-bold text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50">
                  {displayedRows.map((row) => (
                    <tr
                      key={row.rowNum}
                      className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/20 transition-colors"
                    >
                      <td className="py-2.5 px-3 text-center text-slate-400 font-semibold font-mono">
                        {row.rowNum}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-zinc-300 font-mono">
                        {row.examId}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700 dark:text-zinc-400 font-mono">
                        {row.announcementOrder}
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {row.studentName ? (
                          <span className="text-slate-900 dark:text-white">
                            {row.studentName}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-zinc-650 italic font-semibold">
                            - ไม่มีใบสมัครสะสมในระบบ -
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-extrabold text-slate-800 dark:text-zinc-300 font-mono">
                        {row.mathScore}
                      </td>
                      <td className="py-2.5 px-3 text-center font-extrabold text-slate-800 dark:text-zinc-300 font-mono">
                        {row.scienceScore}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.status === "matched" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 rounded-md font-bold">
                            <span className="w-1 h-1 bg-emerald-500 rounded-full" />
                            จับคู่สำเร็จ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 rounded-md font-bold">
                            <span className="w-1 h-1 bg-amber-500 rounded-full" />
                            พบคะแนนเดี่ยว
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Confirm Write to Database CTA */}
            <div className="pt-4 border-t border-slate-100 dark:border-zinc-850 flex flex-col sm:flex-row justify-between items-center gap-4">
              <p className="text-[11px] text-slate-500 leading-relaxed font-semibold max-w-xl text-center sm:text-left">
                ⚠️ <span className="font-bold text-slate-650 dark:text-zinc-400">การยืนยันการนำเข้า:</span> ข้อมูลจะถูกเขียนบันทึกด้วยระบบ Upsert หากมีคะแนนประจำตัวสอบนี้อยู่ในระบบแล้ว จะปรับปรุงคะแนนใหม่ทันที (SQL transaction atomic protection)
              </p>

              <button
                onClick={handleCommitScores}
                disabled={isCommitting}
                className="w-full sm:w-auto py-3 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm rounded-2xl transition-all cursor-pointer shadow-lg shadow-indigo-900/20 hover:shadow-indigo-800/20 flex items-center justify-center gap-2"
              >
                {isCommitting ? (
                  <>
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                    <span>กำลังบันทึกคะแนนลงเซิร์ฟเวอร์...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4.5 w-4.5" />
                    <span>ยืนยันนำเข้าคะแนนเข้าสู่ฐานข้อมูล</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
