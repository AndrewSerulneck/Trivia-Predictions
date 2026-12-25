import { SCREEN_COLORS, SCREEN_FOCUS_RING, SCREEN_GROUP_SIDES } from "@/lib/venueScreenBrand";

// Drawn the same in the menu's tiles, its "Which game?" list and the bar over the games, in 1920×1080 design pixels.

export const TV_MENU_STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** `SCREEN_FOCUS_RING`, drawn over the button's own border and under its content; focus only changes its opacity. */
export const TvMenuRing = ({ on, radius }: { on: boolean; radius: number }) => (
  <span
    aria-hidden
    data-testid="tv-menu-ring"
    className="pointer-events-none absolute -z-10 will-change-[opacity]"
    style={{ inset: -4, borderRadius: radius, ...SCREEN_FOCUS_RING, opacity: on ? 1 : 0 }}
  />
);

/** The amber check: the channel this TV is on, or the game on screen. */
export const TvMenuCheck = ({ size, border = false }: { size: number; border?: boolean }) => (
  <span
    data-testid="tv-menu-check"
    className={`flex items-center justify-center rounded-full ${border ? "absolute" : ""}`}
    style={{
      width: size,
      height: size,
      background: SCREEN_COLORS.amber400,
      ...(border ? { top: -20, right: -12, border: "5px solid #0b1426" } : null),
    }}
  >
    <svg viewBox="0 0 24 24" width={32} height={32} {...TV_MENU_STROKE} style={{ stroke: "#1b1203" }} strokeWidth={3.6} aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  </span>
);

/** A side's mark beside its team name, so the two sides are told apart without colour. */
export const TvSideMark = ({ mark }: { mark: (typeof SCREEN_GROUP_SIDES)[number]["mark"] }) => (
  <svg viewBox="0 0 24 24" width={22} height={22} fill="currentColor" className="shrink-0" aria-hidden>
    {mark === "circle" ? <circle cx="12" cy="12" r="10" /> : <path d="M12 0l12 12-12 12L0 12z" />}
  </svg>
);
