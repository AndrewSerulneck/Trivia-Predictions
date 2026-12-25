"use client";

import { motion, useReducedMotion } from "framer-motion";
import { memo, type CSSProperties, type ReactNode } from "react";
import { TvRemoteRing } from "@/components/venue-screen/TvRemoteRing";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import {
  TV_MENU_CHANGE_VENUE,
  TV_MENU_RELOAD,
  useTvMenuFocus,
  type TvMenuFocusStore,
} from "@/components/venue-screen/useTvMenu";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import { TV_VIEWS, type TvView } from "@/lib/tvView";
import { SCREEN_COLORS, SCREEN_EASE, SCREEN_FOCUS_RING } from "@/lib/venueScreenBrand";

// The screen menu and its hint (docs/tv-remote-control-plan.md Phase 5, mockup frames 1 and 2), drawn in the mockups'
// 1920×1080 design pixels. Presentational: focus and picking live in `useTvMenu`.
//
// Smoothness (docs/tv-app-smoothness-plan.md Phase 6): a press re-renders only this menu, and only the two tiles whose
// focus changed. Each tile draws its focus ring once, on its own layer, and focus only switches that layer's opacity,
// so a press never repaints a 48 px glow.

export const TV_MENU_TILES: Record<TvView, { name: string; icon: ReactNode }> = {
  auto: {
    name: "Auto",
    icon: (
      <>
        <path d="M20 11a8 8 0 0 0-14.3-4.5L4 9" />
        <path d="M4 4v5h5" />
        <path d="M4 13a8 8 0 0 0 14.3 4.5L20 15" />
        <path d="M20 20v-5h-5" />
      </>
    ),
  },
  "live-trivia": {
    name: "Live Trivia",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.3 9.3a2.7 2.7 0 1 1 3.8 2.5c-.8.4-1.1.9-1.1 1.7" />
        <path d="M12 17v.1" />
      </>
    ),
  },
  "crowd-sourced": {
    name: "Crowd Sourced",
    icon: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6" />
        <path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.2.8 3.5 2.6 3.5 5.4" />
      </>
    ),
  },
  pickem: {
    name: "Pick 'Em",
    icon: (
      <>
        <path d="M4 20c-1-8 6-16 16-16 1 10-8 17-16 16z" />
        <path d="M9 15l6-6M10 12l2 2M12 10l2 2" />
      </>
    ),
  },
  leaderboard: { name: "Leaderboard", icon: <path d="M3 20v-7h6v7M9 20V5h6v15M15 20v-9h6v9M2 20h20" /> },
  prizes: {
    name: "Prizes",
    icon: <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C9 7 7 6 7 4.5S10 3 12 7c2-4 5-4 5-2.5S15 7 12 7" />,
  },
  "category-blitz": { name: "Category Blitz", icon: <path d="M13 2L5 14h6l-1 8 9-13h-6z" /> },
  snatchphrase: {
    name: SNATCHPHRASE_NAME,
    icon: <path d="M3 4h18v12h-8l-5 4v-4H3zM6.5 10H9M10.8 10h2.5M15 10h2.5" />,
  },
};

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const TILE_RADIUS = 30;
const ACTION_RADIUS = 999;

const tileStyle = (chosen: boolean): CSSProperties => ({
  height: 250,
  borderRadius: TILE_RADIUS,
  padding: "0 8px",
  gap: 20,
  border: chosen ? "4px solid rgba(251,191,36,0.75)" : "4px solid rgba(148,163,184,0.28)",
  background: chosen ? "rgba(251,191,36,0.14)" : "rgba(255,255,255,0.04)",
});

const actionStyle = (width: number, fontSize: number, base: CSSProperties, focused: boolean): CSSProperties => ({
  width,
  height: 116,
  borderRadius: ACTION_RADIUS,
  gap: 22,
  fontSize,
  // Inline, or the global button styles thin it.
  fontWeight: 900,
  ...base,
  ...(focused ? { color: SCREEN_COLORS.white } : null),
});

/** `SCREEN_FOCUS_RING`, drawn over the button's own border and under its content; focus only changes its opacity. */
const FocusRing = ({ on, radius }: { on: boolean; radius: number }) => (
  <span
    aria-hidden
    data-testid="tv-menu-ring"
    className="pointer-events-none absolute -z-10 will-change-[opacity]"
    style={{ inset: -4, borderRadius: radius, ...SCREEN_FOCUS_RING, opacity: on ? 1 : 0 }}
  />
);

type MenuTileProps = {
  id: TvView;
  position: number;
  chosen: boolean;
  focused: boolean;
  onSelect: (position: number) => void;
};

