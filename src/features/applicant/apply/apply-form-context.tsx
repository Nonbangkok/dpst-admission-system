"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import {
  loginOrCreateApplication,
  restoreApplicantSession,
  saveApplicationDraft,
  submitOrUpdateApplication,
  logoutApplicant,
} from "@/features/applicant/actions";
import {
  hydrateFromApplication,
  mergeWithLocalDraft,
  type ApplicationPayload,
} from "./lib/hydrate-application";
import {
  loadDraftFromStorage,
  saveDraftToStorage,
  clearDraftFromStorage,
  shouldPreferLocalDraft,
  type ApplyDraftSnapshot,
} from "./lib/draft-storage";
import { calculateWeightedAverage } from "@/features/ranking/grades";
import { isCoreSubjectCode } from "@/features/applicant/course-code";
import { SCHOOL_LIST } from "@/features/applicant/schools";
import { isValidNationalId as validateNationalId } from "@/lib/national-id";
import { DEFAULT_COURSES } from "./constants";
import type {
  PersonalForm,
  ContactAddressForm,
  SchoolForm,
  GradeRow,
  AttachmentsList,
  PreviewModalState,
  AddressDbRow,
  ClientGpas,
  UploadSlotKey,
} from "./types";
import formStyles from "@/styles/form.module.css";

type ApplyFormContextValue = {
  sessionRestoring: boolean;
  draftSaving: boolean;
  step: number;
  setStep: React.Dispatch<React.SetStateAction<number>>;
  nationalIdInput: string;
  setNationalIdInput: React.Dispatch<React.SetStateAction<string>>;
  loading: boolean;
  submitting: boolean;
  errorMsg: string | null;
  setErrorMsg: React.Dispatch<React.SetStateAction<string | null>>;
  touched: Record<string, boolean>;
  markTouched: (field: string) => void;
  personal: PersonalForm;
  setPersonal: React.Dispatch<React.SetStateAction<PersonalForm>>;
  contactAddress: ContactAddressForm;
  setContactAddress: React.Dispatch<React.SetStateAction<ContactAddressForm>>;
  school: SchoolForm;
  setSchool: React.Dispatch<React.SetStateAction<SchoolForm>>;
  gpaxInput: string;
  setGpaxInput: React.Dispatch<React.SetStateAction<string>>;
  grades: GradeRow[];
  setGrades: React.Dispatch<React.SetStateAction<GradeRow[]>>;
  addGradeRow: (semesterNum: number) => void;
  removeGradeRow: (globalIdx: number) => void;
  getSemesterCompleteness: (semNum: number) => { isComplete: boolean; missing: string[] };
  attachmentsList: AttachmentsList;
  setAttachmentsList: React.Dispatch<React.SetStateAction<AttachmentsList>>;
  previewUrls: Record<string, string>;
  setPreviewUrls: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  previewModal: PreviewModalState;
  setPreviewModal: React.Dispatch<React.SetStateAction<PreviewModalState>>;
  consentChecked: boolean;
  setConsentChecked: React.Dispatch<React.SetStateAction<boolean>>;
  addressDb: AddressDbRow[];
  clientGpas: ClientGpas;
  isGradesFormFilled: boolean;
  hasCourseCodeErrors: boolean;
  isValidNationalId: boolean;
  schoolSuggestions: typeof SCHOOL_LIST;
  uniqueProvinces: string[];
  subdistrictSuggestions: AddressDbRow[];
  districtSuggestions: AddressDbRow[];
  zipcodeSuggestions: AddressDbRow[];
  uniqueContactProvinces: string[];
  fieldErrors: Record<string, string>;
  FieldError: React.FC<{ name: string }>;
  fieldBorder: (name: string) => string;
  handleLogin: (e: React.FormEvent) => Promise<void>;
  handleFileUpload: (
    e: React.ChangeEvent<HTMLInputElement>,
    type: UploadSlotKey
  ) => Promise<void>;
  handleFinalSubmit: () => Promise<void>;
  nextStep: () => void;
  prevStep: () => void;
  handleLogout: () => Promise<void>;
  visitedSteps: Record<number, boolean>;
  stepValidities: Record<number, boolean>;
  goToStep: (targetStep: number) => void;
  applicationStatus: string | null;
  isSubmitted: boolean;
  progressPercent: number;
};

