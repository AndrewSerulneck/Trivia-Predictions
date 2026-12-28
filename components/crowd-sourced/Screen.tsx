"use client";

import type { ReactNode } from "react";
import { ReportButton } from "@/components/crowd-sourced/ReportSheet";
import { HowToPlayButton, useHowToPlay } from "@/components/crowd-sourced/tutorial/HowToPlay";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/**
 * Every Crowd Sourced screen before the game: Back, the name, "How to play", then the screen. Back goes to the venue
 * unless told otherwise.
 */
export const Screen = ({ onBack, onReport, children }: { onBack?: () => void; onReport?: () => void; children: ReactNode }) => {
  const rules = useHowToPlay();
  return (
    <div
      className={`mx-auto flex h-[100dvh] w-full max-w-md flex-col gap-3 overflow-y-auto px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-[max(env(safe-area-inset-top),12px)] text-slate-50 min-[380px]:px-4 ${THEME.pageBg}`}
    >
      <header className="flex min-h-[44px] shrink-0 items-center gap-1.5 min-[340px]:gap-3">
        <ExitBackButton onExit={onBack} venueHomeFallback />
        <span className="min-w-0 flex-1 truncate text-[14px] font-black min-[340px]:text-[18px]">Crowd Sourced</span>
        {onReport ? (
          <div className="-mr-2 flex shrink-0">
            <ReportButton onClick={onReport} />
            <HowToPlayButton icon onClick={rules.show} />
          </div>
        ) : (
          <HowToPlayButton onClick={rules.show} />
        )}
      </header>
      {children}
      {rules.sheet}
    </div>
  );
};

/** What went wrong, or that the connection is gone. Always in the page, so a screen reader hears the change. */
export const Notice = ({ children }: { children: ReactNode }) => (
  <p role="status" className="shrink-0 text-center text-[15px] font-bold text-slate-200 empty:sr-only group-data-[typing]/frame:order-2">
    {children}
  </p>
);

export const PrimaryButton = ({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick?: () => void }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`tp-player-hit-target tp-player-pressable min-h-[54px] w-full shrink-0 px-4 py-2 text-[18px] !font-black ${disabled ? THEME.inactive : THEME.primary}`}
  >
    {children}
  </button>
);

/** One setting that is on or off, the whole row a tap target. */
export const Switch = ({ label, on, disabled, onChange }: { label: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    disabled={disabled}
    onClick={() => onChange(!on)}
    className="tp-player-hit-target flex min-h-[48px] w-full shrink-0 items-center justify-between gap-3 px-1 text-[16px] font-extrabold text-slate-50"
  >
    {label}
    <span aria-hidden="true" className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-lime-300" : "bg-slate-700"}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-slate-950 transition-[left] ${on ? "left-6" : "left-1"}`} />
    </span>
  </button>
);
