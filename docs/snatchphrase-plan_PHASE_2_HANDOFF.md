# Snatchphrase — Phase 2 handoff (engine, API, Realtime, points)

Written 2026-12-07 by Claude Opus 5.5 (high), the model the plan names for Phase 2.

## Summary for Andrew

The game now runs on the server. It starts a match when a player opens the game page and reveals a letter every
10 seconds for everyone at once. It decides who solved first, pays the points once (Prize bonuses included), and moves
through 5 puzzles to the standings. Then it goes to sleep until someone opens the page again. There's no screen yet
(Phase 3 builds the phone game). **Nothing is live:** the code is behind the Snatchphrase switch, which is off, and the
two database changes are written but **not applied** (they go out together in Phase 7). It's committed on the
the original game branch (PR #82) branch on this computer only. Nothing needs you now.

One small question for later (Phase 5, not now): should your existing "every game" Prizes also count Snatchphrase
points? For now, only a Prize that picks Snatchphrase by name counts them, so no existing Prize changes.

---

## For the next agent

### 1. Next phase, scope

**Phase 3: the phone game UI and keyboard** (Sonnet 5.5 / high). Plan: `docs/snatchphrase-plan.md` §Phase 3. Build
`/snatchphrase` on top of the API below. **Out of scope:** venue tile (5), TV (4.1/4.2), real content (C1, private writer
repo, can run in parallel). Don't change the engine's contract without updating this note and the plan.

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  the original game branch (PR #82) (cut from `origin/main` at `cf781eea`). Commits: Phase 1 (`9cee9e56`) + Phase 2 (this one). **Not
  pushed**, no PR (CLAUDE.md §Batch pushes: push once in Phase 7).
- Database: **nothing applied.** `supabase migration list --project-ref pkmxupsayzshvpirkaav` shows `20261207144209`
  and `20261207150621` as local-only. It also shows **`20261205130000` remote-only** (someone else's, not on main). That
  is still a Phase 7 trap; see the Phase 1 handoff §2.
- The root checkout (`feat/fire-tv-vega`) has other people's uncommitted edits. Never touch it from this branch.

### 3. Decisions made in Phase 2 (don't re-ask)

- **The lifecycle is SQL** (`snatchphrase_drive`), not TypeScript. Reasons: the solve RPC judges on the database clock,
  so the clock that starts puzzles and reveals letters must be the same one; each step is read-then-write and needs a
  per-room lock; and one RPC per kick/GET is the cheapest shape. It holds a transaction-scoped advisory lock per venue
  and does **at most one step per call**. Lock order has no cycles: solve/credit take users → puzzle, while the driver
  takes advisory → puzzle and never locks users. That's why credit repair is **not** in SQL: the driver lists overdue
  solves and `lib/snatchphrase.ts` calls `snatchphrase_credit_points` for each.
- **Reveal order:** TypeScript sends a crypto-random permutation of 0..19 (`randomShuffle`, `crypto.getRandomValues`,
  rejection-sampled). SQL keeps the entries below the letter count, in order. SQL refuses anything that isn't a
  permutation.
- **Bank `layout` column** (NOT NULL, CHECK `snatchphrase_layout_letters(layout) = letter_count`). It's written by the
  sync script from `buildLayout`, so SQL never re-derives a board. The sync compares it key-order-independently
  (`stableJson`), because jsonb reorders keys.
- **Timeline as built:** puzzle 1 starts at the drive that creates the match (`started_at = now()`; the first letter
  comes 10 s later). Unsolved puzzles end at `ends_at`; then `puzzle_ended` is broadcast once (by bumping
  `broadcast_step` to the letter count). The row stays `open` until its 8 s card ends, so a guess that reached the
  database before `ends_at` but waited on the row lock is still judged by its own `now()`. The next puzzle starts
  when a drive arrives at or after the card's end, with `started_at` = that drive's `now()` (so the 0–1.5 s kick jitter
  shifts the start, never the letter timing). After puzzle 5: an 8 s card, then 30 s standings (`completed_at` = when
  puzzle 5 closed). A drive in the standings starts nothing; the first drive after them starts a new match.
- **Peek idles a room nobody drives:** `derivePhase` keeps a between-puzzles card up for `DRIVE_GRACE_MS` (15 s) past
  its end, then reads `idle`. A room with no drive for `STALE_MATCH_MS` (10 min) reads idle; the next drive abandons it
  (open puzzles → unsolved) and starts fresh. `last_driven_at` is only rewritten when more than 30 s old.
- **Campaign points:** applied only on a `solved` **without** `repeat`. A crash there is logged and base points are
  paid. `"snatchphrase"` was added to `VALID_GAME_TYPES` but **not** to `ALL_GAMES_DEFAULT` (see the Andrew question
  above). Credit failures are repaired by the next drive at that venue ≥ 30 s after the solve, paying base points.
- **Auth:** GET with a userId the session doesn't back → look-only (as Category Blitz). Kick/guess: no claim and no
  session → 401; a claim without a matching session → 403 (`resolveRequestUserId` semantics). Driving needs a player,
  plus presence when `VENUE_PRESENCE_ENFORCEMENT` is on (`isVenuePresenceLive`). Otherwise the request only peeks.
  Guess uses `maybeRequireActiveVenuePresence` (errors via `venuePresenceErrorResponse`, given `no-store`).
- **Every reply is `Cache-Control: no-store`** (it's per player).
- **Payload shapes differ slightly from the plan's table** (recorded in the plan's "As built (Phase 2)"): broadcasts
  carry a whole public puzzle, not separate fields, and the state has `serverNowMs` only (no `serverReceivedAtMs`).
- `components/venue/venueHubShared.tsx` maps `snatchphrase` → the hub's `"unknown"` game for now (a type-exhaustive map).
  Phase 5 gives it a real hub entry. `lib/competition.ts` labels it `SNATCHPHRASE_NAME`.

### 4. Files

| File | What |
|---|---|
| `supabase/migrations/20261207150621_…_engine.sql` | bank `layout` + CHECK; `snatchphrase_layout_letters`, `snatchphrase_epoch_ms`, `snatchphrase_pick_bank`, `snatchphrase_snapshot_at` (holds secrets; server only), `snatchphrase_peek` (definer, read only), `snatchphrase_drive` (definer). All revoked from public/anon/authenticated, granted to service_role. Header documents events and lifecycle. |
| `lib/snatchphraseClock.ts` | Pure: `revealedCount`, `hiddenAt`, `endsAt`, `nextBoundaryMs`, `effectiveStatus`, `closedAtMs`, `derivePhase` → `{phase: idle\|open\|hold\|standings, phaseEndsAtMs}`. |
| `lib/snatchphrasePublic.ts` | **The only payload builder** (server-only). `parseSnatchphraseSnapshot` (throws if secrets don't line up), `toPublicPuzzle`, `matchStandings`, `toPublicState`, and the `*Payload` builders, each returning null when the clock doesn't allow it. |
| `lib/snatchphrase.ts` | server-only. `driveSnatchphrase(roomId, viewerUserId)`, `peekSnatchphrase`, `randomShuffle`, `serverNowMs(read)`, `isUuid`. Broadcasts exactly the events the drive won; repairs credits. |
| `lib/snatchphraseGuess.ts` | `submitSnatchphraseGuess`: normalize → solve RPC → campaign (first solve only) → credit → peek → broadcast `puzzle_solved`; `stale` when the room moved on. |
| `lib/snatchphraseBroadcast.ts` | `broadcastSnatchphrase` via `broadcastOnChannel` (awaited, never throws). |
| `lib/snatchphraseRoute.ts` | Shared route bits: switch (404), player resolution, `mayDrive`, `driveOrPeekReply`, `no-store`. |
| `lib/snatchphraseUsageCounter.ts` | One `[snatchphrase] minutes=… rooms=… state= peek= kick= guess= broadcast= creditRepair= errors=` log line per instance per 10 min. |
| `app/api/snatchphrase/{state,kick,guess}/route.ts` | The three routes (contracts in §6). |
| `lib/snatchphraseShared.ts` | + `DRIVE_GRACE_MS`, `CREDIT_REPAIR_AFTER_MS`, `STANDINGS_LIMIT`. |
| `lib/snatchphrasePuzzleRules.ts` | Bank rows now carry `layout`; sync compares with `stableJson`. |
| `types/index.ts` | `ChallengeGameType` += `"snatchphrase"`; `SnatchphrasePublicState`, `SnatchphrasePuzzlePublic`, `SnatchphraseRevealedLetter`, `SnatchphraseWinnerPublic`, `SnatchphraseStanding`, `SnatchphraseViewer`, `SnatchphraseGuessOutcome`, `SnatchphraseGuessResult`; re-exports `SnatchphraseLayout`, `SnatchphrasePhase`. |
| `lib/challengeCampaigns.ts`, `lib/competition.ts`, `components/venue/venueHubShared.tsx` | Game-type list, label, hub map (see §3). |
| `scripts/test-snatchphrase-sql.cjs` | `setup` now applies both migrations; exports `ENGINE_MIGRATION`, `oneWordLayout`. |
| `tests/lib.snatchphrase-clock.test.ts`, `tests/lib.snatchphrase-public.test.ts`, `tests/lib.snatchphrase-engine.test.ts`, `tests/api.snatchphrase.test.ts`, `tests/helpers/snatchphraseServer.ts` | See §6. |

### 5. Facts and traps

- `tests/helpers/snatchphraseServer.ts` runs the **real routes on the real SQL** in PGlite with a settable clock
  (`setClock`, `advance`). Its `fakeAdmin.channel(topic).send` captures broadcasts in `world.sent`. Reuse it for Phase
  6's edge cases. Bank = the 30 made-up fixtures; players 1–9 at `v1`, 10–19 at `v2`.
- A GET from the open page **drives**, so a test that "only looks" must pass `peek: true` or no user. (One of my first
  test failures was a GET revealing a letter as designed.)
- jsonb reorders object keys: compare layouts with `stableJson`, never `JSON.stringify`.
- `supabase/migrations/Warnings` is a stray tracked file from an older merge (#65); the CLI skips it. Leave it.
- Solves use transaction-start `now()`; the 1 ms boundary tests (`endsAt − 1` solved, `endsAt` closed) pass.

### 6. API contract for Phase 3 (all behind `NEXT_PUBLIC_SNATCHPHRASE_ENABLED`; 404 when off)

- `GET /api/snatchphrase/state?venueId=&userId=[&peek=1]` → `{ ok, state: SnatchphrasePublicState }`. The game page calls
  it **without** peek on load, on `visibilitychange`/`online`/channel re-subscribe, and as the 20 s safety poll.
- `POST /api/snatchphrase/kick { venueId, userId }` → same body. Send at `state.phaseEndsAtMs` (+ random 0–1 500 ms on
  the server clock: `serverNowMs` gives the offset) only if the matching broadcast hasn't arrived. While `phase` is
  `idle` on the open page, one GET is enough (the GET itself starts a match).
- `POST /api/snatchphrase/guess { venueId, puzzleId, guess, userId }` → `{ ok, outcome, points?, hiddenAtSolve?,
  winnerName?, state }`. Send only a full board. `invalid` costs no strike. A retry of the same guess returns the stored
  outcome. Replace local state with `state` on every reply.
- Channel `state.realtimeChannel`; events `puzzle_started {matchId, puzzle, serverNowMs}`, `letters_revealed {puzzleId,
  step, revealed}` (full list; ignore a lower step), `puzzle_solved {puzzle}`, `puzzle_ended {puzzle}`,
  `match_complete {matchId, standings}`. Broadcast puzzles have `winner.isMe = false`. Compare the winner with your own
  GET/guess state, or just re-GET on `puzzle_solved`.
- `state.viewer.eliminated` comes from the database (it survives reloads and second devices). Eliminations are never
  broadcast.

### 7. Verification (run 2026-12-07 in the worktree)

- `npm run test`: **670 files passed, 1 skipped; 9,477 tests passed, 13 skipped**. New: clock 9, public 14 (includes the
  property test: every fixture × every second from t0−5 s to endsAt+5 s, exactly the due letters, no phrase while open,
  no secret keys or player ids in the JSON), engine 7 (SQL constants pinned to TS, grants on all six new functions,
  layout CHECK, shuffle refusal, reveal order from shuffle), routes 22 (switch off → 404 and zero DB calls; peeks never
  write or broadcast across 400 s; 5 simultaneous kicks → 1 broadcast; full-list catch-up; `puzzle_ended` once; wrong /
  repeat / eliminated / invalid-no-strike; first solve wins 10 + hidden × campaign multiplier, retry pays nothing more
  and accrues no more campaign points; `already_solved` with name; `closed` at `ends_at`; `stale`; other bar
  `not_found`; a whole 5-puzzle match → standings → new match; 10-min abandon; credit repair once after 30 s; no repeat
  across 30 puzzles, then oldest first; sessions 401/403/look-only; presence).
- **Mutation-checked:** removing the step dedupe, applying campaigns on a repeat, emitting a letter 1 s early, letting a
  peek drive, and removing the 30-day no-repeat each fail the tests; all were restored and the suite re-run green.
- `node scripts/test-snatchphrase-sql.cjs` passes (Phase 1 proof, now with both migrations). `npm run lint` exit 0.
  `npx tsc --noEmit` exit 0.
- **Not verified:** nothing against production (by design). No true multi-connection race (PGlite is single-connection;
  Phase 6's `test-snatchphrase-race.cjs`). No real Realtime delivery (Phase 7 device check). Cost: one RPC per GET/kick,
  plus at most one broadcast per step. That matches the plan's estimate; it isn't measured until Phase 7.

### 8. Open questions for Andrew

- O1 (name trademark check) and O2 (400 puzzles), from the plan. Neither blocks Phase 3.
- **New, for Phase 5:** should "every game" Prizes (empty `game_types`) count Snatchphrase points? Default now: no.

### 9. Recommended first steps for Phase 3

1. `cd /Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase && git log --oneline -3`.
2. Read `docs/snatchphrase-plan.md` §Phase 3 and §Standing rules, §6 above, `types/index.ts` (Snatchphrase section), and
   `lib/categoryBlitzRealtime.ts` / `components/category-blitz/CategoryBlitzGame.tsx` (clock offset, viewport).
3. Build `lib/snatchphraseBoard.ts` (pure, tested) first, then the hook, then the components. Never import
   `lib/snatchphrasePublic.ts` or `lib/snatchphrase.ts` from client code (both are `server-only`).
4. Model / effort: **Sonnet 5.5 / high**.
