"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
  Newspaper,
  Loader2,
  ArrowLeft,
  Globe,
} from "lucide-react";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";
import { Footer } from "@/components/shared/footer";
import { getNewsPosts } from "@/features/news/actions";

export default function NewsFeedPage() {
  const [dbPosts, setDbPosts] = useState<any[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  // Lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useEffect(() => {
    async function loadNews() {
      try {
        const res = await getNewsPosts();
        if (res.success && res.posts) {
          setDbPosts(res.posts);
        }
      } catch (err) {
        console.error("Failed to fetch news posts:", err);
      } finally {
        setLoadingPosts(false);
      }
    }
    loadNews();
  }, []);

  const openLightbox = (postImages: any[], initialIndex: number) => {
    const urls = postImages.map((img) => `/api/news-images/${img.storedName}`);
    setLightboxImages(urls);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  const handlePrevImage = () => {
    setLightboxIndex((prev) => (prev === 0 ? lightboxImages.length - 1 : prev - 1));
  };

  const handleNextImage = () => {
    setLightboxIndex((prev) => (prev === lightboxImages.length - 1 ? 0 : prev + 1));
  };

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
    <div className="relative min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 overflow-hidden font-sans font-prompt">
      {/* Background patterns */}
      <div className="pointer-events-none absolute inset-0 opacity-45 dpst-grid-pattern z-0" />
      <div className="pointer-events-none absolute -top-48 -left-36 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />
      <div className="pointer-events-none absolute -right-36 top-36 h-96 w-96 rounded-full bg-emerald-400/8 blur-3xl dark:bg-emerald-500/8" />

      {/* Header Navbar */}
      <Navbar />

      {/* Main Container */}
      <main className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-24 space-y-4">
        {/* Header Breadcrumbs & Title */}
        <div className="space-y-4">


          <div className="flex pb-6 justify-center">
            <h1 className="inline-flex items-center justify-center px-5 py-1 bg-[#0b52a7] dark:bg-[#0c5dc0] text-white text-xl sm:text-1xl font-bold rounded-full tracking-wide shadow-sm select-none font-prompt">
              ข่าวสารประชาสัมพันธ์
            </h1>
          </div>
        </div>

        {/* Timeline Posts Feed */}
        {loadingPosts ? (
          <div className="flex flex-col items-center justify-center py-32 border border-slate-200/50 dark:border-zinc-850 rounded-3xl bg-white/40 dark:bg-zinc-900/10 backdrop-blur-xs text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-xs font-semibold mt-3 text-slate-500 dark:text-zinc-450">กำลังโหลดข่าวสารและประกาศ...</p>
          </div>
        ) : dbPosts.length > 0 ? (
          <div className="space-y-8">
            {dbPosts.map((post) => (
              <article
                key={post.id}
                className="bg-white dark:bg-zinc-900/40 border border-slate-200/60 dark:border-zinc-850 rounded-3xl p-6 sm:p-8 shadow-md hover:shadow-lg transition-all duration-300 space-y-5"
              >
                {/* Post Header */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center font-bold text-sm text-white select-none shrink-0 ring-2 ring-indigo-500/10">
                    B
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">
                        โครงการ พสวท. โรงเรียนเบญจมราชูทิศ
                      </h4>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/40 dark:border-indigo-900/40 px-2 py-0.5 text-[9px] font-black text-indigo-700 dark:text-indigo-300">
                        แอดมิน
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold mt-0.5">
                      {formatThaiDate(post.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Post Content */}
                <ExpandableText text={post.content} />

                {/* Images Collage */}
                {post.images && post.images.length > 0 && (
                  <PostImagesCollage
                    images={post.images}
                    onImageClick={(idx) => openLightbox(post.images, idx)}
                  />
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-32 border border-slate-200/50 dark:border-zinc-850 rounded-3xl bg-white/40 dark:bg-zinc-900/10 backdrop-blur-xs text-center gap-2">
            <div className="p-3 bg-slate-100 dark:bg-zinc-900 text-slate-400 rounded-full">
              <Newspaper className="h-8 w-8" />
            </div>
            <p className="text-sm font-black text-slate-900 dark:text-white">ไม่พบข่าวสารประชาสัมพันธ์</p>
            <p className="text-xs text-slate-500 dark:text-zinc-500">กรุณาตรวจสอบรายละเอียดความเคลื่อนไหวอีกครั้งภายหลัง</p>
          </div>
        )}
      </main>

      <Footer />

      {/* Floating Action Button for social chat (Messenger & Facebook) */}
      <ContactFab />

      {/* Lightbox fullscreen viewer */}
      <Lightbox
        isOpen={lightboxOpen}
        images={lightboxImages}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
        onPrev={handlePrevImage}
        onNext={handleNextImage}
      />
    </div>
  );
}

// ==========================================
// Helper Components (Facebook-style Feed)
// ==========================================

function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const maxLength = 280;

  if (text.length <= maxLength) {
    return (
      <p className="text-slate-700 dark:text-zinc-350 text-sm leading-relaxed font-sans whitespace-pre-line">
        {text}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-slate-700 dark:text-zinc-350 text-sm leading-relaxed font-sans whitespace-pre-line">
        {expanded ? text : `${text.substring(0, maxLength)}...`}
      </p>
      <button
        onClick={() => setExpanded(!expanded)}
        className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer"
      >
        {expanded ? "แสดงน้อยลง" : "ดูเพิ่มเติม"}
      </button>
    </div>
  );
}

function PostImagesCollage({
  images,
  onImageClick,
}: {
  images: any[];
  onImageClick: (idx: number) => void;
}) {
  const count = images.length;
  if (count === 0) return null;

  if (count === 1) {
    return (
      <div
        onClick={() => onImageClick(0)}
        className="relative w-full rounded-2xl overflow-hidden cursor-pointer border border-slate-100 dark:border-zinc-800/80 bg-slate-100/50 dark:bg-zinc-900/30 flex items-center justify-center max-h-[550px]"
      >
        <img
          src={`/api/news-images/${images[0].storedName}`}
          alt="Post attachment"
          className="w-full h-auto max-h-[550px] object-contain hover:scale-[1.005] transition-transform duration-300"
        />
      </div>
    );
  }

  if (count === 2) {
    return (
      <div className="grid grid-cols-2 gap-2 rounded-2xl overflow-hidden border border-slate-100 dark:border-zinc-800/80 h-[220px] sm:h-[300px] lg:h-[340px]">
        {images.map((img, idx) => (
          <div
            key={img.storedName}
            onClick={() => onImageClick(idx)}
            className="relative cursor-pointer bg-slate-100 dark:bg-zinc-950 overflow-hidden h-full"
          >
            <img
              src={`/api/news-images/${img.storedName}`}
              alt="Post attachment"
              className="object-cover object-center w-full h-full hover:scale-102 transition-transform duration-300"
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2 rounded-2xl overflow-hidden border border-slate-100 dark:border-zinc-800/80 h-[260px] sm:h-[360px] lg:h-[400px]">
      {/* Left Side: 1 Large Image */}
      <div
        onClick={() => onImageClick(0)}
        className="col-span-2 cursor-pointer bg-slate-100 dark:bg-zinc-950 overflow-hidden h-full"
      >
        <img
          src={`/api/news-images/${images[0].storedName}`}
          alt="Post attachment"
          className="object-cover object-center w-full h-full hover:scale-102 transition-transform duration-300"
        />
      </div>
      {/* Right Side: 2 Small Images stacked */}
      <div className="col-span-1 grid grid-rows-2 gap-2 h-full">
        <div
          onClick={() => onImageClick(1)}
          className="relative cursor-pointer bg-slate-100 dark:bg-zinc-950 overflow-hidden h-full"
        >
          <img
            src={`/api/news-images/${images[1].storedName}`}
            alt="Post attachment"
            className="object-cover object-center w-full h-full hover:scale-102 transition-transform duration-300"
          />
        </div>
        <div
          onClick={() => onImageClick(2)}
          className="relative cursor-pointer bg-slate-100 dark:bg-zinc-950 overflow-hidden h-full group"
        >
          <img
            src={`/api/news-images/${images[2].storedName}`}
            alt="Post attachment"
            className="object-cover object-center w-full h-full hover:scale-102 transition-transform duration-300"
          />
          {count > 3 ? (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white font-black text-xs sm:text-sm group-hover:bg-black/55 transition-colors font-prompt">
              +{count - 3} รูปภาพ
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Lightbox({
  isOpen,
  images,
  currentIndex,
  onClose,
  onPrev,
  onNext,
}: {
  isOpen: boolean;
  images: string[];
  currentIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onPrev();
      if (e.key === "ArrowRight") onNext();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, onPrev, onNext]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center animate-in fade-in duration-200 cursor-zoom-out"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center text-white z-10 bg-gradient-to-b from-black/50 to-transparent"
      >
        <span className="text-xs font-bold font-prompt">
          รูปภาพที่ {currentIndex + 1} จาก {images.length}
        </span>
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-all"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {images.length > 1 && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            className="absolute left-4 p-3 rounded-full bg-white/5 hover:bg-white/15 text-white cursor-pointer z-10 transition-all select-none"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            className="absolute right-4 p-3 rounded-full bg-white/5 hover:bg-white/15 text-white cursor-pointer z-10 transition-all select-none"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl max-h-[80vh] px-4 flex items-center justify-center overflow-hidden cursor-default"
      >
        <img
          src={images[currentIndex]}
          alt={`Gallery image ${currentIndex}`}
          className="object-contain max-w-full max-h-[80vh] rounded-xl select-none animate-in zoom-in-95 duration-200"
        />
      </div>
    </div>
  );
}
