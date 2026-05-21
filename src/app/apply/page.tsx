"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  User,
  MapPin,
  BookOpen,
  UploadCloud,
  FileCheck,
  Check,
  AlertTriangle,
  Trash2,
  ArrowRight,
  ArrowLeft,
  LogOut,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  loginOrCreateApplication,
  submitOrUpdateApplication,
  logoutApplicant,
} from "@/features/applicant/actions";
import { calculateWeightedAverage, roundHalfUpToTwoDecimals } from "@/features/ranking/grades";
import { isCoreSubjectCode } from "@/features/applicant/course-code";
import { SCHOOL_LIST } from "@/features/applicant/schools";

// Checksum validator for client side
function isClientValidNationalId(id: string): boolean {
  if (!/^\d{13}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(id.charAt(i), 10) * (13 - i);
  }
  const checksum = (11 - (sum % 11)) % 10;
  return checksum === parseInt(id.charAt(12), 10);
}

// Default standard Thai core subjects structure
const DEFAULT_COURSES = [
  // Math
  { subjectGroup: "math", semester: 1, courseCode: "ค21101", courseName: "คณิตศาสตร์พื้นฐาน 1", credit: 1.5, grade: "" },
  { subjectGroup: "math", semester: 2, courseCode: "ค21102", courseName: "คณิตศาสตร์พื้นฐาน 2", credit: 1.5, grade: "" },
  { subjectGroup: "math", semester: 3, courseCode: "ค22101", courseName: "คณิตศาสตร์พื้นฐาน 3", credit: 1.5, grade: "" },
  { subjectGroup: "math", semester: 4, courseCode: "ค22102", courseName: "คณิตศาสตร์พื้นฐาน 4", credit: 1.5, grade: "" },
  { subjectGroup: "math", semester: 5, courseCode: "ค23101", courseName: "คณิตศาสตร์พื้นฐาน 5", credit: 1.5, grade: "" },
  // Science
  { subjectGroup: "science", semester: 1, courseCode: "ว21101", courseName: "วิทยาศาสตร์พื้นฐาน 1", credit: 1.5, grade: "" },
  { subjectGroup: "science", semester: 2, courseCode: "ว21102", courseName: "วิทยาศาสตร์พื้นฐาน 2", credit: 1.5, grade: "" },
  { subjectGroup: "science", semester: 3, courseCode: "ว22101", courseName: "วิทยาศาสตร์พื้นฐาน 3", credit: 1.5, grade: "" },
  { subjectGroup: "science", semester: 4, courseCode: "ว22102", courseName: "วิทยาศาสตร์พื้นฐาน 4", credit: 1.5, grade: "" },
  { subjectGroup: "science", semester: 5, courseCode: "ว23101", courseName: "วิทยาศาสตร์พื้นฐาน 5", credit: 1.5, grade: "" },
  // English
  { subjectGroup: "english", semester: 1, courseCode: "อ21101", courseName: "ภาษาอังกฤษพื้นฐาน 1", credit: 1.5, grade: "" },
  { subjectGroup: "english", semester: 2, courseCode: "อ21102", courseName: "ภาษาอังกฤษพื้นฐาน 2", credit: 1.5, grade: "" },
  { subjectGroup: "english", semester: 3, courseCode: "อ22101", courseName: "ภาษาอังกฤษพื้นฐาน 3", credit: 1.5, grade: "" },
  { subjectGroup: "english", semester: 4, courseCode: "อ22102", courseName: "ภาษาอังกฤษพื้นฐาน 4", credit: 1.5, grade: "" },
  { subjectGroup: "english", semester: 5, courseCode: "อ23101", courseName: "ภาษาอังกฤษพื้นฐาน 5", credit: 1.5, grade: "" },
];

