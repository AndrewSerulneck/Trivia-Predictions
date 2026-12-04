// A phone's guess at the server's clock (docs/crowd-sourced-plan.md §7). Countdowns and deadlines use it, never the
// phone's own time, which can be minutes out.

export interface ClockGuess {
  /** Server time minus this phone's time. */
  offsetMs: number;
  /** How long the request behind it took: the guess can be wrong by up to half of this. */
  rttMs: number;
  takenAtMs: number;
}

/** A slower request never replaces a quicker one's guess until the quicker one is this old. */
export const CLOCK_MAX_AGE_MS = 60_000;

/** From an answered request. An answer that waited for the judge is too slow to say much, and loses to any quicker one. */
export const clockFromRequest = (
  prev: ClockGuess | null,
  reading: { serverNowMs: number; sentAtMs: number; receivedAtMs: number },
): ClockGuess | null => {
  const { serverNowMs, sentAtMs, receivedAtMs } = reading;
  const rttMs = receivedAtMs - sentAtMs;
  if (!Number.isFinite(serverNowMs) || rttMs < 0) return prev;
  const next = { offsetMs: Math.round(serverNowMs - (sentAtMs + receivedAtMs) / 2), rttMs, takenAtMs: receivedAtMs };
  if (!prev) return next;
  // They can't both be right: this phone's clock was changed in between.
  const disagree = Math.abs(next.offsetMs - prev.offsetMs) > (next.rttMs + prev.rttMs) / 2 + 250;
  return disagree || rttMs <= prev.rttMs || receivedAtMs - prev.takenAtMs > CLOCK_MAX_AGE_MS ? next : prev;
};

/** A message takes time to arrive, so the server's clock is at least this far on. It can only move the guess forward. */
export const clockFromMessage = (prev: ClockGuess | null, serverNowMs: number, receivedAtMs: number): ClockGuess | null => {
  if (!Number.isFinite(serverNowMs)) return prev;
  const least = serverNowMs - receivedAtMs;
  if (!prev) return { offsetMs: least, rttMs: Number.MAX_SAFE_INTEGER, takenAtMs: receivedAtMs };
  return least > prev.offsetMs ? { ...prev, offsetMs: least } : prev;
};

export const serverNow = (guess: ClockGuess | null, phoneNowMs: number): number => phoneNowMs + (guess?.offsetMs ?? 0);

export const secondsLeft = (deadlineAt: number, nowMs: number): number => Math.max(0, Math.ceil((deadlineAt - nowMs) / 1000));

export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
