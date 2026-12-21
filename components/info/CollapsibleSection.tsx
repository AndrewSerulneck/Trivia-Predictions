"use client";

import { useState, type ReactNode } from "react";

// Phase 3 stub only: keeps today's two game lists working until Phase 4's games catalog replaces them.
// Delete this file then, unless Phase 6's FAQ accordion reuses it (docs/info-page-redesign-plan.md).

type CollapsibleSectionProps = {
  id: string;
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
};

export const CollapsibleSection = ({ id, eyebrow, title, subtitle, children }: CollapsibleSectionProps) => {
  const [open, setOpen] = useState(false);
  const panelId = `${id}-panel`;

  return (
    <div id={id} className="scroll-mt-20 rounded-2xl border border-white/[0.08] bg-white/[0.03]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="group flex w-full flex-col items-start gap-5 px-6 py-6 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-8 sm:py-7"
      >
        <span>
          <span className="mb-2 block text-caption font-black uppercase tracking-widest text-cyan-400">{eyebrow}</span>
          <span className="block text-2xl font-black leading-snug text-white sm:text-3xl">{title}</span>
          {subtitle ? <span className="mt-2 block text-base leading-relaxed text-slate-400 sm:text-lg">{subtitle}</span> : null}
        </span>
        <span className="flex flex-shrink-0 items-center gap-3 rounded-full border border-cyan-400/40 bg-cyan-400/10 py-2 pl-4 pr-2 text-cyan-300 transition-colors group-hover:bg-cyan-400/20">
          <span className="text-sm font-black uppercase tracking-wide">{open ? "Show less" : "Show more"}</span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              {open ? <path d="M5 12h14" /> : <path d="M12 5v14M5 12h14" />}
            </svg>
          </span>
        </span>
      </button>
      {open && (
        <div id={panelId} className="border-t border-white/[0.08] px-6 pb-10 pt-10 sm:px-8 sm:pt-12">
          {children}
        </div>
      )}
    </div>
  );
};
