// Snatchphrase usage baseline (docs/snatchphrase-plan.md Phase 2; Phase 7 records the first evening, Phase 8 compares
// with the cost estimate). This team's Vercel plan can't break usage down by route (no Observability Plus), so each
// server instance counts its own Snatchphrase work and logs ONE summary line at most every 10 minutes:
//   [snatchphrase] minutes=10 rooms=3 state=120 peek=40 kick=95 guess=31 broadcast=88 creditRepair=0 errors=0
// `rooms` is how many distinct rooms this instance served in the window (room ids are never logged), so
// requests ÷ rooms ÷ (minutes / 60) is a per-room-hour rate. Log only: no paid metrics, no database writes.
// Like lib/venueScreenUsageCounter.ts, an instance's last partial window is never logged: compare rates, not totals.

const FLUSH_MS = 10 * 60 * 1000;

export type SnatchphraseUsageKind = "state" | "peek" | "kick" | "guess" | "broadcast" | "creditRepair" | "errors";

const KINDS: readonly SnatchphraseUsageKind[] = ["state", "peek", "kick", "guess", "broadcast", "creditRepair", "errors"];

type CountWindow = { counts: Map<SnatchphraseUsageKind, number>; rooms: Set<string> };

const emptyWindow = (): CountWindow => ({ counts: new Map(), rooms: new Set() });

let current = emptyWindow();
let windowStartMs = Date.now();

/** Counts one unit of Snatchphrase work for `roomId` (kept in memory only to count distinct rooms). */
export const countSnatchphrase = (kind: SnatchphraseUsageKind, roomId: string | null, nowMs: number = Date.now()): void => {
  current.counts.set(kind, (current.counts.get(kind) ?? 0) + 1);
  if (roomId) current.rooms.add(roomId);
  if (nowMs - windowStartMs < FLUSH_MS) return;
  const parts = KINDS.map((k) => `${k}=${current.counts.get(k) ?? 0}`).join(" ");
  console.info(`[snatchphrase] minutes=${Math.round((nowMs - windowStartMs) / 60_000)} rooms=${current.rooms.size} ${parts}`);
  current = emptyWindow();
  windowStartMs = nowMs;
};

/** Test hook. */
export const resetSnatchphraseUsageCounter = (nowMs: number = Date.now()): void => {
  current = emptyWindow();
  windowStartMs = nowMs;
};
