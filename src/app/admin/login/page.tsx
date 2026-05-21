"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminLoginAction } from "@/features/admin-review/actions";
import { ShieldAlert, Eye, EyeOff, Lock, User, Loader2, GraduationCap } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!username || !password) {
      setErrorMsg("กรุณากรอกชื่อผู้ใช้และรหัสผ่าน");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("username", username);
      formData.append("password", password);

      const result = await adminLoginAction(null, formData);

      if (result && !result.success) {
        setErrorMsg(result.error || "เกิดข้อผิดพลาดในการเข้าสู่ระบบ");
      } else if (result && result.success) {
        // Redirect to admin panel on success
        router.push("/admin");
        router.refresh();
      }
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center relative overflow-hidden px-4 font-sans select-none">
      {/* Premium Ambient Background Effects */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] sm:w-[500px] sm:h-[500px] bg-indigo-600/25 rounded-full blur-[100px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[350px] h-[350px] sm:w-[500px] sm:h-[500px] bg-purple-600/20 rounded-full blur-[100px] pointer-events-none animate-pulse" />

      {/* Decorative Top Border Line */}
      <div className="absolute top-0 left-0 w-full h-[3px] bg-linear-to-r from-blue-500 via-indigo-500 to-purple-500" />

      <div className="w-full max-w-md z-10 space-y-8 animate-in fade-in zoom-in-95 duration-500">
        {/* Header Icon & Title */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-3 bg-linear-to-tr from-indigo-600 to-purple-600 rounded-3xl text-white shadow-xl shadow-indigo-950/50 mb-2 ring-1 ring-white/20">
            <GraduationCap className="h-9 w-9 sm:h-10 sm:w-10 animate-bounce-slow" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
            ระบบแผงควบคุมเจ้าหน้าที่
          </h1>
          <p className="text-sm font-semibold text-slate-400">
            ศูนย์รับสมัครโครงการ พสวท. โรงเรียนเบญจมราชูทิศ
          </p>
        </div>

        {/* Glassmorphic Login Card */}
        <div className="backdrop-blur-xl bg-slate-900/60 border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl shadow-black/80 space-y-6">
          <div className="space-y-1.5 text-center">
            <h2 className="text-xl font-bold text-white">เข้าสู่ระบบ (Administrator)</h2>
            <p className="text-xs text-slate-500">กรุณาระบุบัญชีผู้ดูแลเพื่อดำเนินรายการทางวิชาการ</p>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 bg-rose-950/40 border border-rose-500/30 text-rose-200 p-3.5 rounded-2xl text-xs sm:text-sm animate-in shake duration-300">
              <ShieldAlert className="h-5 w-5 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            {/* Username Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block pl-1">
                ชื่อผู้ใช้งาน
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <User className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder="admin"
                  className="w-full pl-10 pr-4 py-3 bg-slate-950/50 border border-white/10 rounded-2xl text-white text-sm placeholder-slate-600 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/80 transition-all duration-200"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block pl-1">
                รหัสผ่าน
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-slate-950/50 border border-white/10 rounded-2xl text-white text-sm placeholder-slate-600 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/80 transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 focus:outline-hidden transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full mt-2 py-3.5 px-4 bg-linear-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 active:scale-[0.98] text-white font-bold text-sm rounded-2xl transition-all duration-200 cursor-pointer shadow-lg shadow-indigo-900/40 hover:shadow-indigo-800/40 flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังตรวจสอบข้อมูล...</span>
                </>
              ) : (
                <span>เข้าสู่แผงควบคุม</span>
              )}
            </button>
          </form>
        </div>

        {/* Back Link to Landing */}
        <div className="text-center">
          <button
            onClick={() => router.push("/")}
            className="text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors"
          >
            ← กลับสู่หน้าหลักระบบรับสมัคร
          </button>
        </div>
      </div>
    </div>
  );
}
