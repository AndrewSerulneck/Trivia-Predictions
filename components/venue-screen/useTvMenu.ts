"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { TvChangeVenueControls } from "@/components/venue-screen/TvChangeVenue";
import {
  installTvTestKeys,
  readTvGroupGame,
  readTvView,
  registerTvRemote,
  rememberTvGroupGame,
  rememberTvView,
  tvRemoteMenuAvailable,
} from "@/lib/tvApp";
import { isTvGroupGameView, NO_GROUP_GAMES, type TvGroupGame, type TvGroupGames } from "@/lib/tvGroupGames";
import { toggleTvPerf, withTvIntroSkipped } from "@/lib/tvPerf";
import { DEFAULT_TV_VIEW, TV_VIEWS, type TvView } from "@/lib/tvView";

// The TV's screen menu: open, focus and pick with the remote (docs/tv-remote-control-plan.md Phase 5, D13). Only
// inside a TV app that passes Back and ☰ to the page (D6). It decides nothing about what's on screen: the pick is sent
// with each poll and the server's engine chooses (D10).
//
// On a channel where several groups can play at once, picking its tile lists their games when there is one to switch to
// (docs/tv-channels-plan.md C5), and with the menu closed Left and Right flip between them (C11). This file never names
// such a game: a new one joins in `lib/tvGroupGames.ts`.

/** The menu closes by itself after this long untouched. */
export const TV_MENU_IDLE_MS = 20_000;
/** How long "Press any button for the menu" stays up once the display has opened. */
export const TV_MENU_HINT_MS = 5_000;

/** This many Up presses on the top row, this close together, show or hide the perf readout. */
export const TV_PERF_UP_PRESSES = 5;
export const TV_PERF_UP_WINDOW_MS = 3_000;

/** Two rows of four (docs/tv-channels-plan.md C16). */
export const TV_MENU_COLUMNS = 4;

/** Focus positions: one per screen tile in reading order, then Change venue, then Reload. */
export const TV_MENU_CHANGE_VENUE = TV_VIEWS.length;
export const TV_MENU_RELOAD = TV_VIEWS.length + 1;

/** The "Which game?" list, open over the tiles. */
export type TvMenuList = {
  view: TvView;
  games: TvGroupGame[];
  /** The game on this TV now, which gets the check. */
  shownId: string | null;
  /** The game the focus is on: by id, so it stays on the same game when the list changes. */
  gameId: string;
};

/** `tile` is the tile Up goes back to from the buttons under the tiles. With `list` open, the arrows move in the list. */
export type TvMenuFocus = { focus: number; tile: number; list?: TvMenuList };

/** What the display knows of a channel's games: from the screen on show, or the preload. `onScreenId`: the game on this TV. */
export type TvMenuGames = { groupGames: TvGroupGames; onScreenId: string | null };

const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

/**
 * Where the menu's focus is, outside React state (docs/tv-app-smoothness-plan.md Phase 6): an arrow press re-renders
 * only `TvMenu` (it reads this through `useTvMenuFocus`), never the display around it.
 */
export type TvMenuFocusStore = {
  get: () => TvMenuFocus | null;
  set: (next: TvMenuFocus | null) => void;
  subscribe: (listener: () => void) => () => void;
};

