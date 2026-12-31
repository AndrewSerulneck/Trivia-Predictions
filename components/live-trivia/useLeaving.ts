"use client";

import { useEffect, useRef } from "react";
import {
  AWAY_GRACE_MS, afterLeaving, recallLiveTrivia, rememberLiveTrivia, type Leaving, type LiveTriviaMemory, type QuestionStatus,
} from "@/lib/liveTriviaPresence";

type Now = {
  /** This player's game, "" before one is on (liveTriviaGame). */
  game: string;
  /** The question on the phone, "" for none, and how it stands. */
  questionKey: string;
  status: QuestionStatus;
  /** When it stops taking answers, by the phone's clock. 0 when it takes none. */
  endsAt: number;
  /** The question was left for too long, and is still on. */
  onForfeit: (key: string) => void;
  /** They are looking again. */
  onBack: () => void;
  /** The page was closed or reloaded in this game. */
  onReopen: (memory: LiveTriviaMemory) => void;
};

/**
 * Notices the player leaving and coming back, and lets lib/liveTriviaPresence.ts decide.
 *
 * Time away is measured by the clock. An iPhone freezes a hidden page, and lets its timers go when it is shown again, before or
 * after the page hears that it is visible: a timer that fires proves nothing.
 */
export const useLeaving = (now: Now): void => {
  const latest = useRef(now);
  useEffect(() => {
    latest.current = now;
  });

  useEffect(() => {
    let left: Leaving | null = null;
    /** The game whose memory says that they left. */
    let notedGame = "";
    let timer: number | undefined;

    const decide = () => {
      const { questionKey: key, endsAt, onForfeit } = latest.current;
      const at = Date.now();
      if (!left || afterLeaving({ left, backAt: at, now: at, key, endsAt }) !== "forfeit") return;
      left = { ...left, status: "forfeited" };
      onForfeit(key);
    };
    const leave = () => {
      if (left) return;
      const { game, questionKey: key, status } = latest.current;
      left = { key, status, at: Date.now() };
      if (status !== "open") return;
      notedGame = game;
      rememberLiveTrivia(game, { leaving: { key, at: left.at } });
      // For a browser that keeps running in the background.
      timer = window.setTimeout(decide, AWAY_GRACE_MS + 50);
    };
    const back = () => {
      if (!left || document.visibilityState !== "visible") return;
      window.clearTimeout(timer);
      decide();
      // Only what `leave` wrote: having a memory at all means they are in the game, and someone who waits isn't yet.
      if (notedGame && latest.current.game === notedGame) rememberLiveTrivia(notedGame, { leaving: null });
      notedGame = "";
      left = null;
      latest.current.onBack();
    };
    const onVisibility = () => (document.visibilityState === "visible" ? back() : leave());

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", back);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", back);
    };
  }, []);

  // The first word from the server after the page was opened.
  const { game } = now;
  useEffect(() => {
    const memory = recallLiveTrivia(game);
    if (!memory) return;
    const { questionKey: key, endsAt, onForfeit, onReopen } = latest.current;
    const left: Leaving | null = memory.leaving && { ...memory.leaving, status: "open" };
    rememberLiveTrivia(game, { leaving: null });
    onReopen(memory);
    // Away until the page began to load, however long that takes on the bar's Wi-Fi.
    if (left && afterLeaving({ left, backAt: performance.timeOrigin, now: Date.now(), key, endsAt }) === "forfeit") onForfeit(key);
  }, [game]);
};
