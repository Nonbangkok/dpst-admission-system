"use client";

import { AlertTriangle, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isCoreSubjectCode, getCourseCodeValidationError } from "@/features/applicant/course-code";
import { SEMESTER_NAMES } from "../../constants";
import { useApplyForm } from "../../apply-form-context";
import formStyles from "@/styles/form.module.css";
import { cn } from "@/lib/utils";

export function StepGrades() {
  const {
    grades,
    setGrades,
    addGradeRow,
    removeGradeRow,
    getSemesterCompleteness,
    clientGpas,
    isGradesFormFilled,
    hasCourseCodeErrors,
  } = useApplyForm();

  return (
    <div className={formStyles.stepSection}>
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 space-y-8">
          <div>
            <h2 className={formStyles.stepTitle}>ผลการเรียนรายวิชาบังคับพื้นฐาน 5 ภาคเรียน</h2>
            <p className="text-xs text-rose-500 font-semibold mt-1">
              * กรุณากรอกรหัสวิชาตาม ปพ.1 เฉพาะรายวิชาพื้นฐานเท่านั้น (ห้ามใช้วิชาเพิ่มเติม รหัสตัวที่ 3 ต้องเป็นเลข 1)
            </p>
          </div>

          {Array.from({ length: 5 }).map((_, sIdx) => {
            const semNum = sIdx + 1;
            const semTitle = SEMESTER_NAMES[semNum];
            const semGrades = grades.filter((g) => g.semester === semNum);
            const completeness = getSemesterCompleteness(semNum);

            return (
              <div key={semNum} className={formStyles.semesterCard}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-2 gap-2">
                  <h3 className="font-black text-sm uppercase tracking-wider text-slate-850 dark:text-zinc-200">
                    {semTitle}
                  </h3>
                  {completeness.isComplete ? (
                    <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full shrink-0 border border-emerald-100 dark:border-emerald-900/30">
                      ✓ ครบสาระวิชาพื้นฐานแล้ว
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-full shrink-0 border border-amber-100 dark:border-amber-900/30">
                      ⚠️ ขาดวิชา: {completeness.missing.join(", ")}
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-12 gap-2 sm:gap-4 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider text-center">
                    <div className="col-span-4">รหัสวิชา</div>
                    <div className="col-span-3">หน่วยกิต</div>
                    <div className="col-span-3">เกรด</div>
                    <div className="col-span-2"></div>
                  </div>

                  {semGrades.map((g, idx) => {
                    const globalIdx = grades.findIndex((item) => item === g);
                    const isCodeErr = g.courseCode && !isCoreSubjectCode(g.courseCode);
                    const isCreditMissing =
                      g.courseCode.trim() !== "" &&
                      (g.credit === "" || g.credit === null || g.credit === undefined);
                    const isGradeMissing =
                      g.courseCode.trim() !== "" &&
                      (g.grade === "" || g.grade === null || g.grade === undefined);

                    return (
                      <div key={idx} className="grid grid-cols-12 gap-2 sm:gap-4 items-center">
                        <div className="col-span-4 relative">
                          <input
                            type="text"
                            placeholder="รหัสวิชา"
                            value={g.courseCode}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              const updated = [...grades];
                              updated[globalIdx].courseCode = val;
                              if (val.startsWith("ค")) updated[globalIdx].subjectGroup = "math";
                              else if (val.startsWith("ว")) updated[globalIdx].subjectGroup = "science";
                              else if (val.startsWith("อ")) updated[globalIdx].subjectGroup = "english";
                              setGrades(updated);
                            }}
                            className={cn(
                              "w-full text-center py-2 px-2 text-xs bg-white dark:bg-zinc-800 border rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono font-bold",
                              isCodeErr
                                ? "border-rose-450 border-rose-500/80 dark:border-rose-900 bg-rose-50/10 dark:bg-rose-950/10 text-rose-600 focus:ring-rose-500"
                                : "border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200"
                            )}
                          />
                          {isCodeErr && (
                            <span className="text-[8px] text-rose-500 block text-center leading-none mt-1">
                              {getCourseCodeValidationError(g.courseCode)}
                            </span>
                          )}
                        </div>

                        <div className="col-span-3">
                          <select
                            value={g.credit}
                            onChange={(e) => {
                              const val = e.target.value;
                              const updated = [...grades];
                              updated[globalIdx].credit = val !== "" ? parseFloat(val) : "";
                              setGrades(updated);
                            }}
                            className={cn(
                              "w-full text-center py-2 px-2 text-xs bg-white dark:bg-zinc-800 border rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono",
                              isCreditMissing
                                ? "border-rose-450 border-rose-500/80 dark:border-rose-900 bg-rose-50/10 dark:bg-rose-950/10 text-rose-600 focus:ring-rose-500"
                                : "border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200"
                            )}
                          >
                            <option value="">หน่วยกิต</option>
                            {[0.5, 1.0, 1.5, 2.0, 2.5, 3.0].map((c) => (
                              <option key={c} value={c}>
                                {c.toFixed(1)}
                              </option>
                            ))}
                          </select>
                          {isCreditMissing && (
                            <span className="text-[8px] text-rose-500 block text-center leading-none mt-1 animate-pulse font-semibold">
                              ⚠️ เลือกหน่วยกิต
                            </span>
                          )}
                        </div>

                        <div className="col-span-3">
                          <select
                            value={g.grade}
                            onChange={(e) => {
                              const val = e.target.value;
                              const updated = [...grades];
                              updated[globalIdx].grade = val !== "" ? parseFloat(val) : "";
                              setGrades(updated);
                            }}
                            className={cn(
                              "w-full text-center py-2 px-2 text-xs bg-white dark:bg-zinc-800 border rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono font-bold",
                              isGradeMissing
                                ? "border-rose-450 border-rose-500/80 dark:border-rose-900 bg-rose-50/10 dark:bg-rose-950/10 text-rose-600 focus:ring-rose-500"
                                : "border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200"
                            )}
                          >
                            <option value="">เกรด</option>
                            {[0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0].map((gr) => (
                              <option key={gr} value={gr}>
                                {gr.toFixed(1)}
                              </option>
                            ))}
                          </select>
                          {isGradeMissing && (
                            <span className="text-[8px] text-rose-500 block text-center leading-none mt-1 animate-pulse font-semibold">
                              ⚠️ เลือกเกรด
                            </span>
                          )}
                        </div>

                        <div className="col-span-2 text-center">
                          {semGrades.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeGradeRow(globalIdx)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors inline-flex justify-center items-center"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => addGradeRow(semNum)}
                    className="gap-1.5 text-[10px] sm:text-xs font-black text-blue-600 hover:text-blue-700 dark:text-blue-400 h-auto px-3 py-1.5 uppercase tracking-wider bg-blue-50/50 hover:bg-blue-50 dark:bg-zinc-800/40"
                  >
                    <span>+ เพิ่มรายวิชาบังคับพื้นฐาน</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={formStyles.gpaDashboard}>
          <h3 className="font-black text-sm uppercase tracking-wider text-slate-800 dark:text-white border-b pb-2.5">
            แผงสรุปคำนวณเกรดสด
          </h3>

          <div className="space-y-4">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-600 dark:text-zinc-400">GPAX รวม:</span>
              <span
                className={cn(
                  "font-mono font-black py-1 px-2.5 rounded-lg",
                  clientGpas.gpax >= 3.0
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                )}
              >
                {clientGpas.gpax > 0 ? clientGpas.gpax.toFixed(2) : "-"}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-600 dark:text-zinc-400">เฉลี่ยคณิตฯ:</span>
              <span
                className={cn(
                  "font-mono font-black py-1 px-2.5 rounded-lg",
                  clientGpas.mathGpa >= 3.0
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                )}
              >
                {clientGpas.mathGpa > 0 ? clientGpas.mathGpa.toFixed(2) : "-"}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-600 dark:text-zinc-400">เฉลี่ยวิทย์ฯ:</span>
              <span
                className={cn(
                  "font-mono font-black py-1 px-2.5 rounded-lg",
                  clientGpas.scienceGpa >= 3.0
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                )}
              >
                {clientGpas.scienceGpa > 0 ? clientGpas.scienceGpa.toFixed(2) : "-"}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-600 dark:text-zinc-400">เฉลี่ยอังกฤษ:</span>
              <span
                className={cn(
                  "font-mono font-black py-1 px-2.5 rounded-lg",
                  clientGpas.englishGpa >= 2.75
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                )}
              >
                {clientGpas.englishGpa > 0 ? clientGpas.englishGpa.toFixed(2) : "-"}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-zinc-800 my-4" />

          {clientGpas.errors.length > 0 ? (
            <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-950/50 rounded-2xl p-4 text-[10px] sm:text-xs text-rose-600 dark:text-rose-400 space-y-2">
              <span className="font-bold flex items-center gap-1">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                คุณสมบัติไม่ผ่านเกณฑ์สมัคร
              </span>
              <ul className="list-disc pl-4 space-y-1 font-semibold leading-relaxed">
                {clientGpas.errors.map((e, idx) => (
                  <li key={idx}>{e}</li>
                ))}
              </ul>
            </div>
          ) : isGradesFormFilled &&
            !hasCourseCodeErrors &&
            clientGpas.isEligible &&
            clientGpas.mathGpa > 0 &&
            clientGpas.scienceGpa > 0 &&
            clientGpas.englishGpa > 0 ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-950/50 rounded-2xl p-4 text-[10px] sm:text-xs text-emerald-600 dark:text-emerald-400 flex gap-2">
              <Check className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">คุณสมบัติผ่านเกณฑ์ขั้นต่ำ</span>
                เกรดเฉลี่ยรายสาระวิชาพื้นฐานถูกต้องและเหมาะสมในการสมัคร
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