export const createTvMenuFocusStore = (): TvMenuFocusStore => {
  let current: TvMenuFocus | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (next) => {
      if (next === current) return;
      current = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

/** Where the focus is, or null with the menu closed. */
export const useTvMenuFocus = (store: TvMenuFocusStore): TvMenuFocus | null =>
  useSyncExternalStore(store.subscribe, store.get, () => null);

/** One frame: a held arrow moves the focus at most once per frame, so it never jumps in bursts. */
const nextFrame = (run: () => void): (() => void) => {
  if (typeof window.requestAnimationFrame === "function") {
    const id = window.requestAnimationFrame(run);
    return () => window.cancelAnimationFrame(id);
  }
  const id = window.setTimeout(run, 16);
  return () => window.clearTimeout(id);
};

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const LAST_ROW = Math.floor((TV_VIEWS.length - 1) / TV_MENU_COLUMNS) * TV_MENU_COLUMNS;

/** Left and Right stop at the ends of a row; Down from the last row goes to the buttons, and Up returns to it. */
export const moveTvMenuFocus = ({ focus, tile }: TvMenuFocus, key: string): TvMenuFocus => {
  const on = (next: number): TvMenuFocus => ({ focus: next, tile: next });
  if (focus < TV_VIEWS.length) {
    const rowStart = Math.floor(focus / TV_MENU_COLUMNS) * TV_MENU_COLUMNS;
    const rowEnd = Math.min(rowStart + TV_MENU_COLUMNS, TV_VIEWS.length) - 1;
    if (key === "ArrowLeft") return on(Math.max(rowStart, focus - 1));
    if (key === "ArrowRight") return on(Math.min(rowEnd, focus + 1));
    if (key === "ArrowUp") return on(focus >= TV_MENU_COLUMNS ? focus - TV_MENU_COLUMNS : focus);
    if (rowStart === LAST_ROW) return { focus: TV_MENU_CHANGE_VENUE, tile: focus };
    return on(Math.min(focus + TV_MENU_COLUMNS, TV_VIEWS.length - 1));
  }
  if (key === "ArrowUp") return on(Math.min(LAST_ROW + (tile % TV_MENU_COLUMNS), TV_VIEWS.length - 1));
  if (key === "ArrowLeft") return { focus: TV_MENU_CHANGE_VENUE, tile };
  if (key === "ArrowRight") return { focus: TV_MENU_RELOAD, tile };
  return { focus, tile };
};

/**
 * Whether there is a game to switch to: two or more listed, or one and a different game on this TV (a result on screen
 * has left the list).
 */
const hasTvGameChoice = (games: TvGroupGame[], onScreenId: string | null): boolean =>
  games.length >= 2 || (games.length === 1 && onScreenId !== null && games[0].id !== onScreenId);

/** The list for a channel, focus on the game showing. Null when there is nothing to choose. */
export const openTvMenuList = (view: TvView, { groupGames, onScreenId }: TvMenuGames): TvMenuList | null => {
  const { games, shownId } = groupGames;
  if (!hasTvGameChoice(games, onScreenId)) return null;
  const start = [onScreenId, shownId].find((id) => games.some((game) => game.id === id)) ?? games[0].id;
  return { view, games, shownId: onScreenId, gameId: start };
};

export const moveTvMenuList = (list: TvMenuList, key: string): TvMenuList => {
  const step = key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0;
  const at = list.games.findIndex((game) => game.id === list.gameId);
  return { ...list, gameId: list.games[clamp(at + step, 0, list.games.length - 1)].id };
};

/**
 * The game Left or Right goes to from the last one asked for, round the ends. From one that isn't listed (it has
 * finished), Right goes to the first and Left to the last.
 */
export const stepTvGroupGame = (games: TvGroupGame[], from: string | null, key: "ArrowLeft" | "ArrowRight"): string => {
  const step = key === "ArrowRight" ? 1 : -1;
  const at = games.findIndex((game) => game.id === from);
  const next = at < 0 ? (step > 0 ? 0 : games.length - 1) : (at + step + games.length) % games.length;
  return games[next].id;
};

/**
 * The open list brought up to date: the focus stays on the same game, wherever its row now is. If that game itself ended,
 * it goes to the row that took its place. Null when there is nothing left to choose.
 */
export const followTvMenuList = (list: TvMenuList, { groupGames, onScreenId }: TvMenuGames): TvMenuList | null => {
  const { games } = groupGames;
  if (!hasTvGameChoice(games, onScreenId)) return null;
  if (games.some((game) => game.id === list.gameId)) return { ...list, games, shownId: onScreenId };
  const was = list.games.findIndex((game) => game.id === list.gameId);
  // The rows above it that are still there say where its place is now.
  const above = list.games.slice(0, was).filter((old) => games.some((game) => game.id === old.id)).length;
  return { ...list, games, shownId: onScreenId, gameId: games[Math.min(above, games.length - 1)].id };
};

type TvMenuOptions = {
  venueId: string;
  enabled: boolean;
  introPlaying: boolean;
  /** A group game channel's games, as far as the display knows now; null when it doesn't. Never waited for. */
  gamesRef: RefObject<(view: TvView) => TvMenuGames | null>;
};

export const useTvMenu = ({ venueId, enabled, introPlaying, gamesRef }: TvMenuOptions) => {
  const [available, setAvailable] = useState(false);
  const [view, setView] = useState<TvView>(DEFAULT_TV_VIEW);
  // The last pick a person made. `count` goes up with each one: the poll starts again on it, and the bar over the games
  // shows. The server's own changes to the pick never count.
  const [lastPick, setLastPick] = useState<{ count: number; gameId: string | null }>({ count: 0, gameId: null });
  // Only whether the menu is up is React state; where its focus is lives in `focusStore`.
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusStore] = useState(createTvMenuFocusStore);
  const [hintDone, setHintDone] = useState(false);
  // Change venue's panel (Phase 7). While it's up it gets every press, through `changeVenueRef`.
  const [changeVenueOpen, setChangeVenueOpen] = useState(false);
  // Read by the key and remote handlers, which must answer the shell at once.
  const viewRef = useRef<TvView>(DEFAULT_TV_VIEW);
  /** The group's game picked on this channel (docs/tv-channels-plan.md C14). A ref: each poll reads it as it asks. */
  const pickedGameRef = useRef<string | null>(null);
  const changeVenueOpenRef = useRef(false);
  const changeVenueRef = useRef<TvChangeVenueControls | null>(null);
  const idleTimer = useRef(0);
  /** When the latest run of Up presses on the top row happened (the perf readout's shortcut). */
  const perfPresses = useRef<number[]>([]);
  /** Set while a move waits for its frame; a held arrow's repeats are dropped until then. */
  const moveFrame = useRef<(() => void) | null>(null);

  const show = useCallback(
    (next: TvMenuFocus | null) => {
      focusStore.set(next);
      setMenuOpen(next !== null);
      // Every press starts the 20 s again.
      window.clearTimeout(idleTimer.current);
      if (next) {
        idleTimer.current = window.setTimeout(() => {
          focusStore.set(null);
          setMenuOpen(false);
        }, TV_MENU_IDLE_MS);
      }
    },
    [focusStore],
  );

  const close = useCallback(() => show(null), [show]);

  const open = useCallback(() => {
    const tile = TV_VIEWS.indexOf(viewRef.current);
    setHintDone(true);
    perfPresses.current = [];
    show({ focus: tile, tile });
  }, [show]);

  /** Counts Up on the top row, where it does nothing else; any other press starts again. A held button is one press. */
  const countPerfPress = useCallback((key: string, current: TvMenuFocus, repeat: boolean) => {
    if (repeat) return;
    if (key !== "ArrowUp" || current.list || current.focus >= TV_MENU_COLUMNS) {
      perfPresses.current = [];
      return;
    }
    const now = Date.now();
    perfPresses.current = [...perfPresses.current.filter((at) => now - at < TV_PERF_UP_WINDOW_MS), now];
    if (perfPresses.current.length < TV_PERF_UP_PRESSES) return;
    perfPresses.current = [];
    toggleTvPerf();
  }, []);

  const showChangeVenue = useCallback((next: boolean) => {
    changeVenueOpenRef.current = next;
    setChangeVenueOpen(next);
  }, []);

  /** The panel closed itself (its code expired, or nobody pressed anything): back to the display. */
  const closeChangeVenue = useCallback(() => showChangeVenue(false), [showChangeVenue]);

  /**
   * A person's pick: a channel, and on a group game's channel one game or none (the one that started first). The same
   * again is nothing, unless `again` says it still counts: a row of the list, which the bar confirms (C24).
   */
  const pick = useCallback(
    (next: TvView, gameId: string | null, again = false) => {
      if (!again && next === viewRef.current && gameId === pickedGameRef.current) return;
      viewRef.current = next;
      pickedGameRef.current = gameId;
      rememberTvView(next);
      rememberTvGroupGame(venueId, next, gameId);
      setView(next);
      setLastPick(({ count }) => ({ count: count + 1, gameId }));
    },
    [venueId],
  );

  /**
   * Left or Right with the menu closed, on a channel with a game to switch to (C11): the previous or next one. It steps
   * from the game last asked for, so presses that outrun the answers still move one at a time. False: not for this.
   */
  const flip = useCallback(
    (key: string): boolean => {
      const current = viewRef.current;
      if ((key !== "ArrowLeft" && key !== "ArrowRight") || !isTvGroupGameView(current)) return false;
      const known = gamesRef.current(current);
      const { games, shownId } = known?.groupGames ?? NO_GROUP_GAMES;
      if (!hasTvGameChoice(games, known?.onScreenId ?? null)) return false;
      setHintDone(true);
      pick(current, stepTvGroupGame(games, pickedGameRef.current ?? shownId, key));
      return true;
    },
    [gamesRef, pick],
  );

  const select = useCallback(
    (position: number) => {
      const next = TV_VIEWS[position];
      const games = next && isTvGroupGameView(next) ? gamesRef.current(next) : null;
      const list = next && games ? openTvMenuList(next, games) : null;
      if (list) {
        show({ focus: position, tile: position, list });
        return;
      }
      close();
      if (position === TV_MENU_CHANGE_VENUE) {
        // The TV keeps its venue until the panel connects another (D17), so Back loses nothing.
        showChangeVenue(true);
      } else if (position === TV_MENU_RELOAD) {
        // The intro plays only when the app is opened (D4): reload the same page without it.
        window.location.replace(withTvIntroSkipped(window.location.href));
      } else if (next && next !== viewRef.current) {
        pick(next, null);
      }
    },
    [close, gamesRef, pick, show, showChangeVenue],
  );

  /** A row of the "Which game?" list. */
  const selectGame = useCallback(
    (gameId: string) => {
      const list = focusStore.get()?.list;
      close();
      if (list) pick(list.view, gameId, true);
    },
    [close, focusStore, pick],
  );

  /**
   * The server's word on the pick (C14): the group's rematch, or null when it is over. Kept without a new request or a
   * fade. An answer to a request made before the pick changed says nothing about it.
   */
  const adoptPickedGame = useCallback(
    (askedFor: string | null, pickedId: string | null) => {
      if (askedFor !== pickedGameRef.current || pickedId === askedFor) return;
      pickedGameRef.current = pickedId;
      rememberTvGroupGame(venueId, viewRef.current, pickedId);
    },
    [venueId],
  );

  /** The display's games changed: an open list follows them. Doesn't count as a press for the 20 s. */
  const followGames = useCallback(() => {
    const current = focusStore.get();
    const games = current?.list ? gamesRef.current(current.list.view) : null;
    if (!current?.list || !games) return;
    const list = followTvMenuList(current.list, games);
    if (list) focusStore.set({ ...current, list });
    // Only the channel on show gets new games, so closing leaves the TV on it, with what is left.
    else close();
  }, [close, focusStore, gamesRef]);

  // The user-agent and storage are the device's, so both are read after mount (the server renders Auto).
  useEffect(() => {
    if (!enabled || !tvRemoteMenuAvailable()) return;
    viewRef.current = readTvView();
    pickedGameRef.current = readTvGroupGame(venueId, viewRef.current);
    setView(viewRef.current);
    setAvailable(true);
  }, [enabled, venueId]);

  useEffect(() => {
    if (!available) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const isOk = event.key === "Enter";
      if (!isOk && !ARROWS.has(event.key)) return;
      event.preventDefault();
      if (changeVenueOpenRef.current) {
        changeVenueRef.current?.key(event.key, event.repeat);
        return;
      }
      const current = focusStore.get();
      // A held button opens the menu once and never picks by repeating.
      if (event.repeat && (!current || isOk)) return;
      if (current) countPerfPress(event.key, current, event.repeat);
      if (!current) {
        if (!flip(event.key)) open();
      } else if (isOk && current.list) selectGame(current.list.gameId);
      else if (isOk) select(current.focus);
      else {
        // Repeats faster than the screen draws would move the highlight in jumps: one move per frame.
        if (event.repeat && moveFrame.current) return;
        show(current.list ? { ...current, list: moveTvMenuList(current.list, event.key) } : moveTvMenuFocus(current, event.key));
        moveFrame.current = nextFrame(() => {
          moveFrame.current = null;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const unregister = registerTvRemote({
      back: () => {
        const current = focusStore.get();
        if (changeVenueOpenRef.current) {
          if (changeVenueRef.current?.back()) return true;
          // Back out of the panel lands on the menu, on Change venue (mockups §3).
          showChangeVenue(false);
          const tile = TV_VIEWS.indexOf(viewRef.current);
          show({ focus: TV_MENU_CHANGE_VENUE, tile });
        } else if (current?.list) show({ focus: current.focus, tile: current.tile });
        else if (current) close();
        else return false;
        return true;
      },
      menu: () => {
        if (changeVenueOpenRef.current) showChangeVenue(false);
        else if (focusStore.get()) close();
        else open();
        return true;
      },
    });
    const removeTestKeys = installTvTestKeys();
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unregister();
      removeTestKeys();
      moveFrame.current?.();
      moveFrame.current = null;
    };
  }, [available, close, countPerfPress, flip, focusStore, open, select, selectGame, show, showChangeVenue]);

  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  // The 5 s start once the logo reveal is off the screen.
  useEffect(() => {
    if (!available || introPlaying || hintDone) return;
    const id = window.setTimeout(() => setHintDone(true), TV_MENU_HINT_MS);
    return () => window.clearTimeout(id);
  }, [available, hintDone, introPlaying]);

  return {
    available,
    view,
    pickCount: lastPick.count,
    askedGameId: lastPick.gameId,
    pickedGameRef,
    adoptPickedGame,
    followGames,
    menuOpen,
    focusStore,
    showHint: available && !introPlaying && !hintDone,
    select,
    selectGame,
    changeVenueOpen,
    changeVenueRef,
    closeChangeVenue,
  };
};
