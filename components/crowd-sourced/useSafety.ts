"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ApiResult, SafetyAction } from "@/lib/crowdSourced/client";
import type { Blocked, GamePayload, TickPayload } from "@/lib/crowdSourced/live";
import { hideSeats, noteTexts, type TextsSeen } from "@/lib/crowdSourced/safety";

/** Report or block, as a screen asks for it: what the player typed is added here. */
export type SafetyRequest = Omit<Extract<SafetyAction, { type: "report" }>, "texts"> | Extract<SafetyAction, { type: "block" }>;

/** Whom this player hid (Phase 12.1). Kept apart from the game: a message to everybody can't say, only an answer to this phone. */
export const useBlocked = (initial: GamePayload) => {
  const [blocked, setBlocked] = useState<Blocked>(() => initial.blocked ?? { any: false, seats: [] });
  const any = useRef(blocked.any);
  const learn = useCallback((body: GamePayload | TickPayload | undefined) => {
    if (!body || !("blocked" in body) || !body.blocked) return;
    any.current = body.blocked.any;
    setBlocked(body.blocked);
  }, []);
  return { blocked: blocked.seats, hidesAny: any, learn };
};

/** The game without what this player hid, and the way to report or hide somebody. */
export const useSafety = (
  game: GamePayload,
  blocked: readonly string[],
  send: (action: SafetyAction) => Promise<ApiResult<GamePayload>>,
) => {
  const seen = useRef<TextsSeen>({});
  useEffect(() => {
    seen.current = noteTexts(seen.current, game);
  }, [game]);
  const shown = useMemo(() => hideSeats(game, blocked), [game, blocked]);
  /** True when it got there. Works after the game is over too. */
  const protect = useCallback(
    async (action: SafetyRequest): Promise<boolean> =>
      (await send(action.type === "report" ? { ...action, texts: seen.current[action.seatId] ?? [] } : action)).ok,
    [send],
  );
  return { shown, protect };
};
