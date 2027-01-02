import { AppDownloadQr, appDownloadQrPlatePx } from "@/components/venue-screen/AppDownloadQr";
import { TvDesignFrame, TV_SLIDE_DESIGN_WIDTH, TV_SLIDE_SCALE } from "@/components/venue-screen/TvSlideCanvas";
import type { TvCornerQrPlace } from "@/lib/venueScreenQr";

/* ------------------------------------------------------------------ *
 * The corner QR (docs/fire-tv-app-plan.md D16, Phase 11): one QR, one place, the same size on every screen that carries
 * it. `AppDownloadQr`'s rules apply: it never moves, is never covered and never animates; nothing here has motion at
 * all. Drawn in the mockups' 1920×1080 design pixels (`TvAppDock`), or alone over a full canvas (`TvAppCorner`).
 *
 * Where it goes (docs/tv-live-game-polish-plan.md G2, G3): every game screen, questions and answers included, and every
 * carousel slide but those with a big code of their own (`carouselHasOwnQr`). The Live Trivia pre-game and the waiting
 * screens carry it as their step 1, and Crowd Sourced's lobby and "Run it back?" their own join code. Never on the
 * Connect screen. Squares and Bracket get it in reserved phase R2b (D21, D44). `venueScreenCornerQr` decides for game
 * screens; each one leaves the corner empty (`TV_APP_DOCK_STAGE`).
 * ------------------------------------------------------------------ */

// AppDownloadQr's plate is the QR plus a 14% quiet zone on each side; this QR side makes the mockups' 210 plate.
const QR_SIDE_PX = 164;
const RIGHT_PX = 70;
const BOTTOM_PX = 130;
const BOTTOM_LOW_PX = 44;
/** The words beside the code, in a box of their own width so screens know where the corner starts. */
const WORDS_PX = 290;
const GAP_PX = 26;
const PLATE_PX = appDownloadQrPlatePx(QR_SIDE_PX);
/** Crowd Sourced's round: its right-hand team fills the corner, so the code sits just left of it, words on top. */
const CROWD_ROUND_RIGHT_PX = 500;
/** There the words stand over the crowd, so a dark card backs them. It grows outwards: the code stays put. */
const CROWD_ROUND_PAD_PX = 12;

/**
 * How far up from the screen's bottom edge the low dock reaches, in 1920×1080 design px: its 44 px offset plus the
 * QR plate (QR side + a 14% quiet zone on each side). Screens that end a list above the QR measure from this.
 */
export const TV_APP_DOCK_LOW_REACH_PX = BOTTOM_LOW_PX + PLATE_PX;

/**
 * The corner the low dock keeps to itself, in the stage's own 2304×1296 px: screens drawn at that size lay out around
 * it. `left` and `reach` are its left edge and how far up it comes from the bottom; `right` its margin.
 */
export const TV_APP_DOCK_STAGE = {
  left: Math.floor((TV_SLIDE_DESIGN_WIDTH - RIGHT_PX - WORDS_PX - GAP_PX - PLATE_PX) * TV_SLIDE_SCALE),
  reach: Math.ceil(TV_APP_DOCK_LOW_REACH_PX * TV_SLIDE_SCALE),
  right: Math.round(RIGHT_PX * TV_SLIDE_SCALE),
} as const;

/** The dock's test id: effects measure its box (`appDockClearArea`), so nothing falls over the QR (CR2.1 F52). */
export const TV_APP_DOCK_TEST_ID = "tv-app-dock";

/**
 * The part of the viewport above the dock, as an FX area: confetti falls in it and never reaches the QR (D16: never
 * covered). Measured from the dock itself, so letterboxing and the stage scale are already in it. Without a dock on
 * screen (or in a test) the whole viewport.
 */
export const appDockClearArea = (): { x: number; y: number; w: number; h: number } => {
  const whole = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
  const dock = document.querySelector(`[data-testid="${TV_APP_DOCK_TEST_ID}"]`);
  if (!dock) return whole;
  const top = dock.getBoundingClientRect().top;
  return top > 0 && top < whole.h ? { ...whole, h: top } : whole;
};

type TvAppDockProps = {
  /** Sits lower (44 px up), for screens with no dots or ticker. */
  low?: boolean;
  /** `crowd-round`: Crowd Sourced's round, words above the code. */
  place?: TvCornerQrPlace;
};

export const TvAppDock = ({ low = false, place = "corner" }: TvAppDockProps) => {
  const stacked = place === "crowd-round";
  return (
    <div
      data-testid={TV_APP_DOCK_TEST_ID}
      data-place={place}
      className={`absolute flex items-center ${stacked ? "flex-col rounded-[24px]" : ""}`}
      style={{
        right: stacked ? CROWD_ROUND_RIGHT_PX - CROWD_ROUND_PAD_PX : RIGHT_PX,
        bottom: stacked ? BOTTOM_LOW_PX - CROWD_ROUND_PAD_PX : low ? BOTTOM_LOW_PX : BOTTOM_PX,
        gap: stacked ? 8 : GAP_PX,
        padding: stacked ? CROWD_ROUND_PAD_PX : 0,
        background: stacked ? "rgba(10,3,16,0.86)" : undefined,
        zIndex: 3,
      }}
    >
      <div
        className="whitespace-nowrap font-black text-slate-50"
        style={{ width: stacked ? PLATE_PX : WORDS_PX, textAlign: stacked ? "center" : "right", fontSize: stacked ? 30 : 44, lineHeight: 1.1 }}
      >
        Scan to play
        <small className="block font-bold text-slate-400" style={{ fontSize: stacked ? 24 : 30, marginTop: stacked ? 0 : 8 }}>
          App or browser
        </small>
      </div>
      <AppDownloadQr size={QR_SIDE_PX} caption={false} />
    </div>
  );
};

/** The dock alone over a full canvas, for game screens. */
export const TvAppCorner = ({ low = false, place }: TvAppDockProps) => (
  <TvDesignFrame className="pointer-events-none">
    <TvAppDock low={low} place={place} />
  </TvDesignFrame>
);
