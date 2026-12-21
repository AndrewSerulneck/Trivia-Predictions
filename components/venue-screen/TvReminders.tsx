"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LightStreak, OneShotShine } from "@/components/venue-screen/fx/MomentOverlays";
import { useFxMoment } from "@/components/venue-screen/fx/useFx";
import { TV_MENU_TILES } from "@/components/venue-screen/TvMenu";
import { TvRemoteRing } from "@/components/venue-screen/TvRemoteRing";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import type { TvPopup, TvSwitchCard as SwitchCard } from "@/lib/tvReminders";
import type { TvWaitingGame } from "@/lib/tvView";
import { SCREEN_COLORS, SCREEN_EASE, SCREEN_FOCUS_RING } from "@/lib/venueScreenBrand";
import { clockTime, formatPregameCountdown } from "@/lib/venueScreenIdleLine";

// The reminder pop-up, its corner countdown and the 15-minute title card (docs/tv-remote-control-plan.md Phase 6,
// mockup frames 4–6), drawn in the mockups' 1920×1080 design pixels. Presentational: when they show is
// lib/tvReminders.ts. Drop in once, one glow and one shine (claimed through useFxMoment); nothing loops.

const countdown = (startsAt: string, nowMs: number): string =>
  formatPregameCountdown(Math.ceil((Date.parse(startsAt) - nowMs) / 1_000));

const Wordmark = ({ size }: { size: number }) => (
  <div
    className="whitespace-nowrap font-black"
    style={{
      fontSize: size,
      letterSpacing: "-0.045em",
      lineHeight: 0.94,
      // Gradient text paints only inside its own box: pad it so nothing is clipped.
      padding: "0 0.06em 0.22em",
      marginBottom: "-0.22em",
      backgroundImage: `linear-gradient(100deg, #ffffff 0%, ${SCREEN_COLORS.cyan400} 46%, ${SCREEN_COLORS.amber400} 100%)`,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
    }}
  >
    LIVE TRIVIA
  </div>
);

const POPUP_LOOKS = {
  "live-trivia": { border: SCREEN_COLORS.cyan300, from: "#0b1f3d", to: "#1a1147", glow: "rgba(34,211,238,0.55)" },
  "category-blitz": { border: SCREEN_COLORS.fuchsia300, from: "#2a0f3d", to: "#1b0b2e", glow: "rgba(232,121,249,0.55)" },
  snatchphrase: { border: SCREEN_COLORS.amber300, from: "#1e1b4b", to: "#0f0f2e", glow: "rgba(251,191,36,0.45)" },
} as const;

const GAME_NAMES: Record<TvWaitingGame, string> = {
  "category-blitz": "Category Blitz",
  snatchphrase: SNATCHPHRASE_NAME,
};

/** D16: the button in plain words, beside the remote's ring with its middle button lit. */
const PressMiddle = ({ action }: { action: string }) => (
  <div
    className="flex items-center rounded-full font-black"
    style={{ ...SCREEN_FOCUS_RING, gap: 22, height: 156, padding: "0 48px 0 22px", fontSize: 46, lineHeight: 1.1 }}
  >
    <TvRemoteRing size={104} />
    <div>
      Press the middle button
      <div className="font-extrabold" style={{ fontSize: 34, color: "#cbd5e1", marginTop: 6 }}>
        {action}
      </div>
    </div>
  </div>
);

