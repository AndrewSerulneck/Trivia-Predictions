"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { INITIAL_TV_REMINDERS, reduceTvReminders, tvReminderChip, type TvReminderAction } from "@/lib/tvReminders";
import type { TvView } from "@/lib/tvView";
import type { VenueScreenState } from "@/lib/venueScreen";

/** What the remote's handlers (`useTvMenu`) need to know about a pop-up, answered at once. */
export type TvPopupControls = {
  isUp: () => boolean;
  show: () => void;
  dismiss: () => void;
  /** A screen was picked from the menu. */
  picked: () => void;
};

type TvRemindersOptions = {
  enabled: boolean;
  state: VenueScreenState;
  nowMs: number;
  /** What the TV is set to (the menu's choice). */
  view: TvView;
  menuOpen: boolean;
  introPlaying: boolean;
  controlsRef: RefObject<TvPopupControls | null>;
};

// Holds the pop-ups' memory for the page's life; the rules are all in lib/tvReminders.ts.
export const useTvReminders = ({
  enabled,
  state,
  nowMs,
  view,
  menuOpen,
  introPlaying,
  controlsRef,
}: TvRemindersOptions) => {
  const [memory, setMemory] = useState(INITIAL_TV_REMINDERS);
  const memoryRef = useRef(INITIAL_TV_REMINDERS);

  const dispatch = useCallback((action: TvReminderAction) => {
    const next = reduceTvReminders(memoryRef.current, action);
    if (next === memoryRef.current) return;
    memoryRef.current = next;
    setMemory(next);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    dispatch({ type: "tick", nowMs, view, state, canShow: !introPlaying && !menuOpen });
  }, [dispatch, enabled, introPlaying, menuOpen, nowMs, state, view]);

  useEffect(() => {
    if (!enabled) return;
    controlsRef.current = {
      isUp: () => memoryRef.current.popup !== null,
      show: () => dispatch({ type: "accept" }),
      dismiss: () => dispatch({ type: "dismiss" }),
      picked: () => dispatch({ type: "picked" }),
    };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef, dispatch, enabled]);

  return {
    /** What to ask the server for: "Show now" over what the TV is set to. */
    view: memory.override?.view ?? view,
    popup: memory.popup,
    chip: enabled ? tvReminderChip(memory, view, state, nowMs) : null,
    switchCard: memory.switchCard,
  };
};