const MenuTile = memo(({ id, position, chosen, focused, onSelect }: MenuTileProps) => (
  <button
    type="button"
    role="menuitemradio"
    aria-checked={chosen}
    data-focused={focused}
    onClick={() => onSelect(position)}
    className="relative isolate flex min-w-0 flex-col items-center justify-center text-center outline-none"
    style={tileStyle(chosen)}
  >
    <FocusRing on={focused} radius={TILE_RADIUS} />
    {chosen ? (
      <span
        data-testid="tv-menu-check"
        className="absolute flex items-center justify-center rounded-full"
        style={{ top: -20, right: -12, width: 60, height: 60, background: SCREEN_COLORS.amber400, border: "5px solid #0b1426" }}
      >
        <svg viewBox="0 0 24 24" width={32} height={32} {...stroke} style={{ stroke: "#1b1203" }} strokeWidth={3.6} aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    ) : null}
    <svg viewBox="0 0 24 24" width={84} height={84} {...stroke} strokeWidth={1.8} aria-hidden>
      {TV_MENU_TILES[id].icon}
    </svg>
    <span className="flex items-center justify-center font-black" style={{ fontSize: 32, lineHeight: 1.1, minHeight: "2.2em" }}>
      {TV_MENU_TILES[id].name}
    </span>
    {id === "auto" ? (
      <span className="absolute font-bold" style={{ bottom: 10, fontSize: 28, color: "#94a3b8" }}>
        Rotates
      </span>
    ) : null}
  </button>
));
MenuTile.displayName = "MenuTile";

type TvMenuProps = {
  venueName: string;
  view: TvView;
  focusStore: TvMenuFocusStore;
  onSelect: (position: number) => void;
};

export const TvMenu = memo(({ venueName, view, focusStore, onSelect }: TvMenuProps) => {
  const focus = useTvMenuFocus(focusStore);
  const reduceMotion = Boolean(useReducedMotion());
  const slide = { duration: 0.35, ease: SCREEN_EASE };
  return (
    <TvDesignFrame className="z-[70] overflow-hidden">
      <motion.div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "rgba(2,6,23,0.55)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={slide}
      />
      <motion.div
        role="menu"
        data-testid="tv-menu"
        className="absolute inset-x-0 bottom-0 flex flex-col text-white"
        style={{
          padding: "44px 80px 64px",
          gap: 36,
          borderRadius: "48px 48px 0 0",
          background: "#0b1426",
          borderTop: "3px solid rgba(103,232,249,0.4)",
          boxShadow: "0 -30px 80px rgba(0,0,0,0.6)",
        }}
        initial={reduceMotion ? { opacity: 0 } : { y: "100%" }}
        animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
        transition={slide}
      >
        <div className="truncate font-extrabold" style={{ fontSize: 40, color: "#94a3b8" }}>
          {venueName}
        </div>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${TV_VIEWS.length}, minmax(0, 1fr))`, gap: 22 }}>
          {TV_VIEWS.map((id, position) => (
            <MenuTile
              key={id}
              id={id}
              position={position}
              chosen={id === view}
              focused={position === focus}
              onSelect={onSelect}
            />
          ))}
        </div>
        <div className="flex" style={{ gap: 28 }}>
          <button
            type="button"
            role="menuitem"
            data-focused={focus === TV_MENU_CHANGE_VENUE}
            onClick={() => onSelect(TV_MENU_CHANGE_VENUE)}
            className="relative isolate flex items-center justify-center outline-none"
            style={actionStyle(
              720,
              52,
              { border: "4px solid rgba(226,232,240,0.7)", background: "rgba(255,255,255,0.12)" },
              focus === TV_MENU_CHANGE_VENUE,
            )}
          >
            <FocusRing on={focus === TV_MENU_CHANGE_VENUE} radius={ACTION_RADIUS} />
            <svg viewBox="0 0 24 24" width={52} height={52} {...stroke} strokeWidth={2.2} aria-hidden>
              <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
            Change venue
          </button>
          <button
            type="button"
            role="menuitem"
            data-focused={focus === TV_MENU_RELOAD}
            onClick={() => onSelect(TV_MENU_RELOAD)}
            className="relative isolate flex items-center justify-center outline-none"
            style={actionStyle(300, 38, { border: "4px solid rgba(148,163,184,0.4)", color: "#cbd5e1" }, focus === TV_MENU_RELOAD)}
          >
            <FocusRing on={focus === TV_MENU_RELOAD} radius={ACTION_RADIUS} />
            Reload
          </button>
        </div>
      </motion.div>
    </TvDesignFrame>
  );
});
TvMenu.displayName = "TvMenu";

/** Bottom left, clear of the dots and the corner QR, for 5 s after the display opens (D13, D16). */
export const TvMenuHint = () => (
  <TvDesignFrame className="pointer-events-none z-40">
    <motion.div
      data-testid="tv-menu-hint"
      className="absolute flex items-center whitespace-nowrap rounded-full font-black text-white"
      style={{
        left: 70,
        bottom: 118,
        gap: 16,
        fontSize: 40,
        padding: "10px 34px 10px 14px",
        background: "rgba(2,6,23,0.92)",
        border: "3px solid rgba(103,232,249,0.5)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <TvRemoteRing size={58} />
      Press any button for the menu
    </motion.div>
  </TvDesignFrame>
);
