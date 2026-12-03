import { NextResponse } from "next/server";
import { getSession } from "@/server/auth/session";
import { db } from "@/db";
import { attachments, applications } from "@/db/schema";
import { eq, and, ne } from "drizzle-orm";
import fs from "fs/promises";
import path from "path";
import { env } from "@/server/env";
import { randomUUID } from "crypto";
import { isAllowedFileContent } from "@/server/files/validate-upload";
import { getSystemSettings } from "@/lib/system-settings";
import { isRegistrationClosed } from "@/lib/registration-window";

const validDocumentTypes = ["photo", "transcript", "id_card"] as const;
type DocumentType = (typeof validDocumentTypes)[number];

function isDocumentType(value: string): value is DocumentType {
  return validDocumentTypes.includes(value as DocumentType);
}

const MAX_SIZE = 5 * 1024 * 1024;
/** Room for the multipart boundaries and the other form fields */
const MAX_BODY_SIZE = MAX_SIZE + 64 * 1024;

/**
 * Reads the body but gives up as soon as it passes `limit` bytes, so an oversized upload
 * is never buffered whole. Covers bodies sent without Content-Length (chunked, e.g. via
 * a proxy). Returns null when the body is too large.
 */
async function readBodyWithLimit(request: Request, limit: number): Promise<Buffer | null> {
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, total);
}

export async function POST(request: Request) {
  // 1. Authenticate the student session
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต กรุณาเข้าสู่ระบบด้วยเลขบัตรประชาชน" }, { status: 401 });
  }

  // Refuse oversized bodies before parsing them: by the declared size when there is one,
  // otherwise while reading
  const tooLarge = () => NextResponse.json({ error: "ขนาดไฟล์ต้องไม่เกิน 5MB" }, { status: 413 });
  if (Number(request.headers.get("content-length")) > MAX_BODY_SIZE) {
    return tooLarge();
  }

  try {
    const body = await readBodyWithLimit(request, MAX_BODY_SIZE);
    if (!body) return tooLarge();
    const formData = await new Response(new Uint8Array(body), {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
    const file = formData.get("file") as File | null;
    const documentType = formData.get("documentType") as string | null;
    const isTranscriptBack = documentType === "transcript" && formData.get("isTranscriptBack") === "true";

    if (!file || !documentType) {
      return NextResponse.json({ error: "ข้อมูลไฟล์หรือประเภทเอกสารไม่ครบถ้วน" }, { status: 400 });
    }

    // Validate document type enum
    if (!isDocumentType(documentType)) {
      return NextResponse.json({ error: "ประเภทเอกสารไม่ถูกต้อง" }, { status: 400 });
    }

    // Validate size limit (5MB max)
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "ขนาดไฟล์ต้องไม่เกิน 5MB" }, { status: 400 });
    }

    // Validate MIME types
    const allowedMimeTypes = ["image/png", "image/jpeg", "image/jpg", "application/pdf"];
    if (!allowedMimeTypes.includes(file.type)) {
      return NextResponse.json({ error: "รองรับเฉพาะไฟล์รูปภาพ (PNG, JPG, JPEG) และ PDF เท่านั้น" }, { status: 400 });
    }

    // Verify the real content type from magic bytes (Content-Type is spoofable).
    // Done before any DB mutation so a bad file can't delete an existing attachment.
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!isAllowedFileContent(buffer, ["image/png", "image/jpeg", "application/pdf"])) {
      return NextResponse.json({ error: "เนื้อหาไฟล์ไม่ตรงกับชนิดที่อนุญาต (PNG, JPG, PDF)" }, { status: 400 });
    }

    // Fetch the applicant record matching session, or create a draft if new
    let app = await db.query.applications.findFirst({
      where: eq(applications.nationalId, session.nationalId),
    });

    if (isRegistrationClosed(getSystemSettings(), app?.status)) {
      return NextResponse.json({ error: "ระบบรับสมัครปิดทำการแล้ว ไม่สามารถอัปโหลดไฟล์ได้" }, { status: 403 });
    }

    if (!app) {
      // Auto-create a minimal draft record so attachments have a valid applicationId
      const [created] = await db
        .insert(applications)
        .values({
          nationalId: session.nationalId,
          status: "draft",
          title: "",
          firstName: "",
          lastName: "",
          announcementOrder: null,
          phone: "",
          guardianPhone: "",
          addressNo: "",
          addressSubdistrict: "",
          addressDistrict: "",
          addressProvince: "",
          addressZipcode: "",
          schoolName: "",
          schoolProvince: "",
        })
        .returning();
      app = created;
    }

    // Ensure application is not locked
    if (["ranked", "exported"].includes(app.status)) {
      return NextResponse.json({ error: "ใบสมัครถูกล็อกแล้ว ไม่สามารถปรับเปลี่ยนไฟล์แนบได้" }, { status: 403 });
    }

    // Ensure uploads directory exists on VPS
    const uploadDir = path.resolve(env.UPLOAD_ROOT);
    await fs.mkdir(uploadDir, { recursive: true });

    // Generate secure random UUID name (PDPA). Extension is derived from the
    // validated MIME type, never from the client-supplied filename.
    const MIME_TO_EXT: Record<string, string> = {
      "image/png": ".png",
      "image/jpeg": ".jpg",
      "image/jpg": ".jpg",
      "application/pdf": ".pdf",
    };
    const originalExt = MIME_TO_EXT[file.type] ?? ".bin";
    const storedName = `${randomUUID()}${originalExt}`;
    const filePath = path.join(uploadDir, storedName);

    // Write the new file first: if anything fails from here on, the old document is untouched
    await fs.writeFile(filePath, buffer);

    // Save the new record and drop the old ones in one transaction. Each document (and
    // each side of the transcript) keeps exactly one file, so the slot decides what is
    // replaced; a client-sent replaceId is not trusted for this.
    const appId = app.id;
    let inserted: typeof attachments.$inferSelect;
    let removed: { storedName: string }[];
    try {
      ({ inserted, removed } = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(attachments)
          .values({
            applicationId: appId,
            documentType,
            isTranscriptBack,
            originalName: file.name,
            storedName: storedName,
            mimeType: file.type,
            fileSize: file.size,
          })
          .returning();

        const gone = await tx
          .delete(attachments)
          .where(
            and(
              eq(attachments.applicationId, appId),
              eq(attachments.documentType, documentType),
              eq(attachments.isTranscriptBack, isTranscriptBack),
              ne(attachments.id, row.id)
            )
          )
          .returning({ storedName: attachments.storedName });
        return { inserted: row, removed: gone };
      }));
    } catch (error) {
      await fs.unlink(filePath).catch(() => {});
      throw error;
    }

    // Only now that the new file is saved, remove the replaced files from disk
    for (const old of removed) {
      await fs.unlink(path.join(uploadDir, old.storedName)).catch(() => {
        // File might already be missing from disk, ignore
      });
    }

    // A changed document must be reviewed again
    if (app.status === "approved") {
      await db
        .update(applications)
        .set({ status: "submitted", submittedAt: new Date() })
        .where(eq(applications.id, app.id));
    }

    return NextResponse.json({
      success: true,
      attachment: {
        id: inserted.id,
        documentType: inserted.documentType,
        originalName: inserted.originalName,
        storedName: inserted.storedName,
        mimeType: inserted.mimeType,
      },
    });

  } catch {
    return NextResponse.json({ error: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์ในการอัปโหลดไฟล์" }, { status: 500 });
  }
}
