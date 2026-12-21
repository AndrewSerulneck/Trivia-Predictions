// The TV's pop-ups (docs/tv-remote-control-plan.md Phase 6; D4, D5, D16, D19, D21). Pure: the caller hands in its
// clock, the screen it last got and the screen this TV is set to; nothing here asks the server for anything. It never
// decides what is on screen (D10): the middle button only changes which `view` the TV asks for, for a while.
//
// Timed from the TV's own clock against `upcoming.liveTrivia.startsAt`, so a missed poll can't miss an edge.

import type { TvView, TvWaitingGame } from "@/lib/tvView";
import type { VenueScreenState } from "@/lib/venueScreen";
import { LIVE_TRIVIA_PREGAME_LEAD_MS, LIVE_TRIVIA_PREGAME_PRIORITY_MS } from "@/lib/venueScreenTiming";

/** How long a pop-up stays up. */
export const TV_POPUP_MS = 20_000;
/** The two Live Trivia reminders: 60 and 30 minutes before the start (D4). */
export const TV_REMINDER_LEADS_MS = [30 * 60_000, LIVE_TRIVIA_PREGAME_LEAD_MS] as const;
/** D19: a Category Blitz or Snatchphrase sitting ends after this long with nobody playing. */
export const TV_SITTING_QUIET_MS = 15 * 60_000;
/** After a shown game's scheduled start, this long for the server to call it live before "Show now" is given up. */
export const TV_START_GRACE_MS = 60_000;

const GAMES: readonly TvWaitingGame[] = ["category-blitz", "snatchphrase"];

export type TvPopup =
  | { kind: "live-trivia"; key: string; gameId: string; startsAt: string; untilMs: number }
  | { kind: "game"; key: string; game: TvWaitingGame; untilMs: number };

/** "Show now": another screen for this game or sitting only. Never saved (the TV keeps what it was set to). */
export type TvViewOverride =
  | { view: "live-trivia"; gameId: string; startsAt: string }
  | { view: TvWaitingGame };

/** The title card as a set screen switches to the pre-game, 15 minutes out (mockup frame 5). */
export type TvSwitchCard = { gameId: string; startsAt: string };

type Sitting = { seen: boolean; quietSinceMs: number | null; count: number };

export type TvReminderMemory = {
  popup: TvPopup | null;
  override: TvViewOverride | null;
  switchCard: TvSwitchCard | null;
  /** `${gameId}:${lead}` of every reminder shown since the page loaded. */
  liveShown: readonly string[];
  sittings: Readonly<Record<TvWaitingGame, Sitting>>;
  lastMode: VenueScreenState["mode"] | null;
};

const freshSitting: Sitting = { seen: false, quietSinceMs: null, count: 0 };

export const INITIAL_TV_REMINDERS: TvReminderMemory = {
  popup: null,
  override: null,
  switchCard: null,
  liveShown: [],
  sittings: { "category-blitz": freshSitting, snatchphrase: freshSitting },
  lastMode: null,
};

export type TvReminderAction =
  /** `view` = what the TV is set to; `canShow` is false under the intro stinger and the menu. */
  | { type: "tick"; nowMs: number; view: TvView; state: VenueScreenState; canShow: boolean }
  /** The middle button on a pop-up. */
  | { type: "accept" }
  | { type: "dismiss" }
  /** A screen picked from the menu replaces any "Show now". */
  | { type: "picked" };

const isLiveTriviaScreen = (mode: VenueScreenState["mode"]): boolean =>
  mode === "live-trivia" || mode === "live-trivia-pregame";

/** Only a TV set to another screen is reminded (D4): Auto and Live Trivia already show the pre-game. */
const remindsLiveTrivia = (view: TvView): boolean => view !== "auto" && view !== "live-trivia";

const gameIsLive = (state: VenueScreenState, game: TvWaitingGame): boolean =>
  Boolean(game === "category-blitz" ? state.upcoming?.categoryBlitzLive : state.upcoming?.snatchphraseLive);

