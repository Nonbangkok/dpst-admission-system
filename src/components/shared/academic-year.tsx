"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_ACADEMIC_YEAR } from "@/lib/academic-year";

const AcademicYearContext = createContext<number>(DEFAULT_ACADEMIC_YEAR);

/** Provides the academic year from the admin settings (read in the root layout) to client components. */
export function AcademicYearProvider({ year, children }: { year: number; children: ReactNode }) {
  return <AcademicYearContext value={year}>{children}</AcademicYearContext>;
}

export function useAcademicYear(): number {
  return useContext(AcademicYearContext);
}

/** The academic year (พ.ศ.) as text, e.g. inside a sentence: ปีการศึกษา <AcademicYear /> */
export function AcademicYear() {
  return <>{useAcademicYear()}</>;
}
