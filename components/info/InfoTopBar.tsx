"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { JOIN_HREF, NAV_LINKS, SIGNUP_HREF } from "@/components/info/infoContent";

// /owner/* stays on the apex through the domain split, so Partner Login is always a plain relative anchor.
const MENU_ID = "info-menu";

/** Sticky top bar. One row on computers; on phones and tablets: logo, Partner Login and a menu button. */
export const InfoTopBar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.08] bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
        <Link href="/info" className="flex-shrink-0">
          <Image src="/brand/htc_logo_glow.svg" alt="Hightop Challenge" width={80} height={48} priority className="h-12 w-auto" />
        </Link>

        <nav aria-label="Main" className="ml-4 hidden items-center gap-6 text-sm font-semibold text-slate-300 lg:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition-colors hover:text-white">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-5 lg:flex">
          <Link href={JOIN_HREF} className="whitespace-nowrap text-sm font-semibold text-cyan-400 transition-colors hover:text-cyan-300">
            Play Hightop Challenge
          </Link>
          <a
            href="/owner/login"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/25 px-4 py-2 text-sm font-bold text-white transition-colors hover:border-white/50 hover:bg-white/10"
          >
            <LogIn aria-hidden className="h-4 w-4" />
            Partner Login
          </a>
          <a
            href={SIGNUP_HREF}
            className="whitespace-nowrap rounded-xl bg-cyan-400 px-4 py-2 text-sm font-black text-slate-950 transition-colors hover:bg-cyan-300"
          >
            Sign Up
          </a>
        </div>

        <a
          href="/owner/login"
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/30 px-3 text-footnote font-bold text-white transition-colors hover:bg-white/10 lg:hidden"
        >
          <LogIn aria-hidden className="h-4 w-4" />
          Partner Login
        </a>
        <button
          type="button"
          className="flex h-11 w-11 flex-col items-center justify-center gap-[5px] lg:hidden"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className={`block h-0.5 w-5 bg-white transition-transform ${menuOpen ? "translate-y-[7px] rotate-45" : ""}`} />
          <span className={`block h-0.5 w-5 bg-white transition-opacity ${menuOpen ? "opacity-0" : ""}`} />
          <span className={`block h-0.5 w-5 bg-white transition-transform ${menuOpen ? "-translate-y-[7px] -rotate-45" : ""}`} />
        </button>
      </div>

      {menuOpen && (
        <nav
          id={MENU_ID}
          aria-label="Menu"
          className="flex flex-col gap-5 border-t border-white/[0.08] bg-slate-950 px-5 py-6 text-base font-semibold lg:hidden"
        >
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} onClick={close} className="text-slate-300 hover:text-white">
              {link.label}
            </a>
          ))}
          <Link href={JOIN_HREF} onClick={close} className="text-slate-300 hover:text-white">
            Play Hightop Challenge
          </Link>
          <a href="/owner/login" onClick={close} className="text-slate-300 hover:text-white">
            Partner Login
          </a>
          <a
            href={SIGNUP_HREF}
            onClick={close}
            className="mt-2 inline-flex justify-center rounded-xl bg-cyan-400 px-4 py-3 text-base font-black text-slate-950 transition-colors hover:bg-cyan-300"
          >
            Get Your Venue Started
          </a>
        </nav>
      )}
    </header>
  );
};