const stepSitting = (
  sitting: Sitting,
  state: VenueScreenState,
  game: TvWaitingGame,
  nowMs: number,
  visible: boolean,
): Sitting => {
  const onScreen = state.mode === game;
  if (onScreen || gameIsLive(state, game)) {
    // A TV already showing the game has seen it: picking another screen mid-sitting doesn't pop it up. Not what's
    // under the intro stinger: a reload opens on the server's Auto screen for a moment, whatever the TV is set to.
    const seen = sitting.seen || (onScreen && visible);
    return seen === sitting.seen && sitting.quietSinceMs === null ? sitting : { ...sitting, seen, quietSinceMs: null };
  }
  if (sitting.quietSinceMs === null) return { ...sitting, quietSinceMs: nowMs };
  if (sitting.seen && nowMs - sitting.quietSinceMs >= TV_SITTING_QUIET_MS) {
    return { ...sitting, seen: false, count: sitting.count + 1 };
  }
  return sitting;
};

/** Whether "Show now" still has something to show. */
const overrideHolds = (
  override: TvViewOverride,
  state: VenueScreenState,
  sittings: TvReminderMemory["sittings"],
  nowMs: number,
): boolean => {
  if (override.view !== "live-trivia") {
    const { quietSinceMs } = sittings[override.view];
    return quietSinceMs === null || nowMs - quietSinceMs < TV_SITTING_QUIET_MS;
  }
  if (state.mode === "live-trivia") return true;
  if (state.mode === "live-trivia-pregame") return state.pregame.gameId === override.gameId;
  if (state.upcoming?.liveTrivia?.gameId === override.gameId) return true;
  // The game is over or called off. Not in the moment between its start and the server calling it live.
  const startMs = Date.parse(override.startsAt);
  return state.updatedAt >= startMs && state.updatedAt < startMs + TV_START_GRACE_MS;
};

const popupHolds = (popup: TvPopup, state: VenueScreenState, view: TvView, nowMs: number): boolean => {
  if (nowMs >= popup.untilMs || view === "auto" || isLiveTriviaScreen(state.mode)) return false;
  if (popup.kind === "game") return view !== popup.game && state.mode !== popup.game && gameIsLive(state, popup.game);
  return (
    remindsLiveTrivia(view) &&
    state.upcoming?.liveTrivia?.gameId === popup.gameId &&
    Date.parse(popup.startsAt) - nowMs > LIVE_TRIVIA_PREGAME_PRIORITY_MS
  );
};

/** The reminder due now, if it hasn't been shown: the 30-minute one once inside 30, else the 60-minute one. */
const dueReminder = (
  state: VenueScreenState,
  view: TvView,
  liveShown: readonly string[],
  nowMs: number,
): TvPopup | null => {
  const next = state.upcoming?.liveTrivia;
  if (!next || !remindsLiveTrivia(view)) return null;
  const msToStart = Date.parse(next.startsAt) - nowMs;
  if (!(msToStart > LIVE_TRIVIA_PREGAME_PRIORITY_MS)) return null;
  const lead = TV_REMINDER_LEADS_MS.find((leadMs) => msToStart <= leadMs);
  if (lead === undefined) return null;
  const key = `${next.gameId}:${lead / 60_000}`;
  if (liveShown.includes(key)) return null;
  return { kind: "live-trivia", key, gameId: next.gameId, startsAt: next.startsAt, untilMs: nowMs + TV_POPUP_MS };
};

/** D5, D19: once per sitting, and never for the game the TV is set to or already showing. */
const dueGame = (
  state: VenueScreenState,
  view: TvView,
  sittings: TvReminderMemory["sittings"],
  nowMs: number,
): Extract<TvPopup, { kind: "game" }> | null => {
  if (view === "auto") return null;
  const game = GAMES.find(
    (id) => view !== id && state.mode !== id && gameIsLive(state, id) && !sittings[id].seen,
  );
  return game
    ? { kind: "game", key: `${game}:${sittings[game].count}`, game, untilMs: nowMs + TV_POPUP_MS }
    : null;
};

