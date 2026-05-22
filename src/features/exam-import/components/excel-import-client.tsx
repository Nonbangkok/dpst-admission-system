"use client";

import { useExcelImportController } from "@/features/exam-import/hooks/use-excel-import-controller";
import { FileSpreadsheet, CheckCircle, AlertCircle } from "lucide-react";
import { UploadDropzone } from "./upload-dropzone";
import { TemplateGuide } from "./template-guide";
import { PreflightSummary } from "./preflight-summary";
import { PreflightTable } from "./preflight-table";
import { CommitFooter } from "./commit-footer";

export default function ExcelImportClient() {
  const {
    file,
    fileInputRef,
    isDragActive,
    isParsing,
    isCommitting,
    parseResult,
    errorMsg,
    successMsg,
    filterMismatchOnly,
    setFilterMismatchOnly,
    displayedRows,
    handleDrag,
    handleDrop,
    handleFileInputChange,
    handleCommitScores,
    resetSelectedFile,
    downloadTemplate,
  } = useExcelImportController();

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
          <UploadDropzone
            isDragActive={isDragActive}
            isParsing={isParsing}
            fileInputRef={fileInputRef}
            handleDrag={handleDrag}
            handleDrop={handleDrop}
            handleFileInputChange={handleFileInputChange}
          />
          <TemplateGuide downloadTemplate={downloadTemplate} />
        </>
      )}

      {/* Preflight Summary Table Canvas */}
      {parseResult && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <PreflightSummary
            fileName={file?.name || ""}
            fileSize={file?.size || 0}
            resetSelectedFile={resetSelectedFile}
            totalRows={parseResult.totalRows}
            matchedCount={parseResult.matchedCount}
            mismatchCount={parseResult.mismatchCount}
          />

          <PreflightTable
            displayedRows={displayedRows}
            mismatchCount={parseResult.mismatchCount}
            filterMismatchOnly={filterMismatchOnly}
            setFilterMismatchOnly={setFilterMismatchOnly}
          />

          <CommitFooter
            isCommitting={isCommitting}
            handleCommitScores={handleCommitScores}
          />
        </div>
      )}
    </div>
  );
}
