"use client";

import { BottomSheet } from "@/components/crowd-sourced/BottomSheet";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Asked once, before giving up a seat. */
export const LeaveSheet = ({
  title = "Leave this game?",
  open,
  busy,
  message,
  onLeave,
  onStay,
}: {
  title?: string;
  open: boolean;
  busy: boolean;
  message: string | null;
  onLeave: () => void;
  onStay: () => void;
}) =>
  open ? (
    <BottomSheet id="crowd-sourced-leave" title={title} onClose={onStay}>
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
    </BottomSheet>
  ) : null;
