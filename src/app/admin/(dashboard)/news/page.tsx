"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  getNewsPosts,
  createNewsPost,
  updateNewsPost,
  deleteNewsPost,
  NewsPostImageInput,
} from "@/features/news/actions";
import {
  Newspaper,
  Image as ImageIcon,
  Trash2,
  Edit2,
  Plus,
  Loader2,
  ArrowUp,
  ArrowDown,
  X,
  Globe,
  Calendar,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

interface UploadingFile {
  id: string;
  name: string;
  progress: number;
  error?: string;
}

export default function AdminNewsPage() {
  // State
  const [posts, setPosts] = useState<any[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<NewsPostImageInput[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editPostId, setEditPostId] = useState<number | null>(null);

  // Notifications
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch all posts on load
  const loadPosts = async () => {
    setLoadingPosts(true);
    const res = await getNewsPosts();
    if (res.success) {
      setPosts(res.posts || []);
    } else {
      showError(res.error || "เกิดข้อผิดพลาดในการโหลดข่าวสาร");
    }
    setLoadingPosts(false);
  };

  useEffect(() => {
    loadPosts();
  }, []);

  // Show status banners helper
  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg("");
    setTimeout(() => setSuccessMsg(""), 5000);
  };

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg("");
    setTimeout(() => setErrorMsg(""), 5000);
  };

  // Image Upload handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await uploadFileList(Array.from(files));
  };

  const uploadFileList = async (fileList: File[]) => {
    for (const file of fileList) {
      // Create temporary item for progress tracking
      const tempId = Math.random().toString(36).substring(7);
      const newUpload: UploadingFile = { id: tempId, name: file.name, progress: 10 };
      setUploadingFiles((prev) => [...prev, newUpload]);

      try {
        // Validate locally first
        const MAX_SIZE = 5 * 1024 * 1024;
        if (file.size > MAX_SIZE) {
          throw new Error("ขนาดไฟล์เกิน 5MB");
        }

        const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp"];
        if (!allowedTypes.includes(file.type)) {
          throw new Error("รองรับเฉพาะไฟล์รูปภาพเท่านั้น");
        }

        const formData = new FormData();
        formData.append("file", file);

        // Simulated progress steps
        const interval = setInterval(() => {
          setUploadingFiles((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, progress: Math.min(item.progress + 15, 80) } : item
            )
          );
        }, 100);

        const response = await fetch("/api/news/upload", {
          method: "POST",
          body: formData,
        });

        clearInterval(interval);

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "อัปโหลดไฟล์ล้มเหลว");
        }

        // Add to images state
        const uploadedImg: NewsPostImageInput = data.image;
        setImages((prev) => [...prev, uploadedImg]);

        // Remove from uploading files state
        setUploadingFiles((prev) => prev.filter((item) => item.id !== tempId));
      } catch (err: any) {
        setUploadingFiles((prev) =>
          prev.map((item) =>
            item.id === tempId ? { ...item, progress: 100, error: err.message } : item
          )
        );
        // Clean error display after a few seconds
        setTimeout(() => {
          setUploadingFiles((prev) => prev.filter((item) => item.id !== tempId));
        }, 4000);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await uploadFileList(Array.from(files));
    }
  };

  // Remove image from current list
  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Reorder images
  const moveImage = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === images.length - 1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const reordered = [...images];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;
    setImages(reordered);
  };

  // Submit news post form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      showError("กรุณากรอกข้อความข่าวสาร");
      return;
    }

    setIsSubmitting(true);

    try {
      if (editPostId) {
        // Edit Mode
        const res = await updateNewsPost(editPostId, content, images);
        if (res.success) {
          showSuccess("แก้ไขข่าวสารสำเร็จเรียบร้อยแล้ว");
          resetForm();
          await loadPosts();
        } else {
          showError(res.error || "เกิดข้อผิดพลาดในการแก้ไขข่าวสาร");
        }
      } else {
        // Create Mode
        const res = await createNewsPost(content, images);
        if (res.success) {
          showSuccess("เผยแพร่ข่าวสารเรียบร้อยแล้ว");
          resetForm();
          await loadPosts();
        } else {
          showError(res.error || "เกิดข้อผิดพลาดในการเผยแพร่ข่าวสาร");
        }
      }
    } catch (err: any) {
      showError("ไม่สามารถดำเนินการได้: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete post
  const handleDeletePost = async (postId: number) => {
    if (!confirm("คุณต้องการลบโพสต์ข่าวสารนี้ใช่หรือไม่? ไฟล์รูปภาพทั้งหมดในโพสต์นี้จะถูกลบอย่างถาวร")) {
      return;
    }

    try {
      const res = await deleteNewsPost(postId);
      if (res.success) {
        showSuccess("ลบข่าวสารเรียบร้อยแล้ว");
        await loadPosts();
        if (editPostId === postId) {
          resetForm();
        }
      } else {
        showError(res.error || "เกิดข้อผิดพลาดในการลบข่าวสาร");
      }
    } catch (err: any) {
      showError("ไม่สามารถลบข่าวสารได้: " + err.message);
    }
  };

  // Enter Edit mode
  const handleEditClick = (post: any) => {
    setEditPostId(post.id);
    setContent(post.content);
    // map DB images
    const mappedImages = post.images.map((img: any) => ({
      originalName: img.originalName,
      storedName: img.storedName,
      mimeType: img.mimeType,
      fileSize: img.fileSize,
    }));
    setImages(mappedImages);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cancel edit/Reset
  const resetForm = () => {
    setContent("");
    setImages([]);
    setUploadingFiles([]);
    setEditPostId(null);
  };

  // Format date for Thai layout
  const formatThaiDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("th-TH", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " น.";
  };

  return (
    <main className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 rounded-2xl text-white shadow-md shadow-indigo-600/18">
            <Newspaper className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              จัดการข่าวสารประชาสัมพันธ์
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              สร้างข่าว โพสต์ประกาศ และจัดการข่าวสารพร้อมรูปภาพหน้าแรกของเว็บไซต์
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 dark:border-indigo-950 dark:bg-indigo-950/20 px-3.5 py-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
          <Globe className="h-3 w-3" />
          อัปเดตหน้าหลักทันที
        </div>
      </div>

      {/* Notifications banner */}
      {successMsg && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 shadow-sm animate-in slide-in-from-top-2 duration-300">
          <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="text-sm font-semibold">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 shadow-sm animate-in slide-in-from-top-2 duration-300">
          <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="text-sm font-semibold">{errorMsg}</span>
        </div>
      )}

      {/* Composer Section */}
      <section className="bg-white dark:bg-zinc-900/60 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-900/3 dark:shadow-black/20">
        <h2 className="text-lg font-black text-slate-900 dark:text-white mb-6 flex items-center gap-2">
          {editPostId ? (
            <>
              <Edit2 className="h-5 w-5 text-indigo-500" />
              แก้ไขข่าวสารประชาสัมพันธ์
            </>
          ) : (
            <>
              <Plus className="h-5 w-5 text-indigo-500" />
              เขียนข่าวสารประชาสัมพันธ์ใหม่
            </>
          )}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Post Content */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
              เนื้อหาข่าวสาร / รายละเอียดประกาศ <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="กรอกข้อความรายละเอียดข่าวสารของคุณที่นี่... (รองรับการขึ้นบรรทัดใหม่)"
              rows={5}
              className="w-full rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/40 p-4 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-600 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 dark:focus:border-indigo-500 transition-all font-sans"
            />
          </div>

          {/* Multiple Image Uploader */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
              แนบรูปภาพข่าวสาร (รองรับได้หลายรูปภาพ)
            </label>

            {/* Drop Zone */}
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 hover:border-indigo-500/80 dark:border-zinc-800 dark:hover:border-indigo-500/50 rounded-2xl p-8 text-center bg-slate-50/20 dark:bg-zinc-950/20 hover:bg-slate-50/60 dark:hover:bg-zinc-950/40 cursor-pointer transition-all flex flex-col items-center justify-center gap-2 group"
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                multiple
                className="hidden"
              />
              <div className="p-3 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-full group-hover:scale-105 transition-transform duration-200">
                <ImageIcon className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-300 mt-1">
                คลิกเพื่อเลือกไฟล์ หรือลากและวางรูปภาพที่นี่
              </p>
              <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                รองรับไฟล์ PNG, JPG, JPEG, GIF, WEBP ขนาดไม่เกิน 5MB ต่อไฟล์
              </p>
            </div>

            {/* Upload Progress Tracker */}
            {uploadingFiles.length > 0 && (
              <div className="space-y-2 p-4 bg-slate-50 dark:bg-zinc-950/40 border border-slate-200/50 dark:border-zinc-800 rounded-2xl">
                <p className="text-[10px] font-bold text-slate-500 dark:text-zinc-400">กำลังอัปโหลดไฟล์...</p>
                {uploadingFiles.map((file) => (
                  <div key={file.id} className="space-y-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-semibold text-slate-700 dark:text-zinc-300 truncate max-w-[240px]">
                        {file.name}
                      </span>
                      {file.error ? (
                        <span className="font-bold text-rose-600 dark:text-rose-400">{file.error}</span>
                      ) : (
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">{file.progress}%</span>
                      )}
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          file.error ? "bg-rose-500" : "bg-indigo-600"
                        }`}
                        style={{ width: `${file.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Uploaded Images List & Order Controls */}
            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 pt-2">
                {images.map((img, idx) => (
                  <div
                    key={img.storedName}
                    className="group relative border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-slate-50 dark:bg-zinc-950 shadow-sm aspect-square flex flex-col justify-between"
                  >
                    {/* Render Image */}
                    <div className="relative flex-1 bg-slate-900 flex items-center justify-center overflow-hidden">
                      <img
                        src={`/api/news-images/${img.storedName}`}
                        alt={img.originalName}
                        className="object-cover w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[9px] font-bold text-white tracking-wider">
                        อันดับ {idx + 1}
                      </div>

                      {/* Remove Button */}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-rose-600 text-white shadow-sm opacity-0 group-hover:opacity-100 transition-opacity hover:bg-rose-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Ordering buttons */}
                    <div className="p-2 border-t border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-white dark:bg-zinc-900 gap-1.5 shrink-0">
                      <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-bold truncate max-w-[80px]">
                        {img.originalName}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, "up")}
                          className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, "down")}
                          className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-800">
            {editPostId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-950 font-bold text-xs cursor-pointer transition-all"
              >
                ยกเลิกการแก้ไข
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting || uploadingFiles.length > 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 dark:disabled:bg-indigo-900/60 text-white font-bold text-xs shadow-md shadow-indigo-600/15 cursor-pointer disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  กำลังบันทึก...
                </>
              ) : editPostId ? (
                "บันทึกการแก้ไขข่าวสาร"
              ) : (
                "เผยแพร่ประกาศข่าวสาร"
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Feed List Section */}
      <section className="space-y-6">
        <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Newspaper className="h-5 w-5 text-indigo-500" />
          ประวัติข่าวสารประชาสัมพันธ์ ({posts.length})
        </h2>

        {loadingPosts ? (
          <div className="flex flex-col items-center justify-center p-20 border border-slate-200/50 dark:border-zinc-800 rounded-3xl bg-white dark:bg-zinc-900/20 text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-xs font-semibold mt-3 text-slate-500 dark:text-zinc-400">กำลังโหลดรายการข่าวสาร...</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-20 border border-slate-200/50 dark:border-zinc-800 rounded-3xl bg-white dark:bg-zinc-900/20 text-center gap-2">
            <div className="p-3 bg-slate-50 dark:bg-zinc-950 text-slate-400 rounded-full">
              <Newspaper className="h-8 w-8" />
            </div>
            <p className="text-sm font-black text-slate-900 dark:text-white">ยังไม่มีข่าวสารประชาสัมพันธ์</p>
            <p className="text-xs text-slate-500 dark:text-zinc-500">เริ่มต้นเขียนข่าวสารใหม่ที่ฟอร์มด้านบนเพื่อเผยแพร่ข้อมูล</p>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <article
                key={post.id}
                className="bg-white dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row justify-between gap-6"
              >
                <div className="space-y-4 flex-1">
                  {/* Post Meta */}
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-400 dark:text-zinc-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatThaiDate(post.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-zinc-850 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-zinc-300">
                      ID: #{post.id}
                    </span>
                    {post.createdAt !== post.updatedAt && (
                      <span className="text-[10px] text-indigo-600 dark:text-indigo-400">
                        (แก้ไขแล้ว)
                      </span>
                    )}
                  </div>

                  {/* Post Content preview */}
                  <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed font-sans whitespace-pre-line">
                    {post.content}
                  </p>

                  {/* Images preview collage */}
                  {post.images && post.images.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      {post.images.map((img: any) => (
                        <div
                          key={img.storedName}
                          className="h-16 w-16 rounded-xl overflow-hidden border border-slate-100 dark:border-zinc-800 bg-slate-900 shrink-0"
                        >
                          <img
                            src={`/api/news-images/${img.storedName}`}
                            alt={img.originalName}
                            className="object-cover w-full h-full"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Post Actions */}
                <div className="flex md:flex-col justify-end md:justify-start gap-2.5 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-slate-100 dark:border-zinc-800">
                  <button
                    onClick={() => handleEditClick(post)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>แก้ไข</span>
                  </button>
                  <button
                    onClick={() => handleDeletePost(post.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 dark:text-rose-300 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบ</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
