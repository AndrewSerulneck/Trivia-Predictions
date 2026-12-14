"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { marketingHref } from "@/lib/domainSplit";
import { installTvTestKeys, readTvView, registerTvRemote, rememberTvView, tvRemoteMenuAvailable } from "@/lib/tvApp";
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

export const useTvMenu = ({ enabled, introPlaying }: { enabled: boolean; introPlaying: boolean }) => {
  const [available, setAvailable] = useState(false);
  const [view, setView] = useState<TvView>(DEFAULT_TV_VIEW);
  const [menu, setMenu] = useState<TvMenuFocus | null>(null);
  const [hintDone, setHintDone] = useState(false);
  // Read by the key and remote handlers, which must answer the shell at once.
  const menuRef = useRef<TvMenuFocus | null>(null);
  const viewRef = useRef<TvView>(DEFAULT_TV_VIEW);

  const show = useCallback((next: TvMenuFocus | null) => {
    menuRef.current = next;
    setMenu(next);
  }, []);

  const close = useCallback(() => show(null), [show]);

  const open = useCallback(() => {
    const tile = TV_VIEWS.indexOf(viewRef.current);
    setHintDone(true);
    show({ focus: tile, tile });
  }, [show]);

  const select = useCallback(
    (position: number) => {
      close();
      if (position === TV_MENU_CHANGE_VENUE) {
        // The Connect screen with "forget this venue", as the native menu does, until the in-menu panel (Phase 7).
        window.location.replace(marketingHref("/tv-app?change=1"));
      } else if (position === TV_MENU_RELOAD) {
        window.location.reload();
      } else {
        const next = TV_VIEWS[position];
        if (!next) return;
        viewRef.current = next;
        rememberTvView(next);
        setView(next);
      }
    },
    [close],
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
      const current = menuRef.current;
      // A held button opens the menu once and never picks by repeating.
      if (event.repeat && (!current || isOk)) return;
      if (!current) open();
      else if (isOk) select(current.focus);
      else show(moveTvMenuFocus(current, event.key));
    };
    window.addEventListener("keydown", onKeyDown);
    const unregister = registerTvRemote({
      back: () => {
        if (!menuRef.current) return false;
        close();
        return true;
      },
      menu: () => {
        if (menuRef.current) close();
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
  }, [available, close, open, select, show]);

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
  };
};