const tick = (
  memory: TvReminderMemory,
  { nowMs, view, state, canShow }: Extract<TvReminderAction, { type: "tick" }>,
): TvReminderMemory => {
  const blitz = stepSitting(memory.sittings["category-blitz"], state, "category-blitz", nowMs, canShow);
  const snatchphrase = stepSitting(memory.sittings.snatchphrase, state, "snatchphrase", nowMs, canShow);
  let sittings =
    blitz === memory.sittings["category-blitz"] && snatchphrase === memory.sittings.snatchphrase
      ? memory.sittings
      : { "category-blitz": blitz, snatchphrase };

  const override =
    memory.override && overrideHolds(memory.override, state, sittings, nowMs) ? memory.override : null;
  const showing = override?.view ?? view;

  let popup = memory.popup && popupHolds(memory.popup, state, showing, nowMs) ? memory.popup : null;
  let liveShown = memory.liveShown;
  // Never in the tick one leaves: the next would drop in over it.
  if (!memory.popup && canShow && !isLiveTriviaScreen(state.mode)) {
    const reminder = dueReminder(state, showing, liveShown, nowMs);
    const game = reminder ? null : dueGame(state, showing, sittings, nowMs);
    if (reminder) liveShown = [...liveShown, reminder.key];
    if (game) sittings = { ...sittings, [game.game]: { ...sittings[game.game], seen: true } };
    popup = reminder ?? game;
  }

  // Only a real switch under a watcher's eyes: not a page that opened on the pre-game, nor the 60-minute one.
  const switched =
    state.mode === "live-trivia-pregame" &&
    memory.lastMode !== null &&
    !isLiveTriviaScreen(memory.lastMode) &&
    remindsLiveTrivia(showing) &&
    Date.parse(state.pregame.startsAt) - state.updatedAt <= LIVE_TRIVIA_PREGAME_PRIORITY_MS;
  const switchCard = switched
    ? { gameId: state.pregame.gameId, startsAt: state.pregame.startsAt }
    : state.mode === "live-trivia-pregame" && memory.switchCard?.gameId === state.pregame.gameId
      ? memory.switchCard
      : null;

  const unchanged =
    popup === memory.popup &&
    override === memory.override &&
    switchCard === memory.switchCard &&
    liveShown === memory.liveShown &&
    sittings === memory.sittings &&
    state.mode === memory.lastMode;
  return unchanged ? memory : { popup, override, switchCard, liveShown, sittings, lastMode: state.mode };
};

/** Returns the same object when nothing changed. */
export const reduceTvReminders = (memory: TvReminderMemory, action: TvReminderAction): TvReminderMemory => {
  if (action.type === "tick") return tick(memory, action);
  const { popup } = memory;
  if (action.type === "picked") {
    return popup || memory.override ? { ...memory, popup: null, override: null } : memory;
  }
  if (!popup) return memory;
  if (action.type === "dismiss") return { ...memory, popup: null };
  const override: TvViewOverride =
    popup.kind === "game"
      ? { view: popup.game }
      : { view: "live-trivia", gameId: popup.gameId, startsAt: popup.startsAt };
  return { ...memory, popup: null, override };
};

/** The corner countdown between a reminder and the 15-minute switch; hidden while its pop-up is up. */
export const tvReminderChip = (
  memory: TvReminderMemory,
  view: TvView,
  state: VenueScreenState,
  nowMs: number,
): { startsAt: string } | null => {
  const next = state.upcoming?.liveTrivia;
  if (!next || !remindsLiveTrivia(memory.override?.view ?? view) || isLiveTriviaScreen(state.mode)) return null;
  if (memory.popup?.kind === "live-trivia") return null;
  const msToStart = Date.parse(next.startsAt) - nowMs;
  return msToStart > LIVE_TRIVIA_PREGAME_PRIORITY_MS && msToStart <= LIVE_TRIVIA_PREGAME_LEAD_MS
    ? { startsAt: next.startsAt }
    : null;
};
