// The screen a TV has picked with its remote (docs/tv-remote-control-plan.md D1, Phase 4). Pure and shared: the
// state API parses it, `selectVenueScreenState` takes it as an input (D10: precedence never lives in the client), and
// the TV's menu (Phase 5) lists these in this order. Squares and Bracket are not here while they stay off every
// display (D12).

export const TV_VIEWS = [
  "auto",
  "live-trivia",
  "crowd-sourced",
  "pickem",
  "leaderboard",
  "prizes",
  "category-blitz",
  "snatchphrase",
] as const;

export type TvView = (typeof TV_VIEWS)[number];

/** D3: a TV that never opened the menu, and any unknown value, is on Auto (today's rotation). */
export const DEFAULT_TV_VIEW: TvView = "auto";

export const isTvView = (value: unknown): value is TvView =>
  typeof value === "string" && (TV_VIEWS as readonly string[]).includes(value);

// Old name before the 2026-12 rename: a TV's saved pick carries over (docs/snatchphrase-rename-plan.md F1; removed in Phase R).
const LEGACY_TV_VIEWS: Readonly<Record<string, TvView>> = { catchphrase: "snatchphrase" };

/** `?view=` → a TvView; anything else is Auto. */
export const parseTvView = (value: unknown): TvView => {
  const raw = String(Array.isArray(value) ? value[0] : value ?? "").trim().toLowerCase();
  const view = LEGACY_TV_VIEWS[raw] ?? raw;
  return isTvView(view) ? view : DEFAULT_TV_VIEW;
};

/** The two games whose screen, with no round in play, is a waiting screen instead of Auto (D18). */
export type TvWaitingGame = "category-blitz" | "snatchphrase";
