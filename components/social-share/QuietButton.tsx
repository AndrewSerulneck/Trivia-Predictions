"use client";

import type { ReactNode } from "react";

/** The second choice beside a main button: words only. `tone` is the screen it sits on; the share sheet is always dark. */
export const QuietButton = ({ onClick, disabled, tone = "dark", children }: { onClick: () => void; disabled?: boolean; tone?: "dark" | "theme"; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`tp-player-pressable inline-flex h-11 shrink-0 items-center justify-center gap-2 !border-0 !bg-transparent px-3 text-sm font-black transition disabled:opacity-50 ${
      tone === "theme" ? "text-ht-fg-soft hover:text-ht-fg-primary" : "text-slate-300 hover:text-white"
    }`}
  >
    {children}
  </button>
);
