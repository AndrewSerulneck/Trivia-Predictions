// A phone's only way to the Snatchphrase routes and channel. Never throws: a dropped connection is an answer like any
// other. The development driver (components/snatchphrase/devTransport.ts) stands in for this shape.

import { SNATCHPHRASE_EVENTS, type SnatchphraseEvent } from "@/lib/snatchphraseLive";
import { supabase } from "@/lib/supabase";
import type { SnatchphraseGuessResult, SnatchphrasePublicState } from "@/types";

export const SNATCHPHRASE_REQUEST_TIMEOUT_MS = 10_000;

export type SnatchphraseFailure = {
  ok: false;
  /** 0 when the request never got an answer. */
  status: number;
  /** The whole answer, for the venue presence overlay. */
  payload: unknown;
};

export type SnatchphraseStateReply = { ok: true; state: SnatchphrasePublicState } | SnatchphraseFailure;
export type SnatchphraseGuessReply = ({ ok: true } & SnatchphraseGuessResult) | SnatchphraseFailure;

export type SnatchphraseTransport = {
  /** The open page's read. It also drives the room. */
  load: () => Promise<SnatchphraseStateReply>;
  /** The nudge at a clock boundary. */
  kick: () => Promise<SnatchphraseStateReply>;
  guess: (puzzleId: string, guess: string) => Promise<SnatchphraseGuessReply>;
  /** Listens to the room. Returns the way to stop. */
  subscribe: (
    channelName: string,
    onEvent: (event: SnatchphraseEvent, payload: unknown) => void,
    onStatus: (connected: boolean) => void,
  ) => () => void;
};

const send = async <T extends { ok: true }>(url: string, body?: Record<string, unknown>): Promise<T | SnatchphraseFailure> => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), SNATCHPHRASE_REQUEST_TIMEOUT_MS);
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
export const subscribeSnatchphraseChannel: SnatchphraseTransport["subscribe"] = (channelName, onEvent, onStatus) => {
  const client = supabase;
  if (!client) return () => {};
  let active = true;
  let channel = client.channel(channelName);
  for (const event of SNATCHPHRASE_EVENTS) {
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

export const createSnatchphraseTransport = (venueId: string, userId: string): SnatchphraseTransport => ({
  load: () =>
    send<Extract<SnatchphraseStateReply, { ok: true }>>(
      `/api/snatchphrase/state?venueId=${encodeURIComponent(venueId)}&userId=${encodeURIComponent(userId)}`,
    ),
  kick: () => send<Extract<SnatchphraseStateReply, { ok: true }>>("/api/snatchphrase/kick", { venueId, userId }),
  guess: (puzzleId, guess) =>
    send<Extract<SnatchphraseGuessReply, { ok: true }>>("/api/snatchphrase/guess", { venueId, userId, puzzleId, guess }),
  subscribe: subscribeSnatchphraseChannel,
});
