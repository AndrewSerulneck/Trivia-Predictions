# Snatchphrase — CR1.1 handoff (SQL fixes F1, F3, F2 index)

Written 2026-12-07 by Claude Opus 5.5 (high), the model the plan names for CR1.1.

## Summary for Andrew

Three of the review's fixes are in, all inside Snatchphrase's two database files, which still aren't applied anywhere:

1. A guess that arrives just after the last letter no longer stops the TV from showing the "No one got it" card.
2. Only a player signed in at a bar can start or move that bar's Snatchphrase. Anyone else just sees the game.
3. The database is ready for Snatchphrase points on the Today / Week / Month / Year leaderboards (CR1.2 adds them).

Nothing is live; nothing was pushed. Next is CR1.2 (leaderboards), which waits for your OK, as do CR1.3 and CR1.4.

---

## For the next agent

### 1. Next phase, scope

**CR1.2** (Sonnet 5.5 / medium), once Andrew says OK: add a Snatchphrase source to the timed leaderboards in
`lib/leaderboard.ts`, test-first in `tests/lib.leaderboard.test.ts`. Steps: `docs/snatchphrase-plan.md` §"CR1.2". The
index it reads (`snatchphrase_puzzles_venue_solved_idx`) now exists in the migration. Then CR1.3 (Sonnet 5.5 / medium),
CR1.4 (Haiku 5.5 / low). **Out of scope:** applying migrations, pushing, Phase 7, a "Snatchphrase" game-filter entry.

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  `feat/snatchphrase`. CR1.1 is one local commit on top of `b3f1d820` (CR1). **Not pushed**, no PR (push once, Phase 7).
- Database: nothing applied or written. `supabase migration list` (run from the root checkout, which is the linked one;
  the worktree isn't linked) on 2026-12-07 showed neither `20261207144209` nor `20261207150621` on production, so both
  were edited in place. Production also has remote-only migrations not in this branch (20261130132017 …
  20261207022212); Phase 7 must check `supabase db push --dry-run` shows only the two Snatchphrase files.

### 3. Decisions made (don't re-ask)

- F3 is checked in SQL, not in `mayDrive`: no extra round trip, same rule as `snatchphrase_submit_guess`. The route's
  presence check (`VENUE_PRESENCE_ENFORCEMENT`) is unchanged and still runs first.
- An outsider's drive returns exactly `snatchphrase_snapshot_at(venue, user, now())` — byte-equal to
  `snatchphrase_peek` — so `lib/snatchphrase.ts` `driveSnatchphrase` sees no `events` and no `repair` (`parseEvents` turns
  a missing array into `[]`; `repairCredits` is a no-op on undefined). No TypeScript change was needed.
- The venue check sits after the venue-exists and shuffle checks (a bad shuffle still raises, even with a null user)
  and before `pg_advisory_xact_lock`, so outsiders never queue on the lock. It reads `users` without locking, so the
  documented lock order (driver: advisory → puzzle, never users) still holds.

### 4. Files changed

- `supabase/migrations/20261207144209_snatchphrase.sql` — `snatchphrase_submit_guess`: the `v_now >= ends_at` branch
  only returns `closed` (no update); outcome comment updated. New partial index `snatchphrase_puzzles_venue_solved_idx`
  on `(venue_id, solved_at) where status = 'solved'` (indexes need no grant).
- `supabase/migrations/20261207150621_snatchphrase_engine.sql` — `snatchphrase_drive`: venue-player check returning the
  snapshot; header comment for §5 says so.
- `scripts/test-snatchphrase-sql.cjs` — F1: late guess leaves `open`; outsider (other-venue player, null) drives equal a
  peek and leave `broadcast_step` at 0; the next drive by a local player returns `puzzle_ended` for that puzzle. F3:
  new venue `v3` + player `P7`; other-venue and null drives create no match; `P7`'s drive starts one. New `SHUFFLE`
  constant (identity 0..19).
- `tests/lib.snatchphrase-engine.test.ts` — the reveal-order test drives as `DRIVER`, a `v1` player (was null).
- `scripts/test-snatchphrase-race.cjs` — step 5–6 drives as `DRIVER` (`id(900)`, a `v-drive` player; was null).
- `lib/snatchphraseRoute.ts` — `mayDrive` comment notes the database's venue check.
- `docs/snatchphrase-plan.md` — status line, CR1 section, CR1.1 "As built".

### 5. Facts and traps

- Both new tests were seen to fail before their fix: F1 at "a late guess leaves the puzzle for the driver to end"
  (`'unsolved' !== 'open'`), then F3 at "drive as … is a peek".
- Any new caller of `snatchphrase_drive` with a null user or a player of another venue now gets a peek. Tests or
  scripts that want the engine to move must insert a `users` row at that venue.
- `scripts/test-snatchphrase-race.cjs` still needs a local PostgreSQL (`SNATCHPHRASE_PG_BIN`, `SNATCHPHRASE_PG_MODULE`;
  see the script's header); it was only syntax-checked (`node --check`). Not run, as in Phase 6.

### 6. How it was verified

All from the worktree:
- `npm run test:snatchphrase-sql` — "all checks passed".
- `npx vitest run tests/*snatchphrase*` — 17 files, 210 tests passed.
- `npm run test` — 682 files passed (1 skipped), 9,608 tests passed (13 skipped).
- `npm run lint` — clean. `npx tsc --noEmit` — clean.
- `npm run snatchphrase:simulate` — 8 phones + 1 TV: 2.59 kicks per boundary (max 6), letter 422 / 747 ms, 2,820
  requests and 3,375 Realtime messages per venue-hour — identical to Phase 6.

Unverified: the race script on real Postgres; the migrations on a real Supabase database (Phase 7).

### 7. Open questions for Andrew

- OK for CR1.2, CR1.3 and CR1.4 (all still waiting).
- Unchanged from earlier: O1 name trademark check; review of the 400 puzzles (C1).

### 8. Recommended first steps for CR1.2

1. Read `docs/snatchphrase-plan.md` §"CR1.2" and `lib/leaderboard.ts` around `crowdSourcedPromise`.
2. Write the failing case in `tests/lib.leaderboard.test.ts` (switch on → 12 points on `today`; switch off → no read).
3. Add the source; run `npm run test`, lint, `npx tsc --noEmit`; commit locally; handoff
   `docs/snatchphrase-plan_PHASE_CR1.2_HANDOFF.md`.
