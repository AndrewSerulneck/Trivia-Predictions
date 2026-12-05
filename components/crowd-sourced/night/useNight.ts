"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrivateChannel } from "@/components/crowd-sourced/usePrivateChannel";
import type { ApiFailure, ApiResult } from "@/lib/crowdSourced/client";
import { HEARTBEAT_MS } from "@/lib/crowdSourced/live";
import type { NightApi } from "@/lib/crowdSourced/nights/client";
import { NIGHT_EVENT, type NightBroadcast, type NightPayload } from "@/lib/crowdSourced/nights/live";

/** Phones ask for the next round one after another, so one request usually does it. */
export const NIGHT_STAGGER_MS = 300;
const STAGGER_MAX_MS = 6_000;
/** A round that still hasn't started is asked for again after this long. */
const AGAIN_MS = 2_000;

const visible = (): boolean => document.visibilityState !== "hidden";

const memberIds = (payload: NightPayload): string[] =>
  payload.night?.teams.flatMap((t) => t.members.filter((m) => m.here).map((m) => m.id)) ?? [];

/**
 * The night this player is in, kept current: changes arrive on its private channel, and this phone says it is here, asks
 * for what is due when the clock runs out, and looks again on returning to the page. A hidden page sends nothing. While
 * `resting` (a game is on screen, whose own heartbeats count) it only listens.
 */
export const useNight = (api: NightApi, initial: NightPayload, resting: boolean, onFailure: (failure: ApiFailure) => void) => {
  const [payload, setPayload] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [offsetMs, setOffsetMs] = useState(() => initial.serverNowMs - Date.now());
  const current = useRef(initial);
  const asking = useRef(false);
  const gone = useRef(false);
  const fail = useRef(onFailure);
  useEffect(() => {
    fail.current = onFailure;
  });
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const show = useCallback((next: NightPayload) => {
    const before = current.current;
    const older = before.night?.id === next.night?.id && (next.night?.version ?? 0) < (before.night?.version ?? 0);
    if (gone.current || older) return;
    current.current = next;
    setPayload(next);
    setOffsetMs(next.serverNowMs - Date.now());
  }, []);

  const take = useCallback(
    (result: ApiResult<NightPayload>): ApiFailure | null => {
      if (gone.current) return null;
      if (result.ok) {
        setOffline(false);
        show(result.body);
        return null;
      }
      setOffline(result.status === 0 || result.status >= 500);
      fail.current(result);
      return result;
    },
    [show],
  );

  const nightId = payload.night?.id ?? "";
  const seated = payload.me !== null;
  const over = payload.night?.phase === "over";

  const tick = useCallback(async () => {
    if (asking.current || gone.current || !visible()) return;
    asking.current = true;
    // Before sitting down there is nothing to keep alive, and maybe no night yet: just look.
    const result = seated ? await api.tick(nightId) : await api.look();
    asking.current = false;
    take(result);
  }, [api, nightId, seated, take]);

  // Here, every twenty seconds, and at once when there is something new to ask.
  useEffect(() => {
    if (resting || over) return;
    void Promise.resolve().then(tick);
    const beat = setInterval(() => void tick(), HEARTBEAT_MS);
    const onReturn = () => void tick();
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    return () => {
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [over, resting, tick]);

  const deadlineAt = payload.night?.deadlineAt ?? null;
  useEffect(() => {
    if (resting || over || deadlineAt === null) return;
    const place = Math.max(0, memberIds(current.current).indexOf(current.current.me?.memberId ?? ""));
    const left = deadlineAt - (Date.now() + offsetMs);
    const wait = left > 0 ? left + Math.min(STAGGER_MAX_MS, place * NIGHT_STAGGER_MS) : AGAIN_MS;
    const timer = setTimeout(() => void tick(), wait);
    return () => clearTimeout(timer);
    // `payload` too: an answer that changed nothing asks again.
  }, [deadlineAt, offsetMs, over, payload, resting, tick]);

  usePrivateChannel(
    over ? null : payload.channel,
    NIGHT_EVENT,
    (message) => {
      const { night, serverNowMs } = message as NightBroadcast;
      const before = current.current;
      if (!night || !(night.version > (before.night?.version ?? 0))) return;
      const mine = night.teams.find((t) => t.members.some((m) => m.id === before.me?.memberId));
      show({ ...before, night, serverNowMs, me: before.me && mine ? { ...before.me, team: mine.id } : null });
    },
    (live) => {
      if (live && !resting) void tick();
    },
  );

  return { payload, offline, offsetMs, take, tick };
};
