"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { TvChangeVenueControls } from "@/components/venue-screen/TvChangeVenue";
import type { TvPopupControls } from "@/components/venue-screen/useTvReminders";
import { installTvTestKeys, readTvView, registerTvRemote, rememberTvView, tvRemoteMenuAvailable } from "@/lib/tvApp";
import { withTvIntroSkipped } from "@/lib/tvPerf";
import { DEFAULT_TV_VIEW, TV_VIEWS, type TvView } from "@/lib/tvView";

// The TV's screen menu: open, focus and pick with the remote (docs/tv-remote-control-plan.md Phase 5, D13). Only
// inside a TV app that passes Back and ☰ to the page (D6). It decides nothing about what's on screen: the pick is sent
// with each poll and the server's engine chooses (D10).

/** The menu closes by itself after this long untouched. */
export const TV_MENU_IDLE_MS = 20_000;
/** How long "Press any button for the menu" stays up once the display has opened. */
export const TV_MENU_HINT_MS = 5_000;

/** Focus positions: one per screen tile, then Change venue, then Reload. */
export const TV_MENU_CHANGE_VENUE = TV_VIEWS.length;
export const TV_MENU_RELOAD = TV_VIEWS.length + 1;

/** `tile` is the tile Up goes back to from the buttons under the row. */
export type TvMenuFocus = { focus: number; tile: number };

const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export const moveTvMenuFocus = ({ focus, tile }: TvMenuFocus, key: string): TvMenuFocus => {
  if (focus < TV_VIEWS.length) {
    if (key === "ArrowDown") return { focus: TV_MENU_CHANGE_VENUE, tile: focus };
    const step = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
    const next = Math.min(TV_VIEWS.length - 1, Math.max(0, focus + step));
    return { focus: next, tile: next };
  }
  if (key === "ArrowUp") return { focus: tile, tile };
  if (key === "ArrowLeft") return { focus: TV_MENU_CHANGE_VENUE, tile };
  if (key === "ArrowRight") return { focus: TV_MENU_RELOAD, tile };
  return { focus, tile };
};

type TvMenuOptions = {
  enabled: boolean;
  introPlaying: boolean;
  /** A pop-up takes the middle button and Back first (D21); this file owns every remote press. */
  popupRef?: RefObject<TvPopupControls | null>;
};

export const useTvMenu = ({ enabled, introPlaying, popupRef }: TvMenuOptions) => {
  const [available, setAvailable] = useState(false);
  const [view, setView] = useState<TvView>(DEFAULT_TV_VIEW);
  const [menu, setMenu] = useState<TvMenuFocus | null>(null);
  const [hintDone, setHintDone] = useState(false);
  // Change venue's panel (Phase 7). While it's up it gets every press, through `changeVenueRef`.
  const [changeVenueOpen, setChangeVenueOpen] = useState(false);
  // Read by the key and remote handlers, which must answer the shell at once.
  const menuRef = useRef<TvMenuFocus | null>(null);
  const viewRef = useRef<TvView>(DEFAULT_TV_VIEW);
  const changeVenueOpenRef = useRef(false);
  const changeVenueRef = useRef<TvChangeVenueControls | null>(null);

  const show = useCallback((next: TvMenuFocus | null) => {
    menuRef.current = next;
    setMenu(next);
  }, []);

  const close = useCallback(() => show(null), [show]);

  const open = useCallback(() => {
    const tile = TV_VIEWS.indexOf(viewRef.current);
    setHintDone(true);
    popupRef?.current?.dismiss();
    show({ focus: tile, tile });
  }, [popupRef, show]);

  const showChangeVenue = useCallback((next: boolean) => {
    changeVenueOpenRef.current = next;
    setChangeVenueOpen(next);
  }, []);

  /** The panel closed itself (its code expired, or nobody pressed anything): back to the display. */
  const closeChangeVenue = useCallback(() => showChangeVenue(false), [showChangeVenue]);

  const select = useCallback(
    (position: number) => {
      close();
      if (position === TV_MENU_CHANGE_VENUE) {
        // The TV keeps its venue until the panel connects another (D17), so Back loses nothing.
        showChangeVenue(true);
      } else if (position === TV_MENU_RELOAD) {
        // The intro plays only when the app is opened (D4): reload the same page without it.
        window.location.replace(withTvIntroSkipped(window.location.href));
      } else {
        const next = TV_VIEWS[position];
        if (!next) return;
        popupRef?.current?.picked();
        viewRef.current = next;
        rememberTvView(next);
        setView(next);
      }
    },
    [close, popupRef, showChangeVenue],
  );

  // The user-agent and storage are the device's, so both are read after mount (the server renders Auto).
  useEffect(() => {
    if (!enabled || !tvRemoteMenuAvailable()) return;
    viewRef.current = readTvView();
    setView(viewRef.current);
    setAvailable(true);
  }, [enabled]);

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
      const current = menuRef.current;
      // A held button opens the menu once and never picks by repeating.
      if (event.repeat && (!current || isOk)) return;
      if (!current) {
        if (isOk && popupRef?.current?.isUp()) popupRef.current.show();
        else open();
      } else if (isOk) select(current.focus);
      else show(moveTvMenuFocus(current, event.key));
    };
    window.addEventListener("keydown", onKeyDown);
    const unregister = registerTvRemote({
      back: () => {
        if (changeVenueOpenRef.current) {
          if (changeVenueRef.current?.back()) return true;
          // Back out of the panel lands on the menu, on Change venue (mockups §3).
          showChangeVenue(false);
          const tile = TV_VIEWS.indexOf(viewRef.current);
          show({ focus: TV_MENU_CHANGE_VENUE, tile });
        } else if (menuRef.current) close();
        else if (popupRef?.current?.isUp()) popupRef.current.dismiss();
        else return false;
        return true;
      },
      menu: () => {
        if (changeVenueOpenRef.current) showChangeVenue(false);
        else if (menuRef.current) close();
        else open();
        return true;
      },
    });
    const removeTestKeys = installTvTestKeys();
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unregister();
      removeTestKeys();
    };
  }, [available, close, open, popupRef, select, show, showChangeVenue]);

  // Every press sets a new object, so the 20 s starts again.
  useEffect(() => {
    if (!menu) return;
    const id = window.setTimeout(close, TV_MENU_IDLE_MS);
    return () => window.clearTimeout(id);
  }, [close, menu]);

  // The 5 s start once the intro stinger is off the screen.
  useEffect(() => {
    if (!available || introPlaying || hintDone) return;
    const id = window.setTimeout(() => setHintDone(true), TV_MENU_HINT_MS);
    return () => window.clearTimeout(id);
  }, [available, hintDone, introPlaying]);

  return {
    available,
    view,
    menu,
    showHint: available && !introPlaying && !hintDone,
    select,
    changeVenueOpen,
    changeVenueRef,
    closeChangeVenue,
  };
};
