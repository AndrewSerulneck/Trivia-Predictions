"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CrowdSourcedScreens } from "@/components/crowd-sourced/CrowdSourcedScreens";
import { NightRoom } from "@/components/crowd-sourced/night/NightRoom";
import { Screen } from "@/components/crowd-sourced/Screen";
import { HightopLoader } from "@/components/ui/HightopLoader";
import type { CrowdSourcedApi } from "@/lib/crowdSourced/client";
import { createNightApi } from "@/lib/crowdSourced/nights/client";
import type { NightPayload } from "@/lib/crowdSourced/nights/live";
import { clockTime } from "@/lib/crowdSourced/nights/words";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const Offer = ({ payload, onOpen }: { payload: NightPayload | null; onOpen: () => void }) => {
  if (payload?.night) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={`tp-player-hit-target tp-player-pressable flex min-h-[68px] w-full shrink-0 items-center justify-between gap-3 !px-4 !py-2 text-left ${THEME.card}`}
      >
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[18px] font-black">Game night</span>
          <span className={`text-[15px] font-bold ${THEME.sub}`}>
            {payload.night.round ? `Game ${payload.night.round} is on` : clockTime(payload.night.startsAt)}
          </span>
        </span>
        <span className={`shrink-0 text-[17px] font-black ${THEME.accent}`}>{payload.night.round ? "Open" : "Join"}</span>
      </button>
    );
  }
  return payload?.next ? (
    <p className={`shrink-0 text-center text-[15px] font-bold ${THEME.sub}`}>Game night at {clockTime(payload.next.startsAt, payload.next.timezone)}</p>
  ) : null;
};

/**
 * Crowd Sourced at a bar with game nights: a player who is in one goes straight back to it. Anyone else gets the game as
 * ever, with tonight's on the first screen. Looked up on arrival, on returning to the page and when the doors open: there
 * is nothing to poll for.
 */
export const NightScreens = ({ api, userId, initialCode }: { api: CrowdSourcedApi; userId: string; initialCode: string | null }) => {
  const nights = useMemo(() => createNightApi(userId), [userId]);
  const [payload, setPayload] = useState<NightPayload | null>(null);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Whether the first look has been answered, one way or the other. */
  const [arrived, setArrived] = useState(false);
  const first = useRef(true);

  const look = useCallback(async () => {
    const result = await nights.look();
    // Without an answer the game goes on as if there were no night. Only an arrival takes a player back to one: later it
    // would pull them out of whatever they are doing.
    if (result.ok) {
      setPayload(result.body);
      if (first.current && result.body.me) setOpen(true);
    }
    first.current = false;
    setArrived(true);
  }, [nights]);

  useEffect(() => {
    if (open) return;
    void Promise.resolve().then(look);
    const onReturn = () => {
      if (document.visibilityState !== "hidden") void look();
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => document.removeEventListener("visibilitychange", onReturn);
  }, [look, open]);

  const opensIn = payload?.next ? payload.next.startsAt - NIGHT.opensBeforeMs - payload.serverNowMs : null;
  useEffect(() => {
    if (open || opensIn === null) return;
    const timer = setTimeout(() => void look(), Math.max(0, opensIn) + 1000);
    return () => clearTimeout(timer);
  }, [look, open, opensIn]);

  const exit = useCallback((message: string | null) => {
    setNotice(message);
    setOpen(false);
  }, []);

  if (open && payload?.night) return <NightRoom api={api} nights={nights} initial={payload} onExit={exit} />;
  // Not before: the game's own arrival would seat them in tonight's game as if it were any other.
  if (!arrived) {
    return (
      <Screen>
        <div className="flex flex-1 items-center justify-center">
          <HightopLoader />
        </div>
      </Screen>
    );
  }
  return (
    <CrowdSourcedScreens
      api={api}
      initialCode={initialCode}
      offer={
        <>
          <Offer payload={payload} onOpen={() => { setNotice(null); setOpen(true); }} />
          {notice ? <p role="status" className="shrink-0 text-center text-[15px] font-bold">{notice}</p> : null}
        </>
      }
    />
  );
};
