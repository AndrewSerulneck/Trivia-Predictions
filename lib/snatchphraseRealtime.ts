"use client";

// The open game page's live copy of its room (docs/snatchphrase-plan.md Phase 3). Broadcasts bring each change; at every
// clock boundary a jittered kick covers a missing one; a slow safety poll covers the rest. A hidden page asks for
// nothing, so a phone in a pocket never keeps a room awake.

import { useCallback, useEffect, useRef, useState } from "react";
import { nextDieClockSample, type DieClockSample } from "@/lib/categoryBlitzLetterDie";
import {
  applySnatchphraseEvent,
  DISCONNECTED_POLL_MS,
  kickDelayMs,
  KICK_RETRY_MS,
  mergeSnatchphraseState,
  SAFETY_POLL_MS,
} from "@/lib/snatchphraseLive";
import type { SnatchphraseGuessReply, SnatchphraseStateReply, SnatchphraseTransport } from "@/lib/snatchphraseTransport";
import type { SnatchphrasePublicState } from "@/types";

const hidden = (): boolean => document.visibilityState === "hidden";

export const useSnatchphraseGame = (transport: SnatchphraseTransport) => {
  const [state, setState] = useState<SnatchphrasePublicState | null>(null);
  /** Server clock minus this phone's. */
  const [offsetMs, setOffsetMs] = useState(0);
  const [offline, setOffline] = useState(false);
  const [connected, setConnected] = useState(false);
  const sampleRef = useRef<DieClockSample | null>(null);
  const offsetRef = useRef(0);

  const take = useCallback((reply: SnatchphraseStateReply | SnatchphraseGuessReply, sentAtMs: number): void => {
    if (!reply.ok) {
      // A refusal still means the connection works.
      setOffline(reply.status === 0 || reply.status >= 500);
      return;
    }
    setOffline(false);
    const sample = nextDieClockSample(sampleRef.current, {
      serverNowMs: reply.state.serverNowMs,
      sentAtMs,
      receivedAtMs: Date.now(),
    });
    if (sample) {
      sampleRef.current = sample;
      offsetRef.current = sample.offsetMs;
      setOffsetMs(sample.offsetMs);
    }
    setState((prev) => mergeSnatchphraseState(prev, reply.state));
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    const sentAtMs = Date.now();
    take(await transport.load(), sentAtMs);
  }, [take, transport]);

  useEffect(() => {
    // Deferred, so no state is set while the effect runs.
    void Promise.resolve().then(refresh);
    const onVisible = () => {
      if (!hidden()) void refresh();
    };
    const onOffline = () => setOffline(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    window.addEventListener("offline", onOffline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      window.removeEventListener("offline", onOffline);
    };
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!hidden()) void refresh();
    }, connected ? SAFETY_POLL_MS : DISCONNECTED_POLL_MS);
    return () => window.clearInterval(timer);
  }, [connected, refresh]);

  const channelName = state?.realtimeChannel ?? "";
  useEffect(() => {
    if (!channelName) return;
    let dropped = false;
    let joined = false;
    const stop = transport.subscribe(
      channelName,
      (event, payload) => setState((prev) => applySnatchphraseEvent(prev, event, payload)),
      (isConnected) => {
        setConnected(isConnected);
        if (!isConnected) {
          dropped = joined;
          return;
        }
        joined = true;
        // Back after a drop: whatever was sent meanwhile is gone.
        if (dropped) void refresh();
        dropped = false;
      },
    );
    return () => {
      stop();
      setConnected(false);
    };
  }, [channelName, refresh, transport]);

  const dueAtMs = state?.phaseEndsAtMs ?? null;
  const phase = state?.phase;
  const puzzleId = state?.puzzle?.id;
  useEffect(() => {
    if (dueAtMs === null) return;
    let cancelled = false;
    let timer = 0;
    let tries = 0;
    const fire = async () => {
      // A hidden page catches up when it is looked at again.
      if (hidden()) return;
      const sentAtMs = Date.now();
      const reply = await transport.kick();
      take(reply, sentAtMs);
      if (!cancelled && tries < KICK_RETRY_MS.length) {
        timer = window.setTimeout(fire, KICK_RETRY_MS[tries]);
        tries += 1;
      }
    };
    // Any change to the room (a broadcast, a reply) clears this and sets the next one.
    timer = window.setTimeout(fire, kickDelayMs(dueAtMs, offsetRef.current, Date.now(), Math.random()));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dueAtMs, phase, puzzleId, take, transport]);

  const sendingRef = useRef(false);
  const [sending, setSending] = useState(false);
  /** One guess at a time. Null when one is already on its way. */
  const submit = useCallback(
    async (id: string, guess: string): Promise<SnatchphraseGuessReply | null> => {
      if (sendingRef.current) return null;
      sendingRef.current = true;
      setSending(true);
      try {
        const sentAtMs = Date.now();
        const reply = await transport.guess(id, guess);
        take(reply, sentAtMs);
        return reply;
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [take, transport],
  );

  return { state, offsetMs, offline, sending, submit };
};
