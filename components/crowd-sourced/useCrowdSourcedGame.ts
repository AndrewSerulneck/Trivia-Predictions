"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAward } from "@/components/crowd-sourced/useAward";
import { useDeadline } from "@/components/crowd-sourced/useDeadline";
import { useBlocked, useSafety } from "@/components/crowd-sourced/useSafety";
import { usePrivateChannel } from "@/components/crowd-sourced/usePrivateChannel";
import { newId, type ApiFailure, type ApiResult, type CrowdSourcedApi, type LobbyAction, type SafetyAction } from "@/lib/crowdSourced/client";
import { clockFromMessage, clockFromRequest, serverNow, type ClockGuess } from "@/lib/crowdSourced/clock";
import {
  GAME_EVENT, HEARTBEAT_MS, TEAM_EVENT, type GameBroadcast, type GamePayload, type SuggestionBroadcast, type TickPayload,
} from "@/lib/crowdSourced/live";
import { hearMoments, openMoments } from "@/lib/crowdSourced/moments";
import { askKey, hearIdeas, isOverPhase, seatNow, type HeardIdea, type SentAnswer } from "@/lib/crowdSourced/seat";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

/**
 * One game, kept current (docs/crowd-sourced-plan.md §7). Changes arrive on the game's private channel and teammates'
 * ideas on the team's. This phone asks the server to move on when a clock runs out, sends a heartbeat when it has been
 * quiet, reads again on returning to the page, and polls only while the channel is down. A hidden page sends nothing, so
 * a locked phone is rightly seen as away. Once the game is over it asks only what this player earned.
 */

/** Only while the channel is down and the page is on screen. */
export const FALLBACK_POLL_MS = 10_000;

/** A phone the others took for gone says it's back at most this often. */
export const RETURN_EVERY_MS = 5_000;

/** An answer that never reached the server is sent again, as the same answer, while its question is still open. */
const RESEND = { tries: 3, waitMs: 500 } as const;

/** Smaller changes to the clock guess aren't worth drawing the screen again. */
const CLOCK_STEP_MS = 50;

const GONE = new Set(["no_game", "gone", "not_in_game", "not_available"]);

const visible = (): boolean => document.visibilityState !== "hidden";

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** The request may never have arrived, or the server couldn't act on it. */
const lost = (failure: ApiFailure): boolean => failure.status === 0 || failure.status >= 500;

export interface CrowdSourcedGameInput {
  api: CrowdSourcedApi;
  initial: GamePayload;
  /** The game ended for this player. `code` says why, when there is something to say. */
  onGone: (code: string | null) => void;
  onPresenceFailure: (payload: unknown) => void;
}

/** Null: it got there. Otherwise the refusal's code, "" when there's nothing to say about it. */
export type Sent = string | null;

const ideasIn = ({ view, me }: GamePayload): HeardIdea[] =>
  view.turnKey && me ? me.suggestions.map((suggestion) => ({ turnKey: view.turnKey ?? "", suggestion })) : [];

const answerIn = ({ view, me }: GamePayload): SentAnswer | null => (me?.myAnswer ? { askKey: askKey(view), text: me.myAnswer } : null);