const PopupCard = ({ popup, nowMs }: { popup: TvPopup; nowMs: number }) => {
  const reduceMotion = Boolean(useReducedMotion());
  const landed = useFxMoment(`popup:${popup.key}`);
  const look = POPUP_LOOKS[popup.kind === "game" ? popup.game : "live-trivia"];
  const away = reduceMotion ? { opacity: 0 } : { opacity: 0, y: -300 };
  return (
    <motion.div
      className="absolute inset-x-0 flex justify-center text-white"
      style={{ top: 54 }}
      initial={away}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: SCREEN_EASE } }}
      exit={{ ...away, transition: { duration: 0.4, ease: SCREEN_EASE } }}
    >
      <div className="relative">
        {landed && !reduceMotion ? (
          <motion.div
            aria-hidden
            className="absolute inset-0"
            style={{ borderRadius: 44, boxShadow: `0 0 120px 30px ${look.glow}` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 1.2, delay: 0.5, ease: "easeInOut" }}
          />
        ) : null}
        <div
          role="status"
          data-testid="tv-popup"
          data-popup={popup.kind === "game" ? popup.game : "live-trivia"}
          className="relative flex items-center overflow-hidden whitespace-nowrap"
          style={{
            height: 220,
            gap: 56,
            padding: "0 48px 0 60px",
            borderRadius: 44,
            border: `4px solid ${look.border}`,
            background: `linear-gradient(135deg, ${look.from}, ${look.to})`,
            boxShadow: `0 0 70px ${look.glow}, 0 30px 70px rgba(0,0,0,0.6)`,
          }}
        >
          {popup.kind === "game" ? (
            <>
              <svg
                viewBox="0 0 24 24"
                width={96}
                height={96}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: -34 }}
                aria-hidden
              >
                {TV_MENU_TILES[popup.game].icon}
              </svg>
              <div className="font-black" style={{ fontSize: 80, letterSpacing: "-0.035em" }}>
                {GAME_NAMES[popup.game]} is on
              </div>
              <PressMiddle action="on your remote to show it" />
            </>
          ) : (
            <>
              <div>
                <Wordmark size={86} />
                <div className="font-extrabold" style={{ fontSize: 44, color: "#cbd5e1", marginTop: 16 }}>
                  {clockTime(new Date(popup.startsAt))}
                </div>
              </div>
              <div
                className="text-center font-extrabold"
                style={{ fontSize: 28, letterSpacing: "0.2em", color: "#94a3b8" }}
              >
                STARTS IN
                <div
                  className="font-black tabular-nums text-white"
                  style={{ fontSize: 112, letterSpacing: "-0.02em", lineHeight: 1, marginTop: 6 }}
                >
                  {countdown(popup.startsAt, nowMs)}
                </div>
              </div>
              <PressMiddle action="on your remote to show it now" />
            </>
          )}
          {landed ? <OneShotShine delayS={0.6} tint="rgba(255,255,255,0.22)" /> : null}
        </div>
      </div>
    </motion.div>
  );
};

/** Top centre, clear of the corner QR. Keyed by the pop-up's identity, so a poll tick never replays its entrance. */
export const TvReminderPopup = ({ popup, nowMs }: { popup: TvPopup | null; nowMs: number }) => (
  <TvDesignFrame className="pointer-events-none z-50">
    <AnimatePresence>{popup ? <PopupCard key={popup.key} popup={popup} nowMs={nowMs} /> : null}</AnimatePresence>
  </TvDesignFrame>
);

/** Bottom left until the 15-minute switch. */
export const TvReminderChip = ({ startsAt, nowMs }: { startsAt: string; nowMs: number }) => (
  <TvDesignFrame className="pointer-events-none z-40">
    <motion.div
      data-testid="tv-reminder-chip"
      className="absolute flex items-center whitespace-nowrap rounded-full font-black tabular-nums text-white"
      style={{
        left: 70,
        bottom: 100,
        height: 52,
        gap: 16,
        fontSize: 30,
        padding: "0 26px",
        background: "rgba(2,6,23,0.92)",
        border: "2px solid rgba(103,232,249,0.55)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <span
        aria-hidden
        className="rounded-full"
        style={{ width: 14, height: 14, background: SCREEN_COLORS.cyan400, boxShadow: `0 0 12px ${SCREEN_COLORS.cyan400}` }}
      />
      Live Trivia · {countdown(startsAt, nowMs)}
    </motion.div>
  </TvDesignFrame>
);

/** A 1.4 s title card over the switch to the pre-game screen; it ends invisible and never plays twice. */
export const TvSwitchCard = ({ card, nowMs }: { card: SwitchCard; nowMs: number }) => {
  const play = useFxMoment(`switch:${card.gameId}`);
  if (!play) return null;
  return (
    <TvDesignFrame className="pointer-events-none z-50">
      <motion.div
        data-testid="tv-switch-card"
        className="relative flex h-full flex-col items-center justify-center overflow-hidden text-white"
        style={{
          gap: 40,
          background: `radial-gradient(120% 90% at 8% 0%, rgba(14,165,233,0.30), transparent 46%), radial-gradient(120% 90% at 100% 100%, rgba(124,58,237,0.32), transparent 44%), linear-gradient(135deg, #020617 0%, #0b1830 48%, #050b1c 100%)`,
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: 1.4, times: [0, 0.18, 0.82, 1], ease: "linear" }}
      >
        <LightStreak color="rgba(103,232,249,0.6)" delayS={0.1} />
        <Wordmark size={260} />
        <div className="font-black tabular-nums" style={{ fontSize: 180, lineHeight: 1 }}>
          {countdown(card.startsAt, nowMs)}
        </div>
      </motion.div>
    </TvDesignFrame>
  );
};
