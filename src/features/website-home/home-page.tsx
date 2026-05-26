"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  BookOpen,
  Users,
  Award,
  Calendar,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  GraduationCap,
  ChevronRight,
  FileSpreadsheet,
  ChevronLeft,
  X,
  Newspaper,
  Loader2,
} from "lucide-react";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";
import { Footer } from "@/components/shared/footer";
import { SectionHeading } from "@/components/common/section-heading";
import formStyles from "@/styles/form.module.css";
import { getNewsPosts } from "@/features/news/actions";

export default function WebsiteHomePage() {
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
        if (res.success && res.posts && res.posts.length > 0) {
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
    });
  };

  const newsItems = [
    {
      date: "15 พ.ค. 2026",
      title: "ประกาศเกณฑ์การรับสมัครนักเรียนเข้าโครงการ พสวท. ปีการศึกษา 2569",
      description: "ตรวจสอบคุณสมบัติผู้สมัคร ลำดับประกาศสอบ และเกรดเฉลี่ยสะสมขั้นต่ำสำหรับการเข้าคัดเลือก",
      category: "ประกาศรับสมัคร",
      badgeColor: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
    },
    {
      date: "12 พ.ค. 2026",
      title: "ปฏิทินกิจกรรมการสมัครสอบคัดเลือกและการจัดอันดับประจำปี",
      description: "เช็คกำหนดการกรอกใบสมัครออนไลน์ วันประกาศผลสอบรอบแรก และวันจัดอันดับเข้าศึกษาต่อ",
      category: "กำหนดการ",
      badgeColor: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    },
    {
      date: "08 พ.ค. 2026",
      title: "คำแนะนำการอัปโหลดไฟล์เอกสารหลักฐานประกอบการสมัคร",
      description: "แนวทางสแกนไฟล์ ปพ.1 (ด้านหน้า-ด้านหลัง) และการเตรียมเอกสารรูปถ่ายให้ถูกต้องตามเกณฑ์ระบบ",
      category: "คู่มือผู้สมัคร",
      badgeColor: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    },
  ];


  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 overflow-hidden font-sans font-prompt">
      {/* Background patterns */}
      <div className="pointer-events-none absolute inset-0 opacity-45 dpst-grid-pattern z-0" />
      <div className="pointer-events-none absolute -top-48 -left-36 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />
      <div className="pointer-events-none absolute -right-36 top-36 h-96 w-96 rounded-full bg-emerald-400/8 blur-3xl dark:bg-emerald-500/8" />

      {/* Shared Header Navbar */}
      <Navbar />

      {/* Hero Section */}
      <section className="relative z-10 pt-32 pb-20 sm:pt-40 sm:pb-24 lg:pt-44 lg:pb-32 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/70 bg-indigo-50/50 dark:border-indigo-900/40 dark:bg-indigo-950/20 px-4 py-1.5 text-xs font-black tracking-wider text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              พสวท. สู่ความเป็นเลิศ · โรงเรียนเบญจมราชูทิศ
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
              พัฒนาและส่งเสริม <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-indigo-400 dark:from-indigo-400 dark:to-indigo-300">
                ผู้มีความสามารถพิเศษ
              </span> <br />
              ทางวิทยาศาสตร์และเทคโนโลยี
            </h1>

            <p className="text-slate-600 dark:text-zinc-400 text-base sm:text-lg max-w-xl leading-relaxed">
              ระดับมัธยมศึกษาตอนปลาย ศูนย์โรงเรียนเบญจมราชูทิศ บ่มเพาะนักวิจัยและนวัตกรแห่งอนาคต ด้วยหลักสูตรเข้มข้น ทุนการศึกษาเต็มจำนวน และสิ่งอำนวยความสะดวกการเรียนรู้มาตรฐานสากล
            </p>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link
                href="/admission"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm sm:text-base shadow-lg hover:shadow-indigo-500/18 dark:shadow-none hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                เข้าสู่ระบบรับสมัครออนไลน์
                <ArrowRight className="h-4 sm:h-5 w-4 sm:w-5" />
              </Link>
              <a
                href="#about"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-850/80 text-slate-700 dark:text-zinc-300 font-bold text-sm sm:text-base hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                แนะนำโครงการเรียน
              </a>
            </div>
          </div>

          {/* Hero Premium Illustration / Card */}
          <div className="lg:col-span-5 relative flex justify-center animate-in fade-in zoom-in-95 duration-500">
            <div className="w-full max-w-sm rounded-[32px] border border-slate-200/60 dark:border-zinc-800 bg-white/78 dark:bg-zinc-900/62 backdrop-blur-xl p-6 sm:p-8 shadow-xl shadow-slate-900/5 dark:shadow-black/35 relative">
              <div className="absolute -top-6 -right-6 h-12 w-12 rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/50 dark:border-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <GraduationCap className="h-6 w-6" />
              </div>

              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white mb-2">กำหนดการสมัคร 2569</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">รายละเอียดสำคัญสำหรับผู้สนใจเข้าคัดเลือกโครงการพิเศษ</p>
                </div>

                <div className="space-y-4">
                  <div className="flex gap-3">
                    <Calendar className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">รับสมัครออนไลน์</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">วันนี้ - ปิดตามระบบกำหนด</p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <BookOpen className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">ประกาศรายชื่อผู้สอบผ่านรอบแรก</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">โปรดติดตามประกาศผ่านหน้าข่าวสาร</p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Award className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">ประมวลผลอันดับสิทธิ์เข้าศึกษาต่อ</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">จัดตามกฎการ Tie-break ของโครงการ</p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200/60 dark:border-zinc-800 pt-4 text-center">
                  <Link
                    href="/status"
                    className="inline-flex items-center gap-1.5 text-xs font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
                  >
                    ติดตามและตรวจสอบสถานะการสมัคร
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="relative z-10 py-20 bg-white/50 dark:bg-zinc-900/25 border-y border-slate-200/50 dark:border-zinc-800/50 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-14">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">เกี่ยวกับโครงการ พสวท.</h2>
            <p className="text-slate-600 dark:text-zinc-400 text-sm mt-3 leading-relaxed">
              โครงการพัฒนาและส่งเสริมผู้มีความสามารถพิเศษทางวิทยาศาสตร์และเทคโนโลยี (พสวท.) บ่มเพาะเยาวชนเพื่อสร้างผลงานวิจัย ค้นพบองค์ความรู้ใหม่ และขับเคลื่อนประเทศด้วยวิทยาศาสตร์เข้มข้น
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="p-6 rounded-3xl border border-slate-200/50 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-sm space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">หลักสูตรพิเศษเข้มข้น</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                เรียนรู้เนื้อหาทางวิทยาศาสตร์ คณิตศาสตร์ และเทคโนโลยี เกินหลักสูตรปกติ มุ่งเน้นการลงมือปฏิบัติจริงในห้องแล็บที่ทันสมัย
              </p>
            </div>

            <div className="p-6 rounded-3xl border border-slate-200/50 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-sm space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">อาจารย์ที่ปรึกษาวิจัย</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                นักเรียนทำโครงงานวิทยาศาสตร์ร่วมกับอาจารย์มหาวิทยาลัยและนักวิจัยชั้นนำ เพื่อฝึกฝนกระบวนการคิดวิเคราะห์ระดับสูง
              </p>
            </div>

            <div className="p-6 rounded-3xl border border-slate-200/50 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-sm space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <Award className="h-6 w-6" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">สิทธิประโยชน์ทุนการศึกษา</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                ได้รับทุนสนับสนุนค่าธรรมเนียมการศึกษา อุปกรณ์การเรียน โอกาสทัศนศึกษาต่างประเทศ และศึกษาต่อถึงระดับปริญญาเอก
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* News Section */}
      <section id="news" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200/50 dark:border-zinc-800 pb-6">
          <div>
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">ข่าวสารประชาสัมพันธ์</h2>
            <p className="text-slate-600 dark:text-zinc-400 text-sm mt-1.5">ข่าวสารอัปเดต ประกาศ และปฏิทินกิจกรรมการคัดเลือก</p>
          </div>
          <Link
            href="/news"
            className="inline-flex items-center gap-1.5 text-sm font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 shrink-0"
          >
            ดูข่าวสารทั้งหมด
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingPosts ? (
          <div className="flex flex-col items-center justify-center py-20 border border-slate-200/50 dark:border-zinc-850 rounded-3xl bg-white/40 dark:bg-zinc-900/10 backdrop-blur-xs text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-xs font-semibold mt-3 text-slate-500 dark:text-zinc-450">กำลังโหลดข่าวสาร...</p>
          </div>
        ) : dbPosts.length > 0 ? (
          <div className="space-y-8">
            {dbPosts.slice(0, 3).map((post) => (
              <article
                key={post.id}
                className="bg-white dark:bg-zinc-900/40 border border-slate-200/60 dark:border-zinc-850 rounded-3xl p-6 sm:p-8 shadow-sm hover:shadow-md transition-all duration-300 space-y-4"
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

                {/* Post Text */}
                <ExpandableText text={post.content} />

                {/* Post Images collage */}
                {post.images && post.images.length > 0 && (
                  <PostImagesCollage
                    images={post.images}
                    onImageClick={(idx) => openLightbox(post.images, idx)}
                  />
                )}
              </article>
            ))}

            {dbPosts.length > 3 && (
              <div className="text-center pt-4">
                <Link
                  href="/news"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-850/80 text-slate-700 dark:text-zinc-300 font-bold text-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  ดูประกาศข่าวสารทั้งหมด
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        ) : (
          /* Static Fallback when database has no news yet */
          <div className="grid md:grid-cols-3 gap-8">
            {newsItems.map((item, idx) => (
              <article
                key={idx}
                className="group rounded-3xl border border-slate-200/60 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
              >
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${item.badgeColor}`}>
                      {item.category}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold">{item.date}</span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors duration-200 line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>


      {/* Footer Section */}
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
// News Helper Components (Facebook-style Feed)
// ==========================================

function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const maxLength = 280;

  if (text.length <= maxLength) {
    return (
      <p className="text-slate-700 dark:text-zinc-300 text-sm leading-relaxed font-sans whitespace-pre-line">
        {text}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-slate-700 dark:text-zinc-300 text-sm leading-relaxed font-sans whitespace-pre-line">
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

