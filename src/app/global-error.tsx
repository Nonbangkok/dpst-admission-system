"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

// Replaces the root layout when it fails, so it cannot rely on globals.css or the app fonts:
// keep the styles inline and simple.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  return (
    <html lang="th">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f8fafc", color: "#1e293b" }}>
        <title>เกิดข้อผิดพลาด · DPST Admission</title>
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div
            style={{
              maxWidth: 480,
              width: "100%",
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderLeft: "4px solid #f43f5e",
              padding: 32,
            }}
          >
            <h1 style={{ fontSize: 20, margin: "0 0 12px" }}>ขออภัย ระบบขัดข้องชั่วคราว</h1>
            <p style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 16px", color: "#475569" }}>
              ไม่สามารถแสดงหน้าเว็บได้ในขณะนี้ กรุณาลองใหม่อีกครั้งในอีกสักครู่ หากยังพบปัญหา กรุณาติดต่อศูนย์โครงการ พสวท.
            </p>
            {digest ? (
              <p style={{ fontSize: 12, fontFamily: "monospace", color: "#64748b", margin: "0 0 16px" }}>รหัสอ้างอิง: {digest}</p>
            ) : null}
            <button
              type="button"
              onClick={() => retry()}
              style={{
                background: "#0b52a7",
                color: "#fff",
                border: 0,
                padding: "10px 20px",
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ลองใหม่อีกครั้ง
            </button>
            {/* A plain link: the router may be what failed */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ marginLeft: 16, fontSize: 14, color: "#0b52a7" }}>
              กลับหน้าหลัก
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
