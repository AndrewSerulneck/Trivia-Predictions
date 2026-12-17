# Crowd Sourced TV display — CR1 handoff (code review of Phases 0–7, done 2026-12-14)

## For Andrew

**Nothing unsafe found.** The TV never gets anything secret: no team suggestions, no typing, no Closing Time answer before
it's revealed, no hidden answer. Nobody but the server can put words on a bar's TV. The new sign-in hop can only lead to the
game, so it can't be used to send people to another website. The new "Game sounds" save checks that the partner owns the
venue before it writes. All tests pass.

**Two things to fix before this ships:**

1. **A regular can't join from the TV.** Someone who last played at another bar and is still signed in scans this bar's TV
   QR and gets "No game with that code." The "Play Crowd Sourced" QR is worse: it opens a game at their *old* bar, and that
   game shows on the old bar's TV. The QRs don't say which bar they're at, and the game looks only at the player's saved
   bar. Fix: the TV's QRs carry the bar, and the game moves the player to this bar first (with the usual location check).
   (CR1.1)
2. **Every partner would see a "Game sounds" switch** that does nothing while Crowd Sourced is off for the public. Fix:
   show it only once the game is on. (CR1.2, with proper tests for its save.)

Also noted for the real-TV rehearsal (Phase 8): a TV whose clock is wrong may cut the turn clock or the winner screen
short, the same as other games on the TV. We check each TV's clock there.

**Not live.** Nothing pushed, deployed or changed in the database by this review.

**Needs you:** say go for CR1.1 and CR1.2. Still open from before: keep or drop the sounds
(https://claude.ai/artifact/68QU4jGdkNSUj2VNYuFcNo).

## For the next agent

### 1. Next phase
**CR1.1** (Opus 5.5 / high), then **CR1.2** (Sonnet 5.5 / medium), both **awaiting Andrew's OK**. Their full specs, with the
tests that must fail first, are in the plan §9 "CR1.1" and "CR1.2". Then **Ship** (Sonnet 5.5 / low): one PR for Phases 0–7
and CR1.1–CR1.2, CI once, merge. No migration is left to apply. Out of scope: screen design changes, game nights' TV (D12),
the clock pattern (F5, a Phase 8 check only).

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. Code under review:
  `6f38c102` (merge base with `main`) to `2c0496ad` (Phase 6). This review adds one docs commit (plan + this note).
  Nothing pushed; no PR.
- Production: no change by CR1. Already applied by earlier phases: `20261214011217`, `20261214011219`, `20261214130753`,
  `20261214132910` (see those phases' handoffs).
- The main checkout (`feat/tv-remote-control`) has an untracked, stale copy of the plan. Use the worktree's.
- Several sessions have shared this worktree: commit only your own paths.

### 3. Decisions
- No finding was fixed in CR1 (CLAUDE.md: fixes wait for Andrew's OK). F4 gets no phase (column is applied; the Phase 6
  handoff already says never drop it). F5 is a Phase 8 checklist item, not a phase: the same server-vs-TV clock pattern is
  used by every display screen, and it's unverified that any real TV is off.
- No finding is a live security hole, data leak, wrong points or lost picks (nothing here is deployed), so nothing jumps the
  queue.

### 4. What was reviewed and found sound
Full list in the plan §9 "CR1": channel payload = the read (one builder, `tvGame`), `tvView` boundary (`onStage`,
`shownText`), the private listen-only channel policy, all four migrations' grants, the `?cs=` redirect (no open redirect;
every JoinFlow exit carries it), `selectVenueScreenState` precedence (D8, D121), fx keys (no collisions; sound claimed
whether on or off), the sound route (auth → body → venue check → scoped write), sound never on `intro=0`.

### 5. Facts and traps
- `crowd_sourced_find` and `crowd_sourced_lobbies` (`20261130132017_crowd_sourced_games.sql`) look only at
  `users.venue_id`. That's the root of F1; CR1.1 must not change that rule (codes work only at the player's own bar) but
  must move the player to the scanned bar first, through JoinFlow's existing `/?v=` hop (`signInListPath` in
  `lib/pushLanding.ts` is the same hop for pushes).
- `proxy.ts` puts `v` on its sign-in redirect only for `/venue/<id>` paths (`getVenueIdFromPath`, line 161). CR1.1 adds `v`
  from `/crowd-sourced?v=` to the same redirect; the gate itself must not change.
- Presence enforcement (`maybeRequireActiveVenuePresence`) is a switch; with it off, F1's Play path silently opens a game at
  the old bar.
- `tests/crowd-sourced-server-contract.test.ts` and `tests/crowd-sourced-originality-contract.test.ts` scan comments too
  (see Phase 6 handoff §5).

### 6. Verified
- `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npm run test`: 708 files passed, 1 skipped (run 2026-12-14 in the
  worktree at `2c0496ad`).
- F1 confirmed by reading the SQL and the route path (`proxy.ts` → `/crowd-sourced` → `joinLobby` → `findGame`); not yet
  seen on a real phone. F2 confirmed in the page source (no flag check). F5 plausible, unverified.
- Not run: `npm run test:crowd-sourced-sql` (no SQL changed in this review), browser checks.

### 7. Open questions for Andrew
Go for CR1.1 and CR1.2. Keep or drop sound (plan §8 question 2). Phase 8 venue and time (plan §8 question 3).

### 8. First steps
On Andrew's OK: read the plan §9 CR1.1, write its three failing tests in `tests/crowd-sourced-join-return.test.ts`, then the
fix. CR1.2 is independent and can go first or after; both commit locally, then Ship pushes once.
