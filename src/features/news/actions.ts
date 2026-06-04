"use server";

import { db } from "@/db";
import { newsPosts, newsImages } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getAdminSession } from "@/server/auth/admin-session";
import { recordAuditLog } from "@/server/auth/security";
import { revalidatePath } from "next/cache";
import fs from "fs/promises";
import path from "path";
import { env } from "@/server/env";

export interface NewsPostImageInput {
  originalName: string;
  storedName: string;
  mimeType: string;
  fileSize: number;
}

export interface NewsImage {
  id: number;
  postId: number;
  originalName: string;
  storedName: string;
  mimeType: string;
  fileSize: number;
  orderIndex: number;
  createdAt: Date;
}

export interface NewsPost {
  id: number;
  content: string;
  createdAt: Date;
  updatedAt: Date;
  images: NewsImage[];
}

/**
 * Fetches all news posts ordered by creation date descending,
 * with their associated images sorted by orderIndex.
 */
export async function getNewsPosts() {
  try {
    const posts = await db.query.newsPosts.findMany({
      orderBy: [desc(newsPosts.createdAt)],
      with: {
        images: {
          orderBy: (newsImages, { asc }) => [asc(newsImages.orderIndex)],
        },
      },
    });
    return { success: true, posts };
  } catch (error) {
    console.error("Error fetching news posts:", error);
    return { success: false, error: "ไม่สามารถดึงข้อมูลข่าวสารได้", posts: [] };
  }
}

/**
 * Creates a new news post with optional multiple images inside a SQL transaction.
 */