export default function ApplyPage() {
  const router = useRouter();

  // 1. App States
  const [step, setStep] = useState<number>(0); // 0: Login, 1: Personal, 2: Address, 3: Education, 4: Grades, 5: Uploads, 6: Review
  const [nationalIdInput, setNationalIdInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Track which fields user has interacted with for inline validation
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const markTouched = (field: string) => setTouched((prev) => ({ ...prev, [field]: true }));

  // 2. Form Data States
  const [personal, setPersonal] = useState({
    title: "",
    firstName: "",
    lastName: "",
    announcementOrder: "",
  });

  const [contactAddress, setContactAddress] = useState({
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

  const [school, setSchool] = useState({
    schoolName: "",
    schoolProvince: "",
  });

  const [gpaxInput, setGpaxInput] = useState<string>("");
  const [grades, setGrades] = useState<any[]>(DEFAULT_COURSES);

  // Uploaded files metadata
  const [attachmentsList, setAttachmentsList] = useState<{
    photo: any | null;
    transcriptFront: any | null;
    transcriptBack: any | null;
    idCard: any | null;
  }>({
    photo: null,
    transcriptFront: null,
    transcriptBack: null,
    idCard: null,
  });

  const [consentChecked, setConsentChecked] = useState<boolean>(false);

  // Thai Address Autocomplete Database (Lazy loaded when Step 2 is active)
  const [addressDb, setAddressDb] = useState<[string, string, string, string][]>([]);
  useEffect(() => {
    if (step === 2 && addressDb.length === 0) {
      fetch("/data/addresses.json")
        .then((res) => res.json())
        .then((data) => setAddressDb(data))
        .catch((err) => console.error("Error loading address database", err));
    }
  }, [step, addressDb]);

  // 3. GPA Calculations on Client Side
  const clientGpas = useMemo(() => {
    try {
      const getWeightedGpa = (group: string) => {
        const filtered = grades
          .filter((g) => g.subjectGroup === group)
          .map((g) => ({
            grade: g.grade !== "" ? parseFloat(g.grade) : 0,
            credit: g.credit !== "" ? parseFloat(g.credit) : 0,
          }));
        
        // Ensure all are filled to calculate weighted average
        if (filtered.some((f) => isNaN(f.grade) || f.credit <= 0)) return 0;
        
        return calculateWeightedAverage(filtered);
      };

      const mathGpa = getWeightedGpa("math");
      const scienceGpa = getWeightedGpa("science");
      const englishGpa = getWeightedGpa("english");
      const gpax = gpaxInput !== "" ? parseFloat(gpaxInput) : 0;

      const errors: string[] = [];
      if (gpax > 0 && gpax < 3.00) errors.push("เกรดเฉลี่ยสะสมรวม (GPAX) ต่ำกว่า 3.00");
      if (mathGpa > 0 && mathGpa < 3.00) errors.push("เกรดเฉลี่ยวิชาคณิตศาสตร์ต่ำกว่า 3.00");
      if (scienceGpa > 0 && scienceGpa < 3.00) errors.push("เกรดเฉลี่ยวิชาวิทยาศาสตร์ต่ำกว่า 3.00");
      if (englishGpa > 0 && englishGpa < 2.75) errors.push("เกรดเฉลี่ยวิชาภาษาอังกฤษต่ำกว่า 2.75");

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

  // Check if all 15 grades are filled out
  const isGradesFormFilled = useMemo(() => {
    return grades.every((g) => g.grade !== "" && g.credit !== "" && !isNaN(parseFloat(g.grade)) && parseFloat(g.grade) >= 0 && parseFloat(g.grade) <= 4);
  }, [grades]);

  // Check if course codes are valid core codes
  const hasCourseCodeErrors = useMemo(() => {
    return grades.some((g) => g.courseCode && !isCoreSubjectCode(g.courseCode));
  }, [grades]);

  // Live National ID Validation
  const isValidNationalId = useMemo(() => {
    return isClientValidNationalId(nationalIdInput);
  }, [nationalIdInput]);

  // Real-time school suggestions limited to 10 closest matches
  const schoolSuggestions = useMemo(() => {
    const query = (school.schoolName || "").trim().toLowerCase();
    if (!query) {
      return SCHOOL_LIST.slice(0, 10);
    }
    const matches = SCHOOL_LIST.filter((sch) =>
      sch.name.toLowerCase().includes(query)
    );
    matches.sort((a, b) => {
      const aLower = a.name.toLowerCase();
      const bLower = b.name.toLowerCase();
      const aIndex = aLower.indexOf(query);
      const bIndex = bLower.indexOf(query);
      
      // Prioritize starting with query
      if (aIndex === 0 && bIndex !== 0) return -1;
      if (bIndex === 0 && aIndex !== 0) return 1;
      
      // Prioritize shorter names
      if (a.name.length !== b.name.length) {
        return a.name.length - b.name.length;
      }
      return aIndex - bIndex;
    });
    return matches.slice(0, 10);
  }, [school.schoolName]);

  // Unique provinces derived from SCHOOL_LIST for province autocomplete
  const uniqueProvinces = useMemo(() => {
    return Array.from(new Set(SCHOOL_LIST.map((s) => s.province))).sort((a, b) =>
      a.localeCompare(b, "th")
    );
  }, []);

  // Filtered subdistrict suggestions
  const subdistrictSuggestions = useMemo(() => {
    const query = (contactAddress.addressSubdistrict || "").trim();
    if (!query || addressDb.length === 0) return [];
    const matches = addressDb.filter((row) => row[0].includes(query));
    return matches.slice(0, 10);
  }, [contactAddress.addressSubdistrict, addressDb]);

  // Filtered district suggestions
  const districtSuggestions = useMemo(() => {
    const query = (contactAddress.addressDistrict || "").trim();
    if (!query || addressDb.length === 0) return [];
    const matches = addressDb.filter((row) => row[1].includes(query));
    const seen = new Set<string>();
    const uniqueMatches: typeof addressDb = [];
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

  // Filtered zipcode suggestions
  const zipcodeSuggestions = useMemo(() => {
    const query = (contactAddress.addressZipcode || "").trim();
    if (!query || addressDb.length === 0) return [];
    const matches = addressDb.filter((row) => row[3].startsWith(query));
    const seen = new Set<string>();
    const uniqueMatches: typeof addressDb = [];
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

  // Unique provinces list for province autocomplete
  const uniqueContactProvinces = useMemo(() => {
    if (addressDb.length === 0) return [];
    return Array.from(new Set(addressDb.map((row) => row[2]))).sort((a, b) =>
      a.localeCompare(b, "th")
    );
  }, [addressDb]);

  // Per-field inline validation errors
  const fieldErrors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!personal.title) e.title = "กรุณาเลือกคำนำหน้านาม";
    if (!personal.firstName) e.firstName = "กรุณากรอกชื่อจริง";
    if (!personal.lastName) e.lastName = "กรุณากรอกนามสกุล";
    if (!personal.announcementOrder) e.announcementOrder = "กรุณากรอกลำดับประกาศ";
    else if (parseInt(personal.announcementOrder, 10) <= 0) e.announcementOrder = "ลำดับประกาศต้องมากกว่า 0";
    if (!contactAddress.phone) e.phone = "กรุณากรอกเบอร์โทรศัพท์ผู้สมัคร";
    else if (contactAddress.phone.length < 9) e.phone = "เบอร์โทรศัพท์ผู้สมัครไม่ถูกต้อง";
    else if (contactAddress.phone.length > 10) e.phone = "เบอร์โทรศัพท์ผู้สมัครยาวเกินไป (ไม่เกิน 10 หลัก)";
    if (!contactAddress.guardianPhone) e.guardianPhone = "กรุณากรอกเบอร์โทรศัพท์ผู้ปกครอง";
    else if (contactAddress.guardianPhone.length < 9) e.guardianPhone = "เบอร์โทรศัพท์ผู้ปกครองไม่ถูกต้อง";
    else if (contactAddress.guardianPhone.length > 10) e.guardianPhone = "เบอร์โทรศัพท์ผู้ปกครองยาวเกินไป (ไม่เกิน 10 หลัก)";
    if (contactAddress.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactAddress.email)) e.email = "อีเมลไม่ถูกต้อง";
    if (!contactAddress.addressNo) e.addressNo = "กรุณากรอกบ้านเลขที่";
    if (!contactAddress.addressSubdistrict) e.addressSubdistrict = "กรุณากรอกตำบล/แขวง";
    if (!contactAddress.addressDistrict) e.addressDistrict = "กรุณากรอกอำเภอ/เขต";
    if (!contactAddress.addressProvince) e.addressProvince = "กรุณากรอกจังหวัด";
    if (!contactAddress.addressZipcode) e.addressZipcode = "กรุณากรอกรหัสไปรษณีย์";
    else if (contactAddress.addressZipcode.length !== 5) e.addressZipcode = "รหัสไปรษณีย์ต้องมี 5 หลัก";
    if (!school.schoolName) e.schoolName = "กรุณากรอกชื่อโรงเรียน";
    if (!school.schoolProvince) e.schoolProvince = "กรุณากรอกจังหวัดของโรงเรียน";
    if (!gpaxInput) e.gpax = "กรุณากรอก GPAX";
    else if (isNaN(parseFloat(gpaxInput))) e.gpax = "GPAX ไม่ถูกต้อง";
    else if (parseFloat(gpaxInput) < 3.00) e.gpax = "เกรดเฉลี่ยสะสมรวม (GPAX) ต้องไม่ต่ำกว่า 3.00";
    else if (parseFloat(gpaxInput) > 4.00) e.gpax = "GPAX สูงสุดคือ 4.00";
    return e;
  }, [personal, contactAddress, school, gpaxInput]);

  // Inline error message renderer
  const FieldError = ({ name }: { name: string }) => {
    if (!touched[name] || !fieldErrors[name]) return null;
    return (
      <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 animate-in fade-in duration-200">
        {fieldErrors[name]}
      </p>
    );
  };

  // Helper for conditional border styling
  const fieldBorder = (name: string) =>
    touched[name] && fieldErrors[name]
      ? "border-rose-300 dark:border-rose-800"
      : "border-slate-200 dark:border-zinc-700";

  // 4. Onboarding / Search Action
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
        // Redirection if application locked
        router.push(`/status?nationalId=${nationalIdInput}`);
        return;
      }

      if (res.application) {
        // Load existing candidate data
        const app = res.application;
        setPersonal({
          title: app.title || "",
          firstName: app.firstName || "",
          lastName: app.lastName || "",
          announcementOrder: app.announcementOrder ? app.announcementOrder.toString() : "",
        });

        setContactAddress({
          email: app.email || "",
          phone: app.phone || "",
          guardianPhone: app.guardianPhone || "",
          addressNo: app.addressNo || "",
          addressMoo: app.addressMoo || "",
          addressSoi: app.addressSoi || "",
          addressRoad: app.addressRoad || "",
          addressSubdistrict: app.addressSubdistrict || "",
          addressDistrict: app.addressDistrict || "",
          addressProvince: app.addressProvince || "",
          addressZipcode: app.addressZipcode || "",
        });

        setSchool({
          schoolName: app.schoolName || "",
          schoolProvince: app.schoolProvince || "",
        });

        setGpaxInput(app.gpax ? parseFloat(app.gpax.toString()).toFixed(2) : "");

        if (app.grades && app.grades.length === 15) {
          setGrades(app.grades);
        }

        // Map attachments list
        const photo = app.attachments.find((a: any) => a.documentType === "photo");
        const transcriptFront = app.attachments.filter((a: any) => a.documentType === "transcript")[0];
        const transcriptBack = app.attachments.filter((a: any) => a.documentType === "transcript")[1];
        const idCard = app.attachments.find((a: any) => a.documentType === "id_card");

        setAttachmentsList({
          photo: photo || null,
          transcriptFront: transcriptFront || null,
          transcriptBack: transcriptBack || null,
          idCard: idCard || null,
        });
      }

      setStep(1);
    } catch (err) {
      setErrorMsg("ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  // 5. Secure File Upload Logic
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: "photo" | "transcriptFront" | "transcriptBack" | "idCard") => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size client-side (5MB max)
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

    // Pass old replace ID if replacing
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
    } catch {
      alert("ไม่สามารถติดต่อเซิร์ฟเวอร์อัปโหลดไฟล์ได้");
    } finally {
      setLoading(false);
    }
  };

  // 6. Submit or Update Action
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
      grades: grades.map((g) => ({
        subjectGroup: g.subjectGroup,
        semester: g.semester,
        courseCode: g.courseCode,
        courseName: g.courseName,
        credit: parseFloat(g.credit),
        grade: parseFloat(g.grade),
      })),
    };

    try {
      const res = await submitOrUpdateApplication(payload);
      if (!res.success) {
        setErrorMsg(res.error || "เกิดข้อผิดพลาดในการบันทึกใบสมัคร");
        setSubmitting(false);
        return;
      }

      // Redirection on success
      await logoutApplicant();
      router.push(`/status?nationalId=${nationalIdInput}`);
    } catch (err) {
      setErrorMsg("ไม่สามารถส่งข้อมูลได้เนื่องจากเครือข่ายขัดข้อง กรุณาลองใหม่อีกครั้ง");
      setSubmitting(false);
    }
  };

  // 7. Navigation Helpers
  const nextStep = () => setStep((prev) => prev + 1);
  const prevStep = () => setStep((prev) => prev - 1);

  const handleLogout = async () => {
    await logoutApplicant();
    setStep(0);
    setNationalIdInput("");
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
    setConsentChecked(false);
  };

  // Render Step 0: Onboarding login
  if (step === 0) {
    return (
      <div className="min-h-screen bg-linear-to-b from-slate-50 to-slate-100 dark:from-zinc-950 dark:to-zinc-900 font-sans flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/60 dark:border-zinc-800/80 shadow-2xl p-8 transition-all relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-bl-full" />
          
          <div className="flex flex-col items-center mb-8 text-center space-y-3">
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 rounded-2xl ring-4 ring-blue-100/50 dark:ring-blue-950/20">
              <GraduationCap className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">
              สมัครออนไลน์โครงการ พสวท.
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-xs">
              ระบุเลขบัตรประชาชนของคุณเพื่อลงทะเบียนสมัครใหม่ หรือเพื่อล็อกอินกลับเข้ามาแก้ไขประวัติเดิมของคุณ
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-2">
                เลขประจำตัวประชาชน (13 หลัก)
              </label>
              <div className="relative">
                <input
                  type="text"
                  maxLength={13}
                  placeholder="กรอกเลขประจำตัวประชาชน"
                  value={nationalIdInput}
                  onChange={(e) => setNationalIdInput(e.target.value.replace(/[^0-9]/g, ""))}
                  className="w-full py-3.5 px-4 text-slate-900 dark:text-white bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white dark:focus:bg-zinc-900 font-mono text-center tracking-widest text-lg"
                  required
                />
                {nationalIdInput.length === 13 && (
                  <div className="absolute right-3.5 top-3.5">
                    {isValidNationalId ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600" title="Checksum ไม่ถูกต้อง">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                )}
              </div>
              {nationalIdInput.length === 13 && !isValidNationalId && (
                <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400 animate-in fade-in duration-200">
                  กรุณากรอกเลขประจำตัวประชาชนให้ถูกต้อง
                </p>
              )}
            </div>

            {errorMsg && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-950/50 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !isValidNationalId}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 dark:disabled:text-zinc-500 hover:shadow-md text-white font-bold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <span>เข้าสู่หน้าใบสมัคร</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center">
            <Link
              href="/"
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 transition-colors"
            >
              กลับไปยังหน้าหลักระบบ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Render Step 1 to 6 Form
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 dark:text-zinc-100 font-sans pb-24">
      {/* Header bar */}
      <header className="bg-white dark:bg-zinc-900 border-b border-slate-200/50 dark:border-zinc-800/80 sticky top-0 z-50 py-4 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 flex justify-between items-center w-full">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 dark:bg-indigo-950 text-blue-600 dark:text-indigo-400 rounded-lg">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base leading-none">
                ระบบรับสมัคร พสวท. (สู่ความเป็นเลิศ)
              </h2>
              <span className="text-[10px] sm:text-xs text-slate-400 dark:text-zinc-500 font-mono">
                ผู้สมัครเลขบัตรประชาชน: {nationalIdInput}
              </span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 py-2 px-3.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </header>

      {/* Stepper Wizard Bar */}
      <div className="max-w-5xl mx-auto px-4 mt-8">
        <div className="relative">
          <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-slate-200 dark:bg-zinc-800 -translate-y-1/2 -z-10" />
          <div
            className="absolute top-1/2 left-0 h-[2px] bg-blue-600 -translate-y-1/2 -z-10 transition-all duration-300"
            style={{ width: `${((step - 1) / 5) * 100}%` }}
          />

          <div className="flex justify-between w-full">
            {[
              { id: 1, label: "ข้อมูลทั่วไป", icon: User },
              { id: 2, label: "ที่อยู่ติดต่อ", icon: MapPin },
              { id: 3, label: "ประวัติการศึกษา", icon: GraduationCap },
              { id: 4, label: "เกรดเฉลี่ย", icon: BookOpen },
              { id: 5, label: "แนบหลักฐาน", icon: UploadCloud },
              { id: 6, label: "กดยืนยัน", icon: FileCheck },
            ].map((s) => {
              const Icon = s.icon;
              const isActive = step >= s.id;
              const isCurrent = step === s.id;
              return (
                <div key={s.id} className="flex flex-col items-center group">
                  <div
                    className={`h-10 w-10 sm:h-12 sm:w-12 rounded-2xl flex items-center justify-center border transition-all duration-300 ring-4 ${
                      isCurrent
                        ? "bg-blue-600 border-blue-600 text-white ring-blue-100 dark:ring-blue-950/30 scale-105"
                        : isActive
                        ? "bg-emerald-100 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 ring-transparent"
                        : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 ring-transparent"
                    }`}
                  >
                    {isActive && step > s.id ? (
                      <Check className="h-5 w-5 sm:h-6 sm:w-6" />
                    ) : (
                      <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                    )}
                  </div>
                  <span
                    className={`mt-2.5 text-[10px] sm:text-xs font-bold transition-colors ${
                      isActive ? "text-slate-800 dark:text-white" : "text-slate-400 dark:text-zinc-500"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Wizard Form Panels */}
      <main className="max-w-4xl mx-auto px-4 mt-10">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/50 dark:border-zinc-800/80 shadow-xs p-6 sm:p-10 transition-all duration-300">
          {errorMsg && (
            <div className="mb-6 p-4 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-950/50 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: Personal Details */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                ข้อมูลส่วนบุคคลของผู้สมัคร
              </h2>
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    คำนำหน้านาม
                  </label>
                  <select
                    value={personal.title}
                    onChange={(e) => setPersonal((prev) => ({ ...prev, title: e.target.value }))}
                    onBlur={() => markTouched('title')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('title')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  >
                    <option value="">เลือกคำนำหน้า</option>
                    <option value="เด็กชาย">เด็กชาย</option>
                    <option value="เด็กหญิง">เด็กหญิง</option>
                    <option value="นาย">นาย</option>
                    <option value="นางสาว">นางสาว</option>
                  </select>
                  <FieldError name="title" />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    ลำดับรายชื่อตามประกาศ พสวท. รอบแรก
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="ระบุลำดับรายชื่อที่ได้ประกาศ"
                    value={personal.announcementOrder}
                    onChange={(e) => setPersonal((prev) => ({ ...prev, announcementOrder: e.target.value }))}
                    onBlur={() => markTouched('announcementOrder')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('announcementOrder')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="announcementOrder" />
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1.5 block leading-normal">
                    * สำคัญมาก: ใช้สำหรับเทียบเคียงตรวจสอบสิทธิ์การจับคู่กับคะแนนสอบรอบแรก
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    ชื่อจริง (ภาษาไทย)
                  </label>
                  <input
                    type="text"
                    placeholder="กรอกชื่อจริง"
                    value={personal.firstName}
                    onChange={(e) => setPersonal((prev) => ({ ...prev, firstName: e.target.value }))}
                    onBlur={() => markTouched('firstName')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('firstName')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="firstName" />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    นามสกุล (ภาษาไทย)
                  </label>
                  <input
                    type="text"
                    placeholder="กรอกนามสกุล"
                    value={personal.lastName}
                    onChange={(e) => setPersonal((prev) => ({ ...prev, lastName: e.target.value }))}
                    onBlur={() => markTouched('lastName')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('lastName')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="lastName" />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Address & Contact */}
          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                ข้อมูลการติดต่อและที่อยู่
              </h2>
              <div className="grid sm:grid-cols-3 gap-6">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    เบอร์โทรศัพท์ผู้สมัคร
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="กรอกเบอร์โทรศัพท์"
                    value={contactAddress.phone}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, phone: e.target.value }))}
                    onBlur={() => markTouched('phone')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('phone')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="phone" />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    เบอร์โทรศัพท์ผู้ปกครอง
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="กรอกเบอร์ผู้ปกครอง"
                    value={contactAddress.guardianPhone}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, guardianPhone: e.target.value }))}
                    onBlur={() => markTouched('guardianPhone')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('guardianPhone')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="guardianPhone" />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    อีเมล (ถ้ามี)
                  </label>
                  <input
                    type="email"
                    placeholder="กรอกอีเมล"
                    value={contactAddress.email}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, email: e.target.value }))}
                    onBlur={() => markTouched('email')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('email')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="email" />
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-zinc-800 my-6 pt-6" />

              <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-300 uppercase tracking-wider mb-4">
                ที่อยู่ปัจจุบันตามทะเบียนบ้าน
              </h3>
              <div className="grid sm:grid-cols-4 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    บ้านเลขที่
                  </label>
                  <input
                    type="text"
                    value={contactAddress.addressNo}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, addressNo: e.target.value }))}
                    onBlur={() => markTouched('addressNo')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('addressNo')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <FieldError name="addressNo" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    หมู่ที่
                  </label>
                  <input
                    type="text"
                    value={contactAddress.addressMoo}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, addressMoo: e.target.value }))}
                    className="w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    ตรอก/ซอย
                  </label>
                  <input
                    type="text"
                    value={contactAddress.addressSoi}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, addressSoi: e.target.value }))}
                    className="w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    ถนน
                  </label>
                  <input
                    type="text"
                    value={contactAddress.addressRoad}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, addressRoad: e.target.value }))}
                    className="w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    ตำบล / แขวง
                  </label>
                  <input
                    type="text"
                    list="subdistrict-suggestions"
                    value={contactAddress.addressSubdistrict}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes(" » ")) {
                        const parts = val.split(" » ");
                        if (parts.length === 4) {
                          setContactAddress((prev) => ({
                            ...prev,
                            addressSubdistrict: parts[0].trim(),
                            addressDistrict: parts[1].trim(),
                            addressProvince: parts[2].trim(),
                            addressZipcode: parts[3].trim(),
                          }));
                          return;
                        }
                      }
                      setContactAddress((prev) => ({ ...prev, addressSubdistrict: val }));
                    }}
                    onBlur={() => markTouched('addressSubdistrict')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('addressSubdistrict')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <datalist id="subdistrict-suggestions">
                    {subdistrictSuggestions.map((row, idx) => (
                      <option key={idx} value={`${row[0]} » ${row[1]} » ${row[2]} » ${row[3]}`} />
                    ))}
                  </datalist>
                  <FieldError name="addressSubdistrict" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    อำเภอ / เขต
                  </label>
                  <input
                    type="text"
                    list="district-suggestions"
                    value={contactAddress.addressDistrict}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes(" » ")) {
                        const parts = val.split(" » ");
                        if (parts.length === 4) {
                          setContactAddress((prev) => ({
                            ...prev,
                            addressSubdistrict: parts[0].trim(),
                            addressDistrict: parts[1].trim(),
                            addressProvince: parts[2].trim(),
                            addressZipcode: parts[3].trim(),
                          }));
                          return;
                        }
                      }
                      setContactAddress((prev) => ({ ...prev, addressDistrict: val }));
                    }}
                    onBlur={() => markTouched('addressDistrict')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('addressDistrict')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <datalist id="district-suggestions">
                    {districtSuggestions.map((row, idx) => (
                      <option key={idx} value={`${row[0]} » ${row[1]} » ${row[2]} » ${row[3]}`} />
                    ))}
                  </datalist>
                  <FieldError name="addressDistrict" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    จังหวัด
                  </label>
                  <input
                    type="text"
                    list="contact-province-suggestions"
                    value={contactAddress.addressProvince}
                    onChange={(e) => setContactAddress((prev) => ({ ...prev, addressProvince: e.target.value }))}
                    onBlur={() => markTouched('addressProvince')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('addressProvince')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <datalist id="contact-province-suggestions">
                    {uniqueContactProvinces.map((prov) => (
                      <option key={prov} value={prov} />
                    ))}
                  </datalist>
                  <FieldError name="addressProvince" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    รหัสไปรษณีย์
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    list="zipcode-suggestions"
                    value={contactAddress.addressZipcode}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes(" » ")) {
                        const parts = val.split(" » ");
                        if (parts.length === 4) {
                          setContactAddress((prev) => ({
                            ...prev,
                            addressSubdistrict: parts[0].trim(),
                            addressDistrict: parts[1].trim(),
                            addressProvince: parts[2].trim(),
                            addressZipcode: parts[3].trim(),
                          }));
                          return;
                        }
                      }
                      setContactAddress((prev) => ({ ...prev, addressZipcode: val.replace(/[^0-9]/g, "") }));
                    }}
                    onBlur={() => markTouched('addressZipcode')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('addressZipcode')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <datalist id="zipcode-suggestions">
                    {zipcodeSuggestions.map((row, idx) => (
                      <option key={idx} value={`${row[0]} » ${row[1]} » ${row[2]} » ${row[3]}`} />
                    ))}
                  </datalist>
                  <FieldError name="addressZipcode" />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Education */}
          {step === 3 && (
            <div className="space-y-6">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                ข้อมูลโรงเรียนเดิมและผลการเรียนสะสม
              </h2>
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    โรงเรียนเดิมที่กำลังศึกษา (ม.3)
                  </label>
                  <input
                    type="text"
                    placeholder="กรอกชื่อโรงเรียนเดิม"
                    list="school-suggestions"
                    value={school.schoolName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSchool((prev) => {
                        const nextSchool = { ...prev, schoolName: val };
                        const matchedSchool = SCHOOL_LIST.find((s) => s.name === val);
                        if (matchedSchool) {
                          nextSchool.schoolProvince = matchedSchool.province;
                        }
                        return nextSchool;
                      });
                    }}
                    onBlur={() => markTouched('schoolName')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('schoolName')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <datalist id="school-suggestions">
                    {schoolSuggestions.map((sch) => (
                      <option key={sch.name} value={sch.name} />
                    ))}
                  </datalist>
                  <FieldError name="schoolName" />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    จังหวัดของโรงเรียนเดิม
                  </label>
                  <input
                    type="text"
                    placeholder="กรอกจังหวัดของโรงเรียน"
                    list="province-suggestions"
                    value={school.schoolProvince}
                    onChange={(e) => setSchool((prev) => ({ ...prev, schoolProvince: e.target.value }))}
                    onBlur={() => markTouched('schoolProvince')}
                    className={`w-full py-3 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('schoolProvince')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600`}
                  />
                  <datalist id="province-suggestions">
                    {uniqueProvinces.map((prov) => (
                      <option key={prov} value={prov} />
                    ))}
                  </datalist>
                  <FieldError name="schoolProvince" />
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-zinc-800 my-6 pt-6" />

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  เกรดเฉลี่ยสะสมรวม 5 เทอมตาม ปพ.1 (GPAX)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.00"
                  max="4.00"
                  placeholder="กรอกเกรดสะสมรวม เช่น 3.85"
                  value={gpaxInput}
                  onChange={(e) => setGpaxInput(e.target.value)}
                  onBlur={() => markTouched('gpax')}
                  className={`w-2/3 sm:w-1/3 py-3.5 px-4 bg-slate-50 dark:bg-zinc-800 border ${fieldBorder('gpax')} rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono text-lg text-center`}
                />
                <FieldError name="gpax" />
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1.5 block">
                  * เกรดนี้อ้างอิงจากตัวเลขระบุบนใบ ปพ.1 ด้านหลัง สำหรับตรวจคุณสมบัติขั้นต่ำ (ต้องไม่ต่ำกว่า 3.00)
                </span>
              </div>
            </div>
          )}

          {/* STEP 4: Grades Inputs Grid with Live Calculator */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row gap-8">
                {/* Inputs table */}
                <div className="flex-1 space-y-8">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                      ผลการเรียนรายวิชาบังคับพื้นฐาน 5 ภาคเรียน
                    </h2>
                    <p className="text-xs text-rose-500 font-semibold mt-1">
                      * กรุณากรอกรหัสวิชาตาม ปพ.1 เฉพาะรายวิชาพื้นฐานเท่านั้น (ห้ามใช้วิชาเพิ่มเติม รหัสตัวที่ 3 ต้องเป็นเลข 1)
                    </p>
                  </div>

                  {["math", "science", "english"].map((group) => {
                    const groupTitle = group === "math" ? "คณิตศาสตร์" : group === "science" ? "วิทยาศาสตร์" : "ภาษาอังกฤษ (ต่างประเทศ)";
                    const groupColor = group === "math" ? "text-blue-600 dark:text-blue-400 border-blue-200" : group === "science" ? "text-purple-600 dark:text-purple-400 border-purple-200" : "text-indigo-600 dark:text-indigo-400 border-indigo-200";
                    return (
                      <div key={group} className="border border-slate-100 dark:border-zinc-800 rounded-2xl p-5 bg-slate-50/30 dark:bg-zinc-900/50 space-y-4">
                        <h3 className={`font-black text-sm uppercase tracking-wider border-b pb-2 ${groupColor}`}>
                          วิชา{groupTitle}พื้นฐาน
                        </h3>

                        <div className="space-y-3">
                          {grades
                            .filter((g) => g.subjectGroup === group)
                            .map((g, idx) => {
                              const globalIdx = grades.findIndex((item) => item.subjectGroup === group && item.semester === g.semester);
                              const isCodeErr = g.courseCode && !isCoreSubjectCode(g.courseCode);
                              return (
                                <div key={g.semester} className="grid grid-cols-12 gap-2 sm:gap-4 items-center">
                                  <div className="col-span-2 text-center text-xs font-bold text-slate-500 dark:text-zinc-500">
                                    เทอม {g.semester}
                                  </div>
                                  <div className="col-span-3">
                                    <input
                                      type="text"
                                      placeholder="รหัสวิชา"
                                      value={g.courseCode}
                                      onChange={(e) => {
                                        const val = e.target.value.toUpperCase();
                                        const updated = [...grades];
                                        updated[globalIdx].courseCode = val;
                                        setGrades(updated);
                                      }}
                                      className={`w-full text-center py-2 px-2 text-xs bg-white dark:bg-zinc-800 border rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono font-bold ${
                                        isCodeErr
                                          ? "border-rose-400 focus:ring-rose-500 bg-rose-50/30 dark:bg-rose-950/20"
                                          : "border-slate-200 dark:border-zinc-700"
                                      }`}
                                    />
                                    {isCodeErr && (
                                      <span className="text-[8px] text-rose-500 block text-center leading-none mt-1">
                                        ตัวที่ 3 ต้องเป็น 1
                                      </span>
                                    )}
                                  </div>
                                  <div className="col-span-3">
                                    <input
                                      type="number"
                                      step="0.5"
                                      min="0.5"
                                      max="5.0"
                                      placeholder="นก."
                                      value={g.credit}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const updated = [...grades];
                                        updated[globalIdx].credit = val !== "" ? parseFloat(val) : "";
                                        setGrades(updated);
                                      }}
                                      className="w-full text-center py-2 px-2 text-xs bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                                    />
                                  </div>
                                  <div className="col-span-4">
                                    <input
                                      type="number"
                                      step="0.5"
                                      min="0"
                                      max="4"
                                      placeholder="เกรด"
                                      value={g.grade}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const updated = [...grades];
                                        updated[globalIdx].grade = val !== "" ? parseFloat(val) : "";
                                        setGrades(updated);
                                      }}
                                      className="w-full text-center py-2 px-2 text-xs bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono text-sm font-bold text-slate-800 dark:text-white"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dashboard on side */}
                <div className="w-full lg:w-72 bg-slate-50 dark:bg-zinc-900/50 border border-slate-200/50 dark:border-zinc-800/80 rounded-3xl p-6 self-start space-y-6 lg:sticky lg:top-24">
                  <h3 className="font-black text-sm uppercase tracking-wider text-slate-800 dark:text-white border-b pb-2.5">
                    แผงสรุปคำนวณเกรดสด
                  </h3>

                  <div className="space-y-4">
                    {/* GPAX Check */}
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-600 dark:text-zinc-400">GPAX รวม:</span>
                      <span className={`font-mono font-black py-1 px-2.5 rounded-lg ${clientGpas.gpax >= 3.00 ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"}`}>
                        {clientGpas.gpax > 0 ? clientGpas.gpax.toFixed(2) : "-"}
                      </span>
                    </div>

                    {/* Math GPA */}
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-600 dark:text-zinc-400">เฉลี่ยคณิตฯ:</span>
                      <span className={`font-mono font-black py-1 px-2.5 rounded-lg ${clientGpas.mathGpa >= 3.00 ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"}`}>
                        {clientGpas.mathGpa > 0 ? clientGpas.mathGpa.toFixed(2) : "-"}
                      </span>
                    </div>

                    {/* Science GPA */}
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-600 dark:text-zinc-400">เฉลี่ยวิทย์ฯ:</span>
                      <span className={`font-mono font-black py-1 px-2.5 rounded-lg ${clientGpas.scienceGpa >= 3.00 ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"}`}>
                        {clientGpas.scienceGpa > 0 ? clientGpas.scienceGpa.toFixed(2) : "-"}
                      </span>
                    </div>

                    {/* English GPA */}
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-600 dark:text-zinc-400">เฉลี่ยอังกฤษ:</span>
                      <span className={`font-mono font-black py-1 px-2.5 rounded-lg ${clientGpas.englishGpa >= 2.75 ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"}`}>
                        {clientGpas.englishGpa > 0 ? clientGpas.englishGpa.toFixed(2) : "-"}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 dark:border-zinc-800 my-4" />

                  {/* Eligibility Alert list */}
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
                  ) : clientGpas.mathGpa > 0 && clientGpas.scienceGpa > 0 && clientGpas.englishGpa > 0 ? (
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
          )}

          {/* STEP 5: Attachments Upload Form */}
          {step === 5 && (
            <div className="space-y-6">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                อัปโหลดเอกสารระเบียนการเรียนและหลักฐานสำคัญ
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-2xl leading-normal">
                กรุณาถ่ายภาพหรือสแกนเอกสารให้ชัดเจนครบถ้วนเพื่อผลดีในการตรวจสอบ ไฟล์ต้องมีขนาดไม่เกิน 5MB ต่อใบ (รองรับ .png, .jpg, .jpeg, .pdf)
              </p>

              <div className="grid sm:grid-cols-2 gap-8 mt-6">
                {[
                  { key: "photo", label: "รูปถ่ายนักเรียน (ชุดนักเรียน)", type: "photo" },
                  { key: "transcriptFront", label: "ปพ.1 ด้านหน้า (เกรดรายเทอม)", type: "transcriptFront" },
                  { key: "transcriptBack", label: "ปพ.1 ด้านหลัง (GPAX)", type: "transcriptBack" },
                  { key: "idCard", label: "สำเนาบัตรประจำตัวประชาชน", type: "idCard" },
                ].map((slot) => {
                  const existing = attachmentsList[slot.key as keyof typeof attachmentsList];
                  return (
                    <div key={slot.key} className="border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-3xl p-6 flex flex-col items-center text-center justify-between min-h-[220px] bg-slate-50/20 hover:bg-slate-50/50 dark:hover:bg-zinc-900/30 transition-all">
                      <div className="flex flex-col items-center space-y-2">
                        <UploadCloud className="h-10 w-10 text-slate-400" />
                        <span className="text-sm font-bold text-slate-800 dark:text-white">{slot.label}</span>
                      </div>

                      {existing ? (
                        <div className="mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-950/30 rounded-xl w-full flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 overflow-hidden">
                            <span className="p-1.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 rounded-lg shrink-0">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[10px] font-bold text-slate-700 dark:text-zinc-300 truncate text-left">
                              {existing.originalName}
                            </span>
                          </div>
                          
                          <label className="text-[10px] font-bold text-blue-600 hover:text-blue-700 underline cursor-pointer shrink-0">
                            แก้ไข
                            <input
                              type="file"
                              accept="image/png, image/jpeg, image/jpg, application/pdf"
                              onChange={(e) => handleFileUpload(e, slot.type as any)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      ) : (
                        <div className="mt-4">
                          <label className="py-2 px-5 bg-blue-600 hover:bg-blue-700 hover:shadow-xs text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-block">
                            เลือกไฟล์รูป/PDF
                            <input
                              type="file"
                              accept="image/png, image/jpeg, image/jpg, application/pdf"
                              onChange={(e) => handleFileUpload(e, slot.type as any)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 6: Review & Final Submission */}
          {step === 6 && (
            <div className="space-y-8">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  ตรวจสอบและกดยืนยันใบสมัครของคุณ
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  กรุณาตรวจสอบข้อมูลส่วนตัว ที่อยู่ เกรด และเอกสารแนบทุกชิ้นให้ถี่ถ้วนก่อนทำการกดยืนยันขั้นสุดท้าย
                </p>
              </div>

              {/* Data Review card */}
              <div className="bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/50 dark:border-zinc-800/80 rounded-3xl p-6 sm:p-8 space-y-6">
                <div className="grid sm:grid-cols-2 gap-4 text-xs leading-relaxed">
                  <div>
                    <span className="font-bold text-slate-400">เลขประจำตัวประชาชน:</span>
                    <span className="ml-2 font-bold font-mono text-slate-800 dark:text-white">{nationalIdInput}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400">ชื่อผู้สมัคร:</span>
                    <span className="ml-2 font-bold text-slate-800 dark:text-white">
                      {personal.title} {personal.firstName} {personal.lastName}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400">ลำดับประกาศ พสวท:</span>
                    <span className="ml-2 font-bold font-mono text-indigo-600 dark:text-indigo-400">#{personal.announcementOrder}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400">โรงเรียนเดิม:</span>
                    <span className="ml-2 font-bold text-slate-800 dark:text-white">{school.schoolName} ({school.schoolProvince})</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400">เบอร์โทรศัพท์:</span>
                    <span className="ml-2 font-bold text-slate-800 dark:text-white">{contactAddress.phone} (ผู้สมัคร) / {contactAddress.guardianPhone} (ผู้ปกครอง)</span>
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-zinc-700 my-4" />

                {/* Grade display */}
                <div className="space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-400">
                    เกรดเฉลี่ยที่ได้คำนวณ:
                  </span>
                  <div className="grid grid-cols-4 gap-3 text-center">
                    {[
                      { label: "GPAX", val: clientGpas.gpax },
                      { label: "คณิตฯ", val: clientGpas.mathGpa },
                      { label: "วิทย์ฯ", val: clientGpas.scienceGpa },
                      { label: "อังกฤษ", val: clientGpas.englishGpa },
                    ].map((item, idx) => (
                      <div key={idx} className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 p-3 rounded-2xl">
                        <span className="text-[10px] font-bold text-slate-400 block mb-1">{item.label}</span>
                        <span className="text-sm font-black font-mono text-slate-800 dark:text-white">{item.val.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Attachments check display */}
                <div className="space-y-2">
                  <span className="font-bold text-xs uppercase tracking-wider text-slate-400">
                    เอกสารหลักฐานแนบ:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    {[
                      { label: "รูปถ่าย", key: "photo" },
                      { label: "ปพ.1 ด้านหน้า", key: "transcriptFront" },
                      { label: "ปพ.1 ด้านหลัง", key: "transcriptBack" },
                      { label: "สำเนาบัตร ปชช.", key: "idCard" },
                    ].map((slot) => {
                      const fileExist = attachmentsList[slot.key as keyof typeof attachmentsList];
                      return (
                        <div
                          key={slot.key}
                          className={`p-3 border rounded-2xl flex flex-col items-center justify-center gap-1.5 ${
                            fileExist
                              ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900 text-emerald-600"
                              : "bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900 text-rose-600"
                          }`}
                        >
                          <span className="text-[9px] font-bold block">{slot.label}</span>
                          <span className="text-[10px] font-bold flex items-center gap-1">
                            {fileExist ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>แนบแล้ว</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />
                                <span>ยังไม่แนบ</span>
                              </>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Consent and submit */}
              <div className="space-y-6">
                <div className="bg-amber-50/40 dark:bg-amber-950/10 border border-amber-100 dark:border-amber-950/40 rounded-3xl p-5 sm:p-7 text-xs sm:text-sm text-slate-700 dark:text-zinc-300 leading-relaxed font-semibold">
                  <p className="mb-4 text-justify">
                    &quot;ข้าพเจ้ามีความประสงค์ยื่นใบสมัครเพื่อคัดเลือกเข้าเรียนในโครงการห้องเรียน พสวท. (สู่ความเป็นเลิศ) ปีการศึกษา 2569 ศูนย์โรงเรียนเบญจมราชูทิศ และข้าพเจ้าขอรับรองว่าข้อมูลที่ข้าพเจ้ากรอกลงในใบสมัครนี้เป็นความจริงทุกประการ ทั้งนี้หากตรวจสอบพบว่าข้าพเจ้ากรอกข้อมูลที่ไม่ถูกต้องตามความเป็นจริง และ/หรือ เป็นผู้มีคุณสมบัติไม่เป็นไปตามประกาศรับสมัคร ให้ถือว่าการสมัครคัดเลือกครั้งนี้เป็นโมฆะ และให้ถือว่าข้าพเจ้าเป็นผู้ที่ไม่มีสิทธิ์เข้ารับการคัดเลือกครั้งนี้&quot;
                  </p>

                  <label className="flex items-center gap-3 font-bold text-slate-900 dark:text-white cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="h-5 w-5 accent-blue-600 shrink-0 cursor-pointer"
                    />
                    <span>ข้าพเจ้ายินยอม ยอมรับและรับรองเงื่อนไขข้อตกลงข้างต้น</span>
                  </label>
                </div>

                <button
                  onClick={handleFinalSubmit}
                  disabled={
                    submitting ||
                    !consentChecked ||
                    !isGradesFormFilled ||
                    hasCourseCodeErrors ||
                    !clientGpas.isEligible ||
                    !attachmentsList.photo ||
                    !attachmentsList.transcriptFront ||
                    !attachmentsList.transcriptBack ||
                    !attachmentsList.idCard
                  }
                  className="w-full py-4.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 dark:disabled:text-zinc-500 text-white font-black tracking-wider uppercase text-sm sm:text-base rounded-2xl hover:shadow-lg hover:shadow-blue-200 dark:hover:shadow-none transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>กำลังประมวลผลเซฟประวัติใบสมัคร...</span>
                    </>
                  ) : (
                    <>
                      <FileCheck className="h-5 w-5" />
                      <span>ส่งใบสมัครออนไลน์อย่างเป็นทางการ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex justify-between mt-12 pt-6 border-t border-slate-100 dark:border-zinc-800">
            {step > 1 ? (
              <button
                onClick={prevStep}
                disabled={loading || submitting}
                className="flex items-center gap-1.5 py-3 px-6 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>ขั้นตอนก่อนหน้า</span>
              </button>
            ) : (
              <div />
            )}

            {step < 6 ? (
              <button
                onClick={nextStep}
                disabled={
                  loading ||
                  submitting ||
                  (step === 1 && (!personal.title || !personal.firstName || !personal.lastName || !personal.announcementOrder)) ||
                  (step === 2 && (!contactAddress.phone || !contactAddress.guardianPhone || !contactAddress.addressNo || !contactAddress.addressSubdistrict || !contactAddress.addressDistrict || !contactAddress.addressProvince || !contactAddress.addressZipcode)) ||
                  (step === 3 && (!school.schoolName || !school.schoolProvince || !gpaxInput || isNaN(parseFloat(gpaxInput)) || parseFloat(gpaxInput) < 3.00)) ||
                  (step === 4 && (!isGradesFormFilled || hasCourseCodeErrors || !clientGpas.isEligible)) ||
                  (step === 5 && (!attachmentsList.photo || !attachmentsList.transcriptFront || !attachmentsList.transcriptBack || !attachmentsList.idCard))
                }
                className="flex items-center gap-1.5 py-3 px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 dark:disabled:bg-zinc-800 disabled:text-slate-400 dark:disabled:text-zinc-500 text-white text-xs sm:text-sm font-bold rounded-xl hover:shadow-xs transition-all cursor-pointer"
              >
                <span>ขั้นตอนถัดไป</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
