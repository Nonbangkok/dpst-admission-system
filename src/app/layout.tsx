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
  metadataBase: new URL("http://localhost:3000"),
  title: "DPST Admission",
  description: "ระบบรับสมัครนักเรียนโครงการ พสวท. สู่ความเป็นเลิศ",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/dpst.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "DPST Admission",
    description: "ระบบรับสมัครนักเรียนโครงการ พสวท. สู่ความเป็นเลิศ",
    images: [
      {
        url: "/dpst-OG.png",
        width: 1200,
        height: 630,
        alt: "DPST Admission Banner",
      },
    ],
  },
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

