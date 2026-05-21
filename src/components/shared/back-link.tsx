import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import layoutStyles from "@/styles/layout.module.css";

export function BackLink({ href = "/", label = "กลับหน้าหลัก" }: { href?: string; label?: string }) {
  return (
    <Link href={href} className={layoutStyles.backLink}>
      <ArrowLeft className="h-4 w-4" />
      <span>{label}</span>
    </Link>
  );
}
