export const dynamic = "force-dynamic";

import fs from "fs/promises";
import path from "path";
import { env } from "@/server/env";

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".gif") return "image/gif";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  return "image/jpeg"; // default fallback
}

/**
 * Serves an uploaded news image publicly, with long-term caching.
 * Bypasses database check to support instant draft previews during composer uploads.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;

  // 1. Read the file securely from disk
  const baseUploadDir = path.isAbsolute(env.UPLOAD_ROOT)
    ? env.UPLOAD_ROOT
    : path.join(process.cwd(), env.UPLOAD_ROOT);
  const filePath = path.join(baseUploadDir, "public-news", filename);

  try {
    const fileBuffer = await fs.readFile(filePath);
    const mimeType = getMimeType(filename);

    // 2. Serve the file with strong public caching headers
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(filename)}"`,
        // Strong client side cache (1 year) since news images are immutable
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Error reading news image file:", error);
    return new Response(
      JSON.stringify({ error: "ไม่พบรูปภาพข่าวสารประชาสัมพันธ์" }),
      {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
