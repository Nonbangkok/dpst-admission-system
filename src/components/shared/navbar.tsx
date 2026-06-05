"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 10) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "ข่าวสาร", href: "/news", activeOn: ["/news"] },
    { label: "การรับสมัคร", href: "/admission", activeOn: ["/admission", "/apply", "/status"] },
    { label: "ติดต่อ", href: "/contact", activeOn: ["/contact"] },
  ];

  const handleLinkClick = (href: string) => {
    setIsOpen(false);
    if (href.startsWith("/#") && pathname === "/") {
      const id = href.replace("/#", "");
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const isLinkActive = (item: typeof navLinks[number]) => {
    if (item.activeOn) {
      return item.activeOn.some((path) => pathname.startsWith(path));
    }
    return pathname === item.href;
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md shadow-sm border-b border-slate-200/50 dark:border-zinc-800/50 py-4"
          : "bg-transparent py-4"
      }`}
    >
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Logo Section */}
          <Link
            href="/"
            onClick={() => handleLinkClick("/")}
            className="flex items-center group transition-all duration-200 active:scale-[0.98]"
          >
            <div className="flex items-center gap-3">
              <img
                src="/dpste_logo.png"
                alt="DPST Royal & School Emblems"
                className="h-9 sm:h-12 w-auto object-contain transition-all duration-300 group-hover:opacity-85 group-hover:saturate-[0.65]"
              />
              <img
                src="/dpste.png"
                alt="DPST Logo Text"
                className="h-8 sm:h-10 w-auto object-contain transition-all duration-300 group-hover:opacity-85 group-hover:saturate-[0.65]"
              />
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((item) => {
              const active = isLinkActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => handleLinkClick(item.href)}
                  className={`text-base font-semibold tracking-wide transition-all duration-200 relative py-1.5 ${
                    active
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-slate-600 dark:text-zinc-300 hover:text-indigo-500 dark:hover:text-indigo-400"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-400 rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200/50 dark:border-zinc-800/50 text-slate-700 dark:text-zinc-300 transition-all active:scale-95"
            aria-label="Toggle navigation menu"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {isOpen && (
        <div className="md:hidden absolute top-full left-0 right-0 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-lg border-b border-slate-200/60 dark:border-zinc-800/60 shadow-lg py-4 px-6 animate-in slide-in-from-top-4 duration-200">
          <nav className="flex flex-col gap-4">
            {navLinks.map((item) => {
              const active = isLinkActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => handleLinkClick(item.href)}
                  className={`text-sm font-semibold py-2 px-3 rounded-xl transition-all ${
                    active
                      ? "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400"
                      : "text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900/50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