export async function createNewsPost(content: string, images: NewsPostImageInput[]) {
  const session = await getAdminSession();
  if (!session || session.role !== "admin") {
    throw new Error("Unauthorized access. Admin privileges required.");
  }

  if (!content.trim()) {
    return { success: false, error: "กรุณากรอกข้อความข่าวสาร" };
  }

  try {
    const result = await db.transaction(async (tx) => {
      // 1. Insert the news post
      const [insertedPost] = await tx
        .insert(newsPosts)
        .values({
          content: content.trim(),
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      // 2. Insert the associated images if any
      if (images && images.length > 0) {
        const imageValues = images.map((img, idx) => ({
          postId: insertedPost.id,
          originalName: img.originalName,
          storedName: img.storedName,
          mimeType: img.mimeType,
          fileSize: img.fileSize,
          orderIndex: idx,
          createdAt: new Date(),
        }));

        await tx.insert(newsImages).values(imageValues);
      }

      return insertedPost;
    });

    // 3. Record Audit Log
    await recordAuditLog(
      "CREATE_NEWS_POST",
      `สร้างโพสต์ข่าวสารประชาสัมพันธ์สำเร็จ (ID: ${result.id}) มีรูปภาพทั้งหมด ${images.length} รูป`
    );

    // 4. Revalidate paths
    revalidatePath("/");
    revalidatePath("/admin/news");

    return { success: true, post: result };
  } catch (error) {
    console.error("Error creating news post:", error);
    const errorMsg = error instanceof Error ? error.message : "เกิดข้อผิดพลาดในการเผยแพร่ข่าวสาร";
    return { success: false, error: errorMsg };
  }
}

/**
 * Updates an existing news post's content and its images inside a SQL transaction.
 * Deletes any old images from disk that are no longer part of the updated post.
 */
export async function updateNewsPost(
  postId: number,
  content: string,
  updatedImages: NewsPostImageInput[]
) {
  const session = await getAdminSession();
  if (!session || session.role !== "admin") {
    throw new Error("Unauthorized access. Admin privileges required.");
  }

  if (!content.trim()) {
    return { success: false, error: "กรุณากรอกข้อความข่าวสาร" };
  }

  try {
    // Fetch current images associated with this post to figure out what to delete from disk
    const currentImages = await db.query.newsImages.findMany({
      where: eq(newsImages.postId, postId),
    });

    // Determine files to delete from disk
    // If an image in DB is NOT present in the updated list of images, we delete its file
    const updatedStoredNames = new Set(updatedImages.map((img) => img.storedName));
    const imagesToDeleteFromDisk = currentImages.filter(
      (img) => !updatedStoredNames.has(img.storedName)
    );

    const baseUploadDir = path.isAbsolute(env.UPLOAD_ROOT)
      ? env.UPLOAD_ROOT
      : path.join(process.cwd(), env.UPLOAD_ROOT);

    // Run DB changes in a transaction
    await db.transaction(async (tx) => {
      // 1. Update the post content and updatedAt
      await tx
        .update(newsPosts)
        .set({
          content: content.trim(),
          updatedAt: new Date(),
        })
        .where(eq(newsPosts.id, postId));

      // 2. Delete all existing images for this post from DB
      await tx.delete(newsImages).where(eq(newsImages.postId, postId));

      // 3. Re-insert the updated list of images (with correct orderIndex)
      if (updatedImages && updatedImages.length > 0) {
        const imageValues = updatedImages.map((img, idx) => ({
          postId,
          originalName: img.originalName,
          storedName: img.storedName,
          mimeType: img.mimeType,
          fileSize: img.fileSize,
          orderIndex: idx,
          createdAt: new Date(),
        }));

        await tx.insert(newsImages).values(imageValues);
      }
    });

    // 4. Safely delete the unneeded physical image files from disk
    for (const img of imagesToDeleteFromDisk) {
      const filePath = path.join(baseUploadDir, "public-news", img.storedName);
      try {
        await fs.unlink(filePath);
      } catch (err) {
        // File may be missing or already deleted, ignore error
        console.warn(`Could not delete file from disk: ${filePath}`, err);
      }
    }

    // 5. Record Audit Log
    await recordAuditLog(
      "UPDATE_NEWS_POST",
      `แก้ไขข่าวสารประชาสัมพันธ์สำเร็จ (ID: ${postId})`
    );

    // 6. Revalidate paths
    revalidatePath("/");
    revalidatePath("/admin/news");

    return { success: true };
  } catch (error) {
    console.error("Error updating news post:", error);
    const errorMsg = error instanceof Error ? error.message : "เกิดข้อผิดพลาดในการแก้ไขข่าวสาร";
    return { success: false, error: errorMsg };
  }
}

/**
 * Deletes a news post and all its images from the database and physically from the disk.
 */
export async function deleteNewsPost(postId: number) {
  const session = await getAdminSession();
  if (!session || session.role !== "admin") {
    throw new Error("Unauthorized access. Admin privileges required.");
  }

  try {
    // 1. Fetch images to delete their files from the disk
    const associatedImages = await db.query.newsImages.findMany({
      where: eq(newsImages.postId, postId),
    });

    const baseUploadDir = path.isAbsolute(env.UPLOAD_ROOT)
      ? env.UPLOAD_ROOT
      : path.join(process.cwd(), env.UPLOAD_ROOT);

    // 2. Perform DB deletion (cascades database news_images rows)
    await db.delete(newsPosts).where(eq(newsPosts.id, postId));

    // 3. Physically delete files from public-news folder
    for (const img of associatedImages) {
      const filePath = path.join(baseUploadDir, "public-news", img.storedName);
      try {
        await fs.unlink(filePath);
      } catch (err) {
        // File may be missing or already deleted, ignore error
        console.warn(`Could not delete file from disk: ${filePath}`, err);
      }
    }

    // 4. Record Audit Log
    await recordAuditLog(
      "DELETE_NEWS_POST",
      `ลบโพสต์ข่าวสารประชาสัมพันธ์สำเร็จ (ID: ${postId}) และรูปภาพจำนวน ${associatedImages.length} รูป`
    );

    // 5. Revalidate paths
    revalidatePath("/");
    revalidatePath("/admin/news");

    return { success: true };
  } catch (error) {
    console.error("Error deleting news post:", error);
    const errorMsg = error instanceof Error ? error.message : "เกิดข้อผิดพลาดในการลบข่าวสาร";
    return { success: false, error: errorMsg };
  }
}
