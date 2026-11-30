"use client";

import { useEffect } from "react";
import { useNativeBackHandler } from "@/components/navigation/nativeBackButton";
import { setScrollLock } from "@/lib/scrollLock";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;
const SCROLL_LOCK_ID = "crowd-sourced-leave";

/** Asked once, before giving up a seat. Same shell as the Squares sheet: scrim, Escape, Android Back. */
export const LeaveSheet = ({
  open,
  busy,
  message,
  onLeave,
  onStay,
}: {
  open: boolean;
  busy: boolean;
  message: string | null;
  onLeave: () => void;
  onStay: () => void;
}) => {
  useEffect(() => {
    setScrollLock(SCROLL_LOCK_ID, open, "modal");
    return () => setScrollLock(SCROLL_LOCK_ID, false);
  }, [open]);

  useNativeBackHandler("overlay", open ? onStay : null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onStay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onStay]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1200]" data-tp-scroll-lock="active">
      <div aria-hidden="true" onClick={onStay} className="absolute inset-0 bg-black/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crowd-sourced-leave-title"
        className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md space-y-3 rounded-t-3xl bg-slate-900 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-slate-50"
      >
        <h2 id="crowd-sourced-leave-title" className="text-[22px] font-black">
          Leave this game?
        </h2>
        {message ? (
          <p role="alert" className="text-[15px] font-bold text-slate-200">
            {message}
          </p>
        ) : null}
        <button
          type="button"
          disabled={busy}
          aria-busy={busy}
          onClick={onLeave}
          className="tp-player-hit-target tp-player-pressable min-h-[52px] w-full !rounded-2xl !border-0 bg-rose-600 px-4 text-[17px] !font-black text-white disabled:opacity-60"
        >
          Leave
        </button>
        <button
          type="button"
          autoFocus
          onClick={onStay}
          className={`tp-player-hit-target tp-player-pressable min-h-[52px] w-full px-4 text-[17px] !font-black ${THEME.secondary}`}
        >
          Stay
        </button>
      </div>
    </div>
  );
};