const ApplyFormContext = createContext<ApplyFormContextValue | null>(null);

export function ApplyFormProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [sessionRestoring, setSessionRestoring] = useState(true);
  const [draftSaving, setDraftSaving] = useState(false);
  const [step, setStep] = useState<number>(0);
  const [nationalIdInput, setNationalIdInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<string | null>(null);
  const isSubmitted = useMemo(() => {
    return !!(applicationStatus && applicationStatus !== "draft");
  }, [applicationStatus]);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const markTouched = useCallback(
    (field: string) => setTouched((prev) => ({ ...prev, [field]: true })),
    []
  );

  const [visitedSteps, setVisitedSteps] = useState<Record<number, boolean>>({ 1: true });

  useEffect(() => {
    if (step >= 1 && step <= 6) {
      setVisitedSteps((prev) => {
        if (prev[step]) return prev;
        return { ...prev, [step]: true };
      });
    }
  }, [step]);

  const [personal, setPersonal] = useState<PersonalForm>({
    title: "",
    firstName: "",
    lastName: "",
    announcementOrder: "",
  });

  const [contactAddress, setContactAddress] = useState<ContactAddressForm>({
    email: "",
    phone: "",
    guardianPhone: "",
    addressNo: "",
    addressMoo: "",
    addressSoi: "",
    addressRoad: "",
    addressSubdistrict: "",
    addressDistrict: "",
    addressProvince: "",
    addressZipcode: "",
  });

  const [school, setSchool] = useState<SchoolForm>({
    schoolName: "",
    schoolProvince: "",
  });

  const [gpaxInput, setGpaxInput] = useState<string>("");
  const [grades, setGrades] = useState<GradeRow[]>(DEFAULT_COURSES);

  const addGradeRow = useCallback((semesterNum: number) => {
    setGrades((prev) => [
      ...prev,
      {
        semester: semesterNum,
        courseCode: "",
        credit: "",
        grade: "",
        subjectGroup: "math",
        courseName: "",
      },
    ]);
  }, []);

  const removeGradeRow = useCallback((globalIdx: number) => {
    setGrades((prev) => prev.filter((_, idx) => idx !== globalIdx));
  }, []);

  const getSemesterCompleteness = useCallback(
    (semNum: number) => {
      const semGrades = grades.filter((g) => g.semester === semNum);
      const missing: string[] = [];

      const hasMath = semGrades.some((g) =>
        (g.courseCode || "").trim().toUpperCase().startsWith("ค")
      );
      const hasScience = semGrades.some((g) =>
        (g.courseCode || "").trim().toUpperCase().startsWith("ว")
      );
      const hasEnglish = semGrades.some((g) =>
        (g.courseCode || "").trim().toUpperCase().startsWith("อ")
      );

      if (!hasMath) missing.push("คณิตศาสตร์ (ค)");
      if (!hasScience) missing.push("วิทยาศาสตร์ (ว)");
      if (!hasEnglish) missing.push("ภาษาอังกฤษ (อ)");

      return {
        isComplete: missing.length === 0,
        missing,
      };
    },
    [grades]
  );

  const [attachmentsList, setAttachmentsList] = useState<AttachmentsList>({
    photo: null,
    transcriptFront: null,
    transcriptBack: null,
    idCard: null,
  });

  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [previewModal, setPreviewModal] = useState<PreviewModalState>(null);
  const [consentChecked, setConsentChecked] = useState<boolean>(false);

  const applyHydratedState = useCallback(
    (
      nationalId: string,
      app: ApplicationPayload | null,
      options?: { step?: number; consentChecked?: boolean }
    ) => {
      const server = hydrateFromApplication(app);
      const local = loadDraftFromStorage(nationalId);
      const preferLocal = shouldPreferLocalDraft(local, server.serverUpdatedAt);
      const merged = mergeWithLocalDraft(server, local, preferLocal);

      setNationalIdInput(nationalId);
      setApplicationStatus(app?.status || null);
      setPersonal(merged.personal);
      setContactAddress(merged.contactAddress);
      setSchool(merged.school);
      setGpaxInput(merged.gpaxInput);
      setGrades(merged.grades);
      setAttachmentsList(merged.attachmentsList);
      setPreviewUrls(merged.previewUrls);
      setConsentChecked(options?.consentChecked ?? merged.consentChecked);
      const nextStep = options?.step ?? merged.step;
      setStep(nextStep);

      const initialVisited: Record<number, boolean> = {};
      const isAppSubmitted = app?.status && app.status !== "draft";
      const maxVisited = isAppSubmitted ? 6 : nextStep;
      for (let i = 1; i <= maxVisited; i++) {
        initialVisited[i] = true;
      }
      setVisitedSteps(initialVisited);

      saveDraftToStorage(nationalId, {
        step: nextStep,
        personal: merged.personal,
        contactAddress: merged.contactAddress,
        school: merged.school,
        gpaxInput: merged.gpaxInput,
        grades: merged.grades,
        consentChecked: options?.consentChecked ?? merged.consentChecked,
        savedAt: new Date().toISOString(),
      });
    },
    []
  );

  const buildDraftSnapshot = useCallback((): ApplyDraftSnapshot => {
    return {
      step,
      personal,
      contactAddress,
      school,
      gpaxInput,
      grades,
      consentChecked,
      savedAt: new Date().toISOString(),
    };
  }, [step, personal, contactAddress, school, gpaxInput, grades, consentChecked]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await restoreApplicantSession();
        if (cancelled) return;

        if (!res.success || !res.loggedIn) {
          setSessionRestoring(false);
          return;
        }

        if (res.isLocked) {
          router.replace(`/status?nationalId=${res.nationalId}`);
          return;
        }

        applyHydratedState(
          res.nationalId,
          (res.application as ApplicationPayload | null) ?? null
        );
      } catch {
        if (!cancelled) setErrorMsg("ไม่สามารถกู้คืนเซสชันได้ กรุณาเข้าสู่ระบบใหม่");
      } finally {
        if (!cancelled) setSessionRestoring(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, applyHydratedState]);

  useEffect(() => {
    if (sessionRestoring || step < 1 || !nationalIdInput) return;

    const snapshot = buildDraftSnapshot();
    saveDraftToStorage(nationalIdInput, snapshot);

    const timer = setTimeout(async () => {
      setDraftSaving(true);
      try {
        await saveApplicationDraft({
          step,
          personal,
          contactAddress,
          school,
          gpaxInput,
          grades,
        });
      } catch {
        // localStorage already has backup
      } finally {
        setDraftSaving(false);
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    sessionRestoring,
    step,
    nationalIdInput,
    personal,
    contactAddress,
    school,
    gpaxInput,
    grades,
    consentChecked,
    buildDraftSnapshot,
  ]);

  const [addressDb, setAddressDb] = useState<AddressDbRow[]>([]);
  useEffect(() => {
    if (step === 2 && addressDb.length === 0) {
      fetch("/data/addresses.json")
        .then((res) => res.json())
        .then((data) => setAddressDb(data))
        .catch((err) => console.error("Error loading address database", err));
    }
  }, [step, addressDb]);

  const clientGpas = useMemo<ClientGpas>(() => {
    try {
      const getWeightedGpa = (group: string) => {
        const filtered = grades
          .filter((g) => {
            const code = (g.courseCode || "").trim().toUpperCase();
            if (code.startsWith("ค")) return group === "math";
            if (code.startsWith("ว")) return group === "science";
            if (code.startsWith("อ")) return group === "english";
            return false;
          })
          .map((g) => ({
            grade: g.grade !== "" ? parseFloat(String(g.grade)) : 0,
            credit: g.credit !== "" ? parseFloat(String(g.credit)) : 0,
          }));

        if (filtered.length === 0 || filtered.some((f) => isNaN(f.grade) || f.credit <= 0))
          return 0;

        return calculateWeightedAverage(filtered);
      };

      const mathGpa = getWeightedGpa("math");
      const scienceGpa = getWeightedGpa("science");
      const englishGpa = getWeightedGpa("english");
      const gpax = gpaxInput !== "" ? parseFloat(gpaxInput) : 0;

      const errors: string[] = [];
      if (gpax > 0 && gpax < 3.0) errors.push("เกรดเฉลี่ยสะสมรวม (GPAX) ต่ำกว่า 3.00");
      if (mathGpa > 0 && mathGpa < 3.0) errors.push("เกรดเฉลี่ยวิชาคณิตศาสตร์ต่ำกว่า 3.00");
      if (scienceGpa > 0 && scienceGpa < 3.0)
        errors.push("เกรดเฉลี่ยวิชาวิทยาศาสตร์ต่ำกว่า 3.00");
      if (englishGpa > 0 && englishGpa < 2.75)
        errors.push("เกรดเฉลี่ยวิชาภาษาอังกฤษต่ำกว่า 2.75");

      return {
        mathGpa,
        scienceGpa,
        englishGpa,
        gpax,
        isEligible: errors.length === 0,
        errors,
      };
    } catch {
      return { mathGpa: 0, scienceGpa: 0, englishGpa: 0, gpax: 0, isEligible: false, errors: [] };
    }
  }, [grades, gpaxInput]);

  const isGradesFormFilled = useMemo(() => {
    const allRowsFilled = grades.every(
      (g) =>
        (g.courseCode || "").trim() !== "" &&
        g.credit !== "" &&
        g.credit !== null &&
        g.credit !== undefined &&
        g.grade !== "" &&
        g.grade !== null &&
        g.grade !== undefined
    );
    if (!allRowsFilled) return false;

    const hasCodeErrors = grades.some((g) => !isCoreSubjectCode(g.courseCode));
    if (hasCodeErrors) return false;

    for (let sem = 1; sem <= 5; sem++) {
      const semGrades = grades.filter((g) => g.semester === sem);
      const hasMath = semGrades.some((g) =>
        (g.courseCode || "").trim().toUpperCase().startsWith("ค")
      );
      const hasScience = semGrades.some((g) =>
        (g.courseCode || "").trim().toUpperCase().startsWith("ว")
      );
      const hasEnglish = semGrades.some((g) =>
        (g.courseCode || "").trim().toUpperCase().startsWith("อ")
      );
      if (!hasMath || !hasScience || !hasEnglish) {
        return false;
      }
    }

    return true;
  }, [grades]);

  const hasCourseCodeErrors = useMemo(() => {
    return grades.some((g) => g.courseCode && !isCoreSubjectCode(g.courseCode));
  }, [grades]);

  const isValidNationalId = useMemo(() => {
    return validateNationalId(nationalIdInput);
  }, [nationalIdInput]);

  const schoolSuggestions = useMemo(() => {
    const query = (school.schoolName || "").trim().toLowerCase();
    if (!query) {
      return SCHOOL_LIST.slice(0, 10);
    }
    const matches = SCHOOL_LIST.filter((sch) => sch.name.toLowerCase().includes(query));
    matches.sort((a, b) => {
      const aLower = a.name.toLowerCase();
      const bLower = b.name.toLowerCase();
      const aIndex = aLower.indexOf(query);
      const bIndex = bLower.indexOf(query);

      if (aIndex === 0 && bIndex !== 0) return -1;
      if (bIndex === 0 && aIndex !== 0) return 1;

      if (a.name.length !== b.name.length) {
        return a.name.length - b.name.length;
      }
      return aIndex - bIndex;
    });
    return matches.slice(0, 10);
  }, [school.schoolName]);

  const uniqueProvinces = useMemo(() => {
    return Array.from(new Set(SCHOOL_LIST.map((s) => s.province))).sort((a, b) =>
      a.localeCompare(b, "th")
    );
  }, []);

  const subdistrictSuggestions = useMemo(() => {
    const query = (contactAddress.addressSubdistrict || "").trim();
    if (!query || addressDb.length === 0) return [];
    const matches = addressDb.filter((row) => row[0].includes(query));
    return matches.slice(0, 10);
  }, [contactAddress.addressSubdistrict, addressDb]);

  const districtSuggestions = useMemo(() => {
    const query = (contactAddress.addressDistrict || "").trim();
    if (!query || addressDb.length === 0) return [];
    const matches = addressDb.filter((row) => row[1].includes(query));
    const seen = new Set<string>();
    const uniqueMatches: AddressDbRow[] = [];
    for (const row of matches) {
      const key = `${row[1]}-${row[2]}-${row[3]}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueMatches.push(row);
      }
      if (uniqueMatches.length >= 10) break;
    }
    return uniqueMatches;
  }, [contactAddress.addressDistrict, addressDb]);

  const zipcodeSuggestions = useMemo(() => {
    const query = (contactAddress.addressZipcode || "").trim();
    if (!query || addressDb.length === 0) return [];
    const matches = addressDb.filter((row) => row[3].startsWith(query));
    const seen = new Set<string>();
    const uniqueMatches: AddressDbRow[] = [];
    for (const row of matches) {
      const key = `${row[0]}-${row[1]}-${row[2]}-${row[3]}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueMatches.push(row);
      }
      if (uniqueMatches.length >= 10) break;
    }
    return uniqueMatches;
  }, [contactAddress.addressZipcode, addressDb]);

  const uniqueContactProvinces = useMemo(() => {
    if (addressDb.length === 0) return [];
    return Array.from(new Set(addressDb.map((row) => row[2]))).sort((a, b) =>
      a.localeCompare(b, "th")
    );
  }, [addressDb]);

  const fieldErrors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!personal.title) e.title = "กรุณาเลือกคำนำหน้านาม";
    if (!personal.firstName) e.firstName = "กรุณากรอกชื่อจริง";
    if (!personal.lastName) e.lastName = "กรุณากรอกนามสกุล";
    if (!personal.announcementOrder) e.announcementOrder = "กรุณากรอกลำดับประกาศ";
    else if (parseInt(personal.announcementOrder, 10) <= 0)
      e.announcementOrder = "ลำดับประกาศต้องมากกว่า 0";
    if (!contactAddress.phone) e.phone = "กรุณากรอกเบอร์โทรศัพท์ผู้สมัคร";
    else if (contactAddress.phone.length < 9) e.phone = "เบอร์โทรศัพท์ผู้สมัครไม่ถูกต้อง";
    else if (contactAddress.phone.length > 10)
      e.phone = "เบอร์โทรศัพท์ผู้สมัครยาวเกินไป (ไม่เกิน 10 หลัก)";
    if (!contactAddress.guardianPhone) e.guardianPhone = "กรุณากรอกเบอร์โทรศัพท์ผู้ปกครอง";
    else if (contactAddress.guardianPhone.length < 9)
      e.guardianPhone = "เบอร์โทรศัพท์ผู้ปกครองไม่ถูกต้อง";
    else if (contactAddress.guardianPhone.length > 10)
      e.guardianPhone = "เบอร์โทรศัพท์ผู้ปกครองยาวเกินไป (ไม่เกิน 10 หลัก)";
    if (contactAddress.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactAddress.email))
      e.email = "อีเมลไม่ถูกต้อง";
    if (!contactAddress.addressNo) e.addressNo = "กรุณากรอกบ้านเลขที่";
    if (!contactAddress.addressSubdistrict) e.addressSubdistrict = "กรุณากรอกตำบล/แขวง";
    if (!contactAddress.addressDistrict) e.addressDistrict = "กรุณากรอกอำเภอ/เขต";
    if (!contactAddress.addressProvince) e.addressProvince = "กรุณากรอกจังหวัด";
    if (!contactAddress.addressZipcode) e.addressZipcode = "กรุณากรอกรหัสไปรษณีย์";
    else if (contactAddress.addressZipcode.length !== 5)
      e.addressZipcode = "รหัสไปรษณีย์ต้องมี 5 หลัก";
    if (!school.schoolName) e.schoolName = "กรุณากรอกชื่อโรงเรียน";
    if (!school.schoolProvince) e.schoolProvince = "กรุณากรอกจังหวัดของโรงเรียน";
    if (!gpaxInput) e.gpax = "กรุณากรอก GPAX";
    else if (isNaN(parseFloat(gpaxInput))) e.gpax = "GPAX ไม่ถูกต้อง";
    else if (parseFloat(gpaxInput) < 3.0)
      e.gpax = "เกรดเฉลี่ยสะสมรวม (GPAX) ต้องไม่ต่ำกว่า 3.00";
    else if (parseFloat(gpaxInput) > 4.0) e.gpax = "GPAX สูงสุดคือ 4.00";
    return e;
  }, [personal, contactAddress, school, gpaxInput]);

  const FieldError = useCallback(
    ({ name }: { name: string }) => {
      if (!touched[name] || !fieldErrors[name]) return null;
      return <p className={formStyles.fieldError}>{fieldErrors[name]}</p>;
    },
    [touched, fieldErrors]
  );

  const fieldBorder = useCallback(
    (name: string) =>
      touched[name] && fieldErrors[name] ? formStyles.fieldInputError : "",
    [touched, fieldErrors]
  );

  const stepValidities = useMemo(() => {
    return {
      1: !!(
        personal.title &&
        personal.firstName &&
        personal.lastName &&
        personal.announcementOrder &&
        parseInt(personal.announcementOrder, 10) > 0
      ),
      2: !!(
        contactAddress.phone &&
        contactAddress.phone.length >= 9 &&
        contactAddress.phone.length <= 10 &&
        contactAddress.guardianPhone &&
        contactAddress.guardianPhone.length >= 9 &&
        contactAddress.guardianPhone.length <= 10 &&
        contactAddress.addressNo &&
        contactAddress.addressSubdistrict &&
        contactAddress.addressDistrict &&
        contactAddress.addressProvince &&
        contactAddress.addressZipcode &&
        contactAddress.addressZipcode.length === 5 &&
        (!contactAddress.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactAddress.email))
      ),
      3: !!(
        school.schoolName &&
        school.schoolProvince &&
        gpaxInput &&
        !isNaN(parseFloat(gpaxInput)) &&
        parseFloat(gpaxInput) >= 3.0 &&
        parseFloat(gpaxInput) <= 4.0
      ),
      4: !!(isGradesFormFilled && !hasCourseCodeErrors && clientGpas.isEligible),
      5: !!(
        attachmentsList.photo &&
        attachmentsList.transcriptFront &&
        attachmentsList.transcriptBack &&
        attachmentsList.idCard
      ),
      6: true,
    };
  }, [
    personal,
    contactAddress,
    school,
    gpaxInput,
    isGradesFormFilled,
    hasCourseCodeErrors,
    clientGpas,
    attachmentsList,
  ]);

  const progressPercent = useMemo(() => {
    let completedCount = 0;
    for (let i = 1; i <= 6; i++) {
      if (visitedSteps[i] && stepValidities[i as keyof typeof stepValidities]) {
        completedCount++;
      }
    }
    return Math.round((completedCount / 6) * 100);
  }, [visitedSteps, stepValidities]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidNationalId) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await loginOrCreateApplication(nationalIdInput);
      if (!res.success) {
        setErrorMsg(res.error || "เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์");
        setLoading(false);
        return;
      }

      if (res.isLocked) {
        router.push(`/status?nationalId=${nationalIdInput}`);
        return;
      }

      applyHydratedState(
        nationalIdInput,
        (res.application as ApplicationPayload | null) ?? null,
        { step: 1, consentChecked: false }
      );
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: UploadSlotKey
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("ขนาดไฟล์ต้องไม่เกิน 5MB");
      return;
    }

    const docMap = {
      photo: "photo",
      transcriptFront: "transcript",
      transcriptBack: "transcript",
      idCard: "id_card",
    };

    const formData = new FormData();
    formData.append("file", file);
    formData.append("documentType", docMap[type]);

    const oldAttach = attachmentsList[type];
    if (oldAttach) {
      formData.append("replaceId", oldAttach.id.toString());
    }

    setLoading(true);
    try {
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await uploadRes.json();
      if (!uploadRes.ok) {
        alert(data.error || "เกิดข้อผิดพลาดในการอัปโหลดไฟล์");
        return;
      }

      setAttachmentsList((prev) => ({
        ...prev,
        [type]: data.attachment,
      }));

      const previewUrl = URL.createObjectURL(file);
      setPreviewUrls((prev) => {
        if (prev[type] && prev[type].startsWith("blob:")) {
          URL.revokeObjectURL(prev[type]);
        }
        return { ...prev, [type]: previewUrl };
      });
    } catch {
      alert("ไม่สามารถติดต่อเซิร์ฟเวอร์อัปโหลดไฟล์ได้");
    } finally {
      setLoading(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (!consentChecked) {
      alert("กรุณากดยอมรับและรับรองข้อมูลข้อตกลงก่อนส่งใบสมัคร");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const payload = {
      nationalId: nationalIdInput,
      title: personal.title,
      firstName: personal.firstName,
      lastName: personal.lastName,
      announcementOrder: parseInt(personal.announcementOrder, 10),
      email: contactAddress.email,
      phone: contactAddress.phone,
      guardianPhone: contactAddress.guardianPhone,
      addressNo: contactAddress.addressNo,
      addressMoo: contactAddress.addressMoo,
      addressSoi: contactAddress.addressSoi,
      addressRoad: contactAddress.addressRoad,
      addressSubdistrict: contactAddress.addressSubdistrict,
      addressDistrict: contactAddress.addressDistrict,
      addressProvince: contactAddress.addressProvince,
      addressZipcode: contactAddress.addressZipcode,
      schoolName: school.schoolName,
      schoolProvince: school.schoolProvince,
      gpax: parseFloat(gpaxInput),
      grades: grades.map((g) => {
        const courseCode = (g.courseCode || "").trim().toUpperCase();
        const firstChar = courseCode.charAt(0);

        let subjectGroup = "math";
        let courseName = `วิชาคณิตศาสตร์พื้นฐาน (${courseCode})`;
        if (firstChar === "ค") {
          subjectGroup = "math";
          courseName = `วิชาคณิตศาสตร์พื้นฐาน (${courseCode})`;
        } else if (firstChar === "ว") {
          subjectGroup = "science";
          courseName = `วิชาวิทยาศาสตร์พื้นฐาน (${courseCode})`;
        } else if (firstChar === "อ") {
          subjectGroup = "english";
          courseName = `วิชาภาษาอังกฤษพื้นฐาน (${courseCode})`;
        }

        return {
          subjectGroup,
          semester: typeof g.semester === "string" ? parseInt(g.semester, 10) : g.semester,
          courseCode,
          courseName,
          credit: g.credit !== "" ? parseFloat(String(g.credit)) : 0,
          grade: g.grade !== "" ? parseFloat(String(g.grade)) : 0,
        };
      }),
    };

    try {
      const res = await submitOrUpdateApplication(payload);
      if (!res.success) {
        setErrorMsg(res.error || "เกิดข้อผิดพลาดในการบันทึกใบสมัคร");
        setSubmitting(false);
        return;
      }

      clearDraftFromStorage(nationalIdInput);
      await logoutApplicant();
      router.push(`/status?nationalId=${nationalIdInput}`);
    } catch {
      setErrorMsg("ไม่สามารถส่งข้อมูลได้เนื่องจากเครือข่ายขัดข้อง กรุณาลองใหม่อีกครั้ง");
      setSubmitting(false);
    }
  };

  const goToStep = useCallback(
    (targetStep: number) => {
      if (targetStep < 1 || targetStep > 6) return;

      // Mark current step fields as touched when navigating away
      setTouched((prev) => {
        const nextTouched = { ...prev };
        if (step === 1) {
          nextTouched.title = true;
          nextTouched.firstName = true;
          nextTouched.lastName = true;
          nextTouched.announcementOrder = true;
        } else if (step === 2) {
          nextTouched.phone = true;
          nextTouched.guardianPhone = true;
          nextTouched.email = true;
          nextTouched.addressNo = true;
          nextTouched.addressSubdistrict = true;
          nextTouched.addressDistrict = true;
          nextTouched.addressProvince = true;
          nextTouched.addressZipcode = true;
        } else if (step === 3) {
          nextTouched.schoolName = true;
          nextTouched.schoolProvince = true;
          nextTouched.gpax = true;
        }
        return nextTouched;
      });

      setStep(targetStep);
    },
    [step]
  );

  const nextStep = useCallback(() => {
    goToStep(step + 1);
  }, [goToStep, step]);

  const prevStep = useCallback(() => {
    goToStep(step - 1);
  }, [goToStep, step]);

  const handleLogout = async () => {
    const id = nationalIdInput;
    clearDraftFromStorage(id);
    await logoutApplicant();
    setStep(0);
    setNationalIdInput("");
    setApplicationStatus(null);
    setPersonal({ title: "", firstName: "", lastName: "", announcementOrder: "" });
    setContactAddress({
      email: "",
      phone: "",
      guardianPhone: "",
      addressNo: "",
      addressMoo: "",
      addressSoi: "",
      addressRoad: "",
      addressSubdistrict: "",
      addressDistrict: "",
      addressProvince: "",
      addressZipcode: "",
    });
    setSchool({ schoolName: "", schoolProvince: "" });
    setGpaxInput("");
    setGrades(DEFAULT_COURSES);
    setAttachmentsList({ photo: null, transcriptFront: null, transcriptBack: null, idCard: null });
    Object.values(previewUrls).forEach((url) => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    });
    setPreviewUrls({});
    setPreviewModal(null);
    setConsentChecked(false);
    setVisitedSteps({ 1: true });
    setTouched({});
  };

  const value: ApplyFormContextValue = {
    sessionRestoring,
    draftSaving,
    step,
    setStep,
    nationalIdInput,
    setNationalIdInput,
    loading,
    submitting,
    errorMsg,
    setErrorMsg,
    touched,
    markTouched,
    personal,
    setPersonal,
    contactAddress,
    setContactAddress,
    school,
    setSchool,
    gpaxInput,
    setGpaxInput,
    grades,
    setGrades,
    addGradeRow,
    removeGradeRow,
    getSemesterCompleteness,
    attachmentsList,
    setAttachmentsList,
    previewUrls,
    setPreviewUrls,
    previewModal,
    setPreviewModal,
    consentChecked,
    setConsentChecked,
    addressDb,
    clientGpas,
    isGradesFormFilled,
    hasCourseCodeErrors,
    isValidNationalId,
    schoolSuggestions,
    uniqueProvinces,
    subdistrictSuggestions,
    districtSuggestions,
    zipcodeSuggestions,
    uniqueContactProvinces,
    fieldErrors,
    FieldError,
    fieldBorder,
    handleLogin,
    handleFileUpload,
    handleFinalSubmit,
    nextStep,
    prevStep,
    handleLogout,
    visitedSteps,
    stepValidities,
    goToStep,
    applicationStatus,
    isSubmitted,
    progressPercent,
  };

  return <ApplyFormContext.Provider value={value}>{children}</ApplyFormContext.Provider>;
}

export function useApplyForm() {
  const ctx = useContext(ApplyFormContext);
  if (!ctx) {
    throw new Error("useApplyForm must be used within ApplyFormProvider");
  }
  return ctx;
}
