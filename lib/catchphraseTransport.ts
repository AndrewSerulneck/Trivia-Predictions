// A phone's only way to the Catchphrase routes and channel. Never throws: a dropped connection is an answer like any
// other. The development driver (components/catchphrase/devTransport.ts) stands in for this shape.

import { CATCHPHRASE_EVENTS, type CatchphraseEvent } from "@/lib/catchphraseLive";
import { supabase } from "@/lib/supabase";
import type { CatchphraseGuessResult, CatchphrasePublicState } from "@/types";

export const CATCHPHRASE_REQUEST_TIMEOUT_MS = 10_000;

export type CatchphraseFailure = {
  ok: false;
  /** 0 when the request never got an answer. */
  status: number;
  /** The whole answer, for the venue presence overlay. */
  payload: unknown;
};

export type CatchphraseStateReply = { ok: true; state: CatchphrasePublicState } | CatchphraseFailure;
export type CatchphraseGuessReply = ({ ok: true } & CatchphraseGuessResult) | CatchphraseFailure;

export type CatchphraseTransport = {
  /** The open page's read. It also drives the room. */
  load: () => Promise<CatchphraseStateReply>;
  /** The nudge at a clock boundary. */
  kick: () => Promise<CatchphraseStateReply>;
  guess: (puzzleId: string, guess: string) => Promise<CatchphraseGuessReply>;
  /** Listens to the room. Returns the way to stop. */
  subscribe: (
    channelName: string,
    onEvent: (event: CatchphraseEvent, payload: unknown) => void,
    onStatus: (connected: boolean) => void,
  ) => () => void;
};

const send = async <T extends { ok: true }>(url: string, body?: Record<string, unknown>): Promise<T | CatchphraseFailure> => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CATCHPHRASE_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: abort.signal,
      ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const payload: unknown = await response.json().catch(() => null);
    const answer = payload as { ok?: unknown; state?: unknown } | null;
    if (response.ok && answer?.ok === true && typeof answer.state === "object" && answer.state !== null) return payload as T;
    return { ok: false, status: response.status, payload };
  } catch {
    return { ok: false, status: 0, payload: null };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Listens to a room's channel (phones and the TV). Returns the way to stop. Carries only what the server broadcast:
 * letters already due, and the phrase once a puzzle is over.
 */
export const subscribeCatchphraseChannel: CatchphraseTransport["subscribe"] = (channelName, onEvent, onStatus) => {
  const client = supabase;
  if (!client) return () => {};
  let active = true;
  let channel = client.channel(channelName);
  for (const event of CATCHPHRASE_EVENTS) {
    channel = channel.on("broadcast", { event }, (message) => {
      if (active) onEvent(event, message.payload);
    });
  }
  channel.subscribe((status) => {
    if (active) onStatus(status === "SUBSCRIBED");
  });
  return () => {
    active = false;
    void client.removeChannel(channel);
  };
};

export const createCatchphraseTransport = (venueId: string, userId: string): CatchphraseTransport => ({
  load: () =>
    send<Extract<CatchphraseStateReply, { ok: true }>>(
      `/api/catchphrase/state?venueId=${encodeURIComponent(venueId)}&userId=${encodeURIComponent(userId)}`,
    ),
  kick: () => send<Extract<CatchphraseStateReply, { ok: true }>>("/api/catchphrase/kick", { venueId, userId }),
  guess: (puzzleId, guess) =>
    send<Extract<CatchphraseGuessReply, { ok: true }>>("/api/catchphrase/guess", { venueId, userId, puzzleId, guess }),
  subscribe: subscribeCatchphraseChannel,
});
