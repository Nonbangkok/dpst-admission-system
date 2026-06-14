"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookOpen,
  Users,
  Award,
  Calendar,
  ArrowRight,
  ChevronRight,
  Loader2,
  FileText,
  ClipboardList,
  Newspaper,
} from "lucide-react";
import { Navbar } from "@/components/shared/navbar";
import { ContactFab } from "@/components/shared/contact-fab";
import { Footer } from "@/components/shared/footer";
import { getNewsPosts, type NewsPost } from "@/features/news/actions";

export default function WebsiteHomePage() {
  const [dbPosts, setDbPosts] = useState<NewsPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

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

  const newsItems = [
    {
      date: "15 พ.ค. 2026",
      title: "ประกาศเกณฑ์การรับสมัครนักเรียนเข้าโครงการ พสวท. ปีการศึกษา 2569",
      category: "ประกาศรับสมัคร",
    },
    {
      date: "12 พ.ค. 2026",
      title: "ปฏิทินกิจกรรมการสมัครสอบคัดเลือกและการจัดอันดับประจำปี",
      category: "กำหนดการ",
    },
    {
      date: "08 พ.ค. 2026",
      title: "คำแนะนำการอัปโหลดไฟล์เอกสารหลักฐานประกอบการสมัคร",
      category: "คู่มือผู้สมัคร",
    },
  ];

  const pinnedPost = dbPosts.find((p) => p.isPinned);
  const regularPosts = dbPosts.filter((p) => !p.isPinned);

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 font-prompt">
      <Navbar />

      {/* ===== HERO SECTION ===== */}
      <section className="relative bg-[#0b52a7] overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(255,255,255,.15) 40px, rgba(255,255,255,.15) 41px), repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(255,255,255,.15) 40px, rgba(255,255,255,.15) 41px)"}} />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 sm:pt-36 sm:pb-28">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 border border-white/30 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-widest text-white/90 uppercase">
                ศูนย์โครงการ พสวท. &nbsp;·&nbsp; โรงเรียนเบญจมราชูทิศ
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight tracking-tight">
                โครงการพัฒนาและส่งเสริม<br />
                ผู้มีความสามารถพิเศษ<br />
                <span className="text-yellow-300">ทางวิทยาศาสตร์และเทคโนโลยี</span>
              </h1>

              <p className="text-white/80 text-base sm:text-lg max-w-xl leading-relaxed">
                โครงการ พสวท. ระดับมัธยมศึกษาตอนปลาย โรงเรียนเบญจมราชูทิศ
                บ่มเพาะนักวิจัยและนวัตกรแห่งอนาคต ด้วยหลักสูตรวิทยาศาสตร์เข้มข้น
                และทุนการศึกษาต่อเนื่องถึงระดับปริญญาเอก
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href="/admission"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-yellow-400 hover:bg-yellow-300 text-[#0b3a7a] font-bold text-sm sm:text-base transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  สมัครเข้าร่วมโครงการ
                </Link>
                <a
                  href="#about"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 border border-white/40 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm sm:text-base transition-colors"
                >
                  รายละเอียดโครงการ
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white dark:bg-zinc-900 border-l-4 border-yellow-400 shadow-xl">
                <div className="bg-[#08407f] px-6 py-4">
                  <h3 className="text-sm font-bold text-white tracking-wide uppercase">กำหนดการสมัครปีการศึกษา 2569</h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                  <div className="flex gap-4 px-6 py-4">
                    <Calendar className="h-5 w-5 text-[#0b52a7] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">รับสมัครออนไลน์</p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">เปิดรับตามประกาศอย่างเป็นทางการ</p>
                    </div>
                  </div>
                  <div className="flex gap-4 px-6 py-4">
                    <BookOpen className="h-5 w-5 text-[#0b52a7] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">ประกาศรายชื่อผู้สอบผ่านรอบแรก</p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">ติดตามประกาศผ่านระบบข่าวสาร</p>
                    </div>
                  </div>
                  <div className="flex gap-4 px-6 py-4">
                    <Award className="h-5 w-5 text-[#0b52a7] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">ประกาศผลการจัดอันดับ</p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">จัดลำดับตามเกณฑ์ Tie-break ของโครงการ</p>
                    </div>
                  </div>
                  <div className="px-6 py-4 bg-slate-50 dark:bg-zinc-800/50">
                    <Link
                      href="/status"
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0b52a7] dark:text-blue-400 hover:underline"
                    >
                      <ClipboardList className="h-4 w-4" />
                      ตรวจสอบสถานะการสมัคร
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative h-10 bg-white dark:bg-zinc-950" style={{clipPath: "polygon(0 100%, 100% 100%, 100% 0)"}} />
      </section>

      {/* ===== ABOUT SECTION ===== */}
      <section id="about" className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-zinc-900/40">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="flex items-center justify-center gap-3">
              <div className="h-px flex-1 bg-[#0b52a7]/20 dark:bg-blue-800/40 max-w-20" />
              <span className="text-xs font-bold tracking-widest text-[#0b52a7] dark:text-blue-400 uppercase">เกี่ยวกับโครงการ</span>
              <div className="h-px flex-1 bg-[#0b52a7]/20 dark:bg-blue-800/40 max-w-20" />
            </div>
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">โครงการ พสวท.</h2>
            <p className="text-slate-600 dark:text-zinc-400 text-sm leading-relaxed">
              โครงการพัฒนาและส่งเสริมผู้มีความสามารถพิเศษทางวิทยาศาสตร์และเทคโนโลยี (พสวท.)
              บ่มเพาะเยาวชนเพื่อสร้างผลงานวิจัย ค้นพบองค์ความรู้ใหม่ และขับเคลื่อนประเทศด้วยวิทยาศาสตร์เข้มข้น
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: <BookOpen className="h-6 w-6" />,
                title: "หลักสูตรพิเศษเข้มข้น",
                desc: "เรียนรู้วิทยาศาสตร์ คณิตศาสตร์ และเทคโนโลยีเกินหลักสูตรปกติ มุ่งเน้นการปฏิบัติจริงในห้องแล็บมาตรฐานสูง",
              },
              {
                icon: <Users className="h-6 w-6" />,
                title: "อาจารย์ที่ปรึกษาวิจัย",
                desc: "นักเรียนทำโครงงานวิทยาศาสตร์ร่วมกับอาจารย์มหาวิทยาลัยและนักวิจัยชั้นนำ ฝึกกระบวนการคิดวิเคราะห์ระดับสูง",
              },
              {
                icon: <Award className="h-6 w-6" />,
                title: "ทุนการศึกษาต่อเนื่อง",
                desc: "รับทุนสนับสนุนตั้งแต่ระดับมัธยมถึงปริญญาเอก พร้อมโอกาสทัศนศึกษาและแลกเปลี่ยนความรู้ระดับนานาชาติ",
              },
            ].map((item, i) => (
              <div
                key={i}
                className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 border-l-4 border-l-[#0b52a7] p-6 space-y-3 shadow-sm"
              >
                <div className="text-[#0b52a7] dark:text-blue-400">{item.icon}</div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== NEWS SECTION ===== */}
      <section id="news" className="py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-zinc-950">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b-2 border-[#0b52a7] dark:border-blue-700">
            <div>
              <span className="text-xs font-bold tracking-widest text-[#0b52a7] dark:text-blue-400 uppercase">ข่าวสารล่าสุด</span>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1">ข่าวสารและประชาสัมพันธ์</h2>
            </div>
            <Link
              href="/news"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0b52a7] dark:text-blue-400 hover:underline shrink-0"
            >
              ดูข่าวสารทั้งหมด
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loadingPosts ? (
            <div className="flex flex-col items-center justify-center py-20 border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-[#0b52a7]" />
              <p className="text-xs font-semibold mt-3 text-slate-500 dark:text-zinc-500">กำลังโหลดข่าวสาร...</p>
            </div>
          ) : dbPosts.length > 0 ? (
            <div className="space-y-6">
              {/* Pinned post — large card */}
              {pinnedPost && (
                <Link href={`/news/${pinnedPost.id}`} className="block">
                  <HomeNewsCard post={pinnedPost} large />
                </Link>
              )}

              {/* Regular posts — grid */}
              {regularPosts.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {regularPosts.slice(0, 3).map((post) => (
                    <Link key={post.id} href={`/news/${post.id}`} className="block">
                      <HomeNewsCard post={post} />
                    </Link>
                  ))}
                </div>
              )}

              <div className="text-center pt-2">
                <Link
                  href="/news"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 border-2 border-[#0b52a7] text-[#0b52a7] dark:text-blue-400 dark:border-blue-600 font-bold text-sm hover:bg-[#0b52a7] hover:text-white transition-colors"
                >
                  ดูข่าวสารทั้งหมด
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : (
            /* Static fallback */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {newsItems.map((item, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 dark:border-zinc-700 border-l-4 border-l-[#0b52a7] bg-white dark:bg-zinc-900 flex h-40 shadow-sm"
                >
                  <div className="w-40 shrink-0 bg-[#0b52a7] flex items-center justify-center">
                    <Newspaper className="h-10 w-10 text-white/40" />
                  </div>
                  <div className="p-4 flex flex-col justify-center gap-2 min-w-0">
                    <span className="inline-block bg-[#0b52a7] text-white text-[10px] font-bold px-2 py-0.5 w-fit uppercase tracking-wide">
                      {item.category}
                    </span>
                    <p className="text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">{item.title}</p>
                    <p className="text-sm text-slate-400 dark:text-zinc-500">{item.date}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <Footer />
      <ContactFab />
    </div>
  );
}

function HomeNewsCard({ post, large = false }: { post: NewsPost; large?: boolean }) {
  const firstImage = post.images?.[0];
  const formattedDate = new Date(post.publishedAt).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  if (large) {
    return (
      <div className="border border-slate-200 dark:border-zinc-700 border-l-4 border-l-yellow-400 overflow-hidden bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md transition-shadow flex h-[220px]">
        <div className="w-64 sm:w-80 shrink-0 bg-[#0b52a7] flex items-center justify-center">
          {firstImage ? (
            <img src={`/api/news-images/${firstImage.storedName}`} alt={post.title} className="w-full h-full object-cover" />
          ) : (
            <Newspaper className="h-14 w-14 text-white/40" />
          )}
        </div>
        <div className="p-7 flex flex-col justify-center gap-3">
          <span className="inline-block bg-[#0b52a7] text-white text-xs font-bold px-3 py-1 w-fit uppercase tracking-wide">
            {post.newsType}
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">{post.title}</h2>
          <p className="text-sm text-slate-400 dark:text-zinc-500">{formattedDate}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-slate-200 dark:border-zinc-700 border-l-4 border-l-[#0b52a7] overflow-hidden bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md transition-shadow flex h-40">
      <div className="w-40 shrink-0 bg-[#0b52a7] flex items-center justify-center">
        {firstImage ? (
          <img src={`/api/news-images/${firstImage.storedName}`} alt={post.title} className="w-full h-full object-cover" />
        ) : (
          <Newspaper className="h-10 w-10 text-white/40" />
        )}
      </div>
      <div className="p-4 flex flex-col justify-center gap-2 min-w-0">
        <span className="inline-block bg-[#0b52a7] text-white text-[10px] font-bold px-2 py-0.5 w-fit uppercase tracking-wide">
          {post.newsType}
        </span>
        <p className="text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">{post.title}</p>
        <p className="text-sm text-slate-400 dark:text-zinc-500">{formattedDate}</p>
      </div>
    </div>
  );
}
