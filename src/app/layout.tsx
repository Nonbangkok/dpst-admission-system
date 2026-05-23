import type { Metadata } from "next";
import { Inter, Sarabun, Prompt } from "next/font/google";
import { DynamicFontProvider } from "@/components/shared/dynamic-font-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const sarabun = Sarabun({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-sarabun",
  display: "swap",
});

const prompt = Prompt({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-prompt",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DPST Admission",
  description: "ระบบรับสมัครนักเรียนโครงการ พสวท. สู่ความเป็นเลิศ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${inter.variable} ${sarabun.variable} ${prompt.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <DynamicFontProvider>{children}</DynamicFontProvider>
      </body>
    </html>
  );
}

