import { NextResponse } from "next/server";
import { getSession } from "@/server/auth/session";
import { db } from "@/db";
import { attachments, applications } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import fs from "fs/promises";
import path from "path";
import { env } from "@/server/env";

/**
 * Serves an uploaded file for preview, authenticated by session.
 * Only the owner (matching nationalId) can view their own files.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "ไม่ได้รับอนุญาต" },
      { status: 401 }
    );
  }

  const { filename } = await params;

  // Find the attachment record by storedName
  const attachment = await db.query.attachments.findFirst({
    where: eq(attachments.storedName, filename),
  });

  if (!attachment) {
    return NextResponse.json(
      { error: "ไม่พบไฟล์" },
      { status: 404 }
    );
  }

  // Verify the file belongs to the logged-in user
  const app = await db.query.applications.findFirst({
    where: and(
      eq(applications.id, attachment.applicationId),
      eq(applications.nationalId, session.nationalId)
    ),
  });

  if (!app) {
    return NextResponse.json(
      { error: "ไม่ได้รับอนุญาตดูไฟล์นี้" },
      { status: 403 }
    );
  }

  // Read the file from disk
  const uploadDir = path.resolve(env.UPLOAD_ROOT);
  const filePath = path.join(uploadDir, filename);

  try {
    const fileBuffer = await fs.readFile(filePath);
    
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(attachment.originalName)}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "ไม่สามารถอ่านไฟล์ได้" },
      { status: 500 }
    );
  }
}