export const useCrowdSourcedGame = ({ api, initial, onGone, onPresenceFailure }: CrowdSourcedGameInput) => {
  const { gameId } = initial;
  const seatId = initial.me?.seatId ?? null;
  const [game, setGame] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offsetMs, setOffsetMs] = useState(() => initial.serverNowMs - Date.now());
  const [heard, setHeard] = useState<HeardIdea[]>(() => ideasIn(initial));
  const [sent, setSent] = useState<SentAnswer | null>(() => answerIn(initial));
  const [moments, setMoments] = useState(() => openMoments(initial.view));
  const { blocked, hidesAny, learn } = useBlocked(initial);

  const current = useRef(initial);
  const clock = useRef<ClockGuess | null>(null);
  /** Set once this player is out, so nothing late brings the game back. */
  const done = useRef(false);
  const live = useRef(false);
  const reading = useRef<"no" | "yes" | "again">("no");
  const acting = useRef(false);
  const returnedAt = useRef(0);
  const heartbeat = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beatNow = useRef<() => void>(() => {});
  const callbacks = useRef({ onGone, onPresenceFailure });
  useEffect(() => {
    callbacks.current = { onGone, onPresenceFailure };
  });

  const over = useCallback(() => done.current || isOverPhase(current.current.view.phase), []);

  const gone = useCallback((code: string | null) => {
    if (done.current) return;
    done.current = true;
    callbacks.current.onGone(code);
  }, []);

  const setClock = useCallback((guess: ClockGuess | null) => {
    clock.current = guess;
    if (guess) setOffsetMs((before) => (Math.abs(before - guess.offsetMs) < CLOCK_STEP_MS ? before : guess.offsetMs));
  }, []);

  const now = useCallback(() => serverNow(clock.current, Date.now()), []);

  useEffect(() => {
    clock.current ??= clockFromMessage(null, initial.serverNowMs, Date.now());
  }, [initial]);

  /** Every request goes through here: its answer says what time it is on the server. */
  const timed = useCallback(
    async <T extends GamePayload | TickPayload>(request: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> => {
      const sentAtMs = Date.now();
      const result = await request();
      const body: GamePayload | TickPayload | undefined = result.ok ? result.body : result.game;
      if (body) setClock(clockFromRequest(clock.current, { serverNowMs: body.serverNowMs, sentAtMs, receivedAtMs: Date.now() }));
      learn(body);
      return result;
    },
    [learn, setClock],
  );

  /**
   * Starts the quiet period again. Called for a move or a heartbeat, which make the server look at who is present; a
   * plain read doesn't, so polling never puts a heartbeat off.
   */
  const rest = useCallback(() => {
    if (heartbeat.current) clearTimeout(heartbeat.current);
    heartbeat.current = over() ? null : setTimeout(() => beatNow.current(), HEARTBEAT_MS);
  }, [over]);

  /** Puts a newer (or equally new) game on screen. */
  const show = useCallback(
    (next: GamePayload): boolean => {
      if (done.current || next.view.version < current.current.view.version) return false;
      current.current = next;
      setGame(next);
      const at = now();
      setMoments((log) => hearMoments(log, next.view, at));
      if (next.view.phase === "abandoned") gone("gone");
      // Left, from another tab.
      else if (next.view.phase !== "complete" && next.view.seats.find((s) => s.id === seatId)?.left) gone(null);
      return true;
    },
    [gone, now, seatId],
  );

  /** A read or a move's answer: also says what this player sent, and what their team did. */
  const take = useCallback(
    (next: GamePayload) => {
      if (!show(next)) return;
      const ideas = ideasIn(next);
      const mine = answerIn(next);
      if (ideas.length) setHeard((h) => hearIdeas(h, ideas));
      if (mine) setSent(mine);
    },
    [show],
  );

  const failed = useCallback(
    (failure: ApiFailure) => {
      if (done.current) return;
      if (extractVenuePresenceFailure(failure.payload)) callbacks.current.onPresenceFailure(failure.payload);
      if (failure.game) take(failure.game);
      if (GONE.has(failure.code)) gone(failure.code);
      setOffline(lost(failure));
    },
    [gone, take],
  );

  const resync = useCallback(async () => {
    if (over()) return;
    // Something changed while a read was on its way: that read may be from before it.
    if (reading.current !== "no") {
      reading.current = "again";
      return;
    }
    do {
      reading.current = "yes";
      const result = await timed(() => api.view(gameId));
      if (done.current) break;
      if (!result.ok) {
        failed(result);
        break;
      }
      setOffline(false);
      take(result.body);
    } while ((reading.current as string) === "again");
    reading.current = "no";
    // Taken for gone while this phone was away: say so now, not in twenty seconds.
    if (takenForGone.current()) beatNow.current();
  }, [api, failed, gameId, over, take, timed]);

  /** The answer to a heartbeat or a deadline. A higher version means a message was missed. */
  const ticked = useCallback(
    (result: ApiResult<GamePayload | TickPayload>) => {
      if (done.current) return;
      if (!result.ok) return failed(result);
      setOffline(false);
      if ("view" in result.body) take(result.body);
      else if (result.body.version > current.current.view.version) void resync();
    },
    [failed, resync, take],
  );

  /** The others were told this phone is gone, and it isn't. */
  const takenForGone = useRef<() => boolean>(() => false);
  useEffect(() => {
    takenForGone.current = () => {
      const mine = current.current.view.seats.find((s) => s.id === seatId);
      return Boolean(mine && !mine.here && !mine.left) && !over() && visible() && Date.now() - returnedAt.current > RETURN_EVERY_MS;
    };
  }, [over, seatId]);

  /** Marks this phone present. A lobby saves that at once; a running game needs telling, or the others still see it gone. */
  const beat = useCallback(async () => {
    if (over() || !visible()) return rest();
    rest();
    const back = current.current.view.phase !== "lobby" && takenForGone.current();
    if (takenForGone.current()) returnedAt.current = Date.now();
    ticked(await (back ? timed(() => api.act(gameId, { type: "return" })) : timed(() => api.advance(gameId))));
  }, [api, gameId, over, rest, ticked, timed]);

  useEffect(() => {
    beatNow.current = () => void beat();
  }, [beat]);

  useEffect(() => {
    done.current = false;
    rest();
    const onReturn = () => {
      if (visible()) void resync();
    };
    const onOffline = () => setOffline(true);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    window.addEventListener("offline", onOffline);
    const poll = setInterval(() => {
      if (!live.current && visible()) void resync();
    }, FALLBACK_POLL_MS);
    return () => {
      done.current = true;
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
      window.removeEventListener("offline", onOffline);
      clearInterval(poll);
      if (heartbeat.current) clearTimeout(heartbeat.current);
    };
  }, [rest, resync]);

  const finished = isOverPhase(game.view.phase);

  const award = useAward(api, gameId, game.view.phase === "complete");

  usePrivateChannel(
    finished ? null : game.channels.game,
    GAME_EVENT,
    (payload) => {
      const message = payload as GameBroadcast;
      const before = current.current;
      if (done.current || typeof message?.view?.version !== "number") return;
      // It got here, so this phone is connected, whatever an earlier request did.
      setOffline(false);
      if (message.view.version <= before.view.version) return;
      setClock(clockFromMessage(clock.current, message.serverNowMs, Date.now()));
      const seated = message.view.seats.some((s) => s.id === seatId);
      // Only the server knows whether somebody new is a player this one hid.
      const stranger = hidesAny.current && message.view.seats.some((s) => !before.view.seats.some((b) => b.id === s.id));
      show({ ...before, ...message, me: seated ? before.me : null });
      // A message says nothing about channels, and a seat that vanished needs the server's word.
      if (!seated || stranger || (before.view.phase === "lobby" && message.view.phase !== "lobby")) void resync();
      else if (takenForGone.current()) beatNow.current();
    },
    (isLive) => {
      live.current = isLive;
      // Whatever changed between the last read and now.
      if (isLive) void resync();
    },
  );

  usePrivateChannel(
    finished ? null : game.channels.team,
    TEAM_EVENT,
    (payload) => {
      const idea = payload as SuggestionBroadcast;
      if (idea?.suggestion?.id) setHeard((h) => hearIdeas(h, [idea]));
    },
    (isLive) => {
      // Ideas sent before it was listening.
      if (isLive && current.current.view.turnKey) void resync();
    },
  );

  const atDeadline = useCallback(
    async (key: string) => {
      rest();
      ticked(await timed(() => api.advance(gameId, key)));
    },
    [api, gameId, rest, ticked, timed],
  );
  useDeadline({ view: game.view, seatId, offsetMs, now, onDue: atDeadline });

  /** Sends until it arrives, as the same answer each time, for as long as `open` says it still can. */
  const deliver = useCallback(
    async (request: () => Promise<ApiResult<GamePayload>>, open: () => boolean): Promise<Sent> => {
      for (let attempt = 1; ; attempt += 1) {
        rest();
        const result = await timed(request);
        if (done.current) return "";
        if (result.ok) {
          setOffline(false);
          take(result.body);
          return null;
        }
        failed(result);
        // Being away from the bar has its own overlay.
        if (!lost(result)) return extractVenuePresenceFailure(result.payload) ? "" : result.code;
        if (attempt >= RESEND.tries || !open()) return "";
        await pause(RESEND.waitMs * attempt);
        if (done.current || !open()) return "";
      }
    },
    [failed, rest, take, timed],
  );

  const submit = useCallback(
    async (text: string): Promise<Sent> => {
      const { view } = current.current;
      const key = view.phaseKey;
      const submissionId = newId();
      setSent({ askKey: askKey(view), text: text.trim() });
      const refused = await deliver(
        () => api.submit(gameId, { phaseKey: key, submissionId, text }),
        () => current.current.view.phaseKey === key,
      );
      // It didn't count, so the screen mustn't say it did.
      if (refused && refused !== "already_answered" && refused !== "stale") setSent(null);
      return refused;
    },
    [api, deliver, gameId],
  );

  const suggest = useCallback(
    (text: string): Promise<Sent> => {
      const { turnKey } = current.current.view;
      const id = newId();
      if (!turnKey) return Promise.resolve("");
      return deliver(
        () => api.suggest(gameId, { id, turnKey, text }),
        () => current.current.view.turnKey === turnKey,
      );
    },
    [api, deliver, gameId],
  );

  /** Null when it worked (or one is already on its way). */
  const act = useCallback(
    async (action: LobbyAction): Promise<ApiFailure | null> => {
      if (acting.current || done.current) return null;
      acting.current = true;
      setBusy(true);
      // Leaving is final: this player's own seat vanishing must not look like a surprise.
      if (action.type === "leave") done.current = true;
      else rest();
      const result = await timed(() => api.act(gameId, action));
      acting.current = false;
      setBusy(false);
      if (action.type === "leave") {
        // Already out counts as left, and so does a game that ended meanwhile.
        if (result.ok || GONE.has(result.code) || result.code === "over") {
          callbacks.current.onGone(null);
          return null;
        }
        done.current = false;
      }
      if (result.ok) {
        setOffline(false);
        take(result.body);
        return null;
      }
      failed(result);
      return result;
    },
    [api, failed, gameId, rest, take, timed],
  );

  const me = useMemo(() => (seatId ? seatNow(game.view, seatId, heard, sent) : null), [game.view, heard, seatId, sent]);
  const everything = useMemo(() => ({ ...game, me }), [game, me]);
  const sendSafety = useCallback((action: SafetyAction) => timed(() => api.act(gameId, action)), [api, gameId, timed]);
  const { shown, protect } = useSafety(everything, blocked, sendSafety);

  /** `people`: everybody's name, hidden players' too. */
  return { game: shown, people: game.people, blocked, protect, award, offline, busy, offsetMs, moments: moments.now, act, submit, suggest };
};
