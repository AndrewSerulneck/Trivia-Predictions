# Snatchphrase — Phase 1 handoff (schema, security, RPCs, bank sync)

Written 2026-12-07 by Claude Opus 5.5 (high), the model the plan names for Phase 1.

## Summary for Andrew

The database side of Snatchphrase is built and tested: the tables that hold puzzles, matches and guesses; the two
database functions that decide who solved a puzzle first and pay the points once; and the scripts that check a puzzle
file and load it into the database. **Nothing is live.** The database change is written but deliberately **not
applied** to production yet. Per the plan it goes out in Phase 7, together with any fixes from the code review. The
work is committed on the branch the original game branch (PR #82) on this computer only (not pushed). There's nothing you need to do.
Open question O1 (a quick trademark check on the name "Snatchphrase") still stands and still doesn't block anything.

---

## For the next agent

### 1. Next phase, scope

**Phase 2: engine, API, Realtime, points** (Opus 5.5 / high). Plan: `docs/snatchphrase-plan.md` §Phase 2. Covers the
clock (`lib/snatchphraseClock.ts`), driver (`lib/snatchphrase.ts`), the only payload builder (`lib/snatchphrasePublic.ts`),
broadcast, guess flow, the three routes, types, and the usage counter. **Out of scope:** UI (Phase 3), TV (4.1/4.2),
real content (C1, which runs in the private writer repo and can go in parallel).

### 2. Starting state

- **Worktree:** `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase` (the repo's usual
  `.claude/worktrees/<name>` home; the plan suggested `../Trivia-Predictions-snatchphrase` instead, but this is the
  same thing). Branch the original game branch (PR #82), cut from **`origin/main` at `cf781eea`** (PR #81). Local `main` was stale
  (#71), so don't diff against it. `npm ci` and `npx next typegen` have been run there.
- **Commit:** the one Phase 1 commit on the original game branch (PR #82) ("Snatchphrase Phase 1: …"). Not pushed; no PR (per
  CLAUDE.md §Batch pushes, push once in Phase 7).
- **Database:** nothing applied. `supabase migration list --project-ref pkmxupsayzshvpirkaav` (run from the worktree,
  which isn't `supabase link`ed, hence the flag) shows `20261207144209` as **local only**. **Trap for Phase 7:** it also
  shows **`20261205130000` as remote only**, a migration someone applied to production that isn't on `main`
  (probably the Crowd Sourced survey work). `supabase db push` may refuse while the remote has a version the local
  folder lacks. Find which branch owns it before pushing; never repair it from this branch.
- **The plan file** `docs/snatchphrase-plan.md` was untracked in the root checkout. It's now committed on this branch
  (with the status line and an "As built" note). The root checkout's untracked copy is the old one; leave it alone.
- The root checkout (`feat/fire-tv-vega`) has other people's uncommitted edits to `CLAUDE.md`, `AGENTS.md` and
  `.claude/settings.json`. Don't touch them; this branch's `CLAUDE.md`/`AGENTS.md` edits were made in the worktree.

### 3. Decisions made in Phase 1 (don't re-ask)

- **`snatchphrase_puzzles.winner_user_id` is `ON DELETE SET NULL`, deliberately.** `tests/account-deletion-contract.test.ts`
  requires every SET NULL consumer of `users` to be handled by `delete_player_account`, and that function lives in an
  old, read-only migration. The puzzle is the room's shared record: deleting it would break a live match's
  `(match_id, puzzle_index)` sequence. So the FK's own SET NULL is the handling ("keep the slot, lose the name",
  Andrew's 2026-10-08 rule for `challenge_cycle_winners`). It's recorded in that test's `HANDLED_OTHERWISE`.
  `snatchphrase_attempts.user_id` CASCADEs, so the player's guesses go with them.
- **All `venue_id` FKs CASCADE** (venue-delete guard). No `auth.users` FK.
- **Lock order is users → puzzle** in both RPCs, the same order `delete_player_account` takes, so a deletion and a
  solve/credit can't deadlock.
- **Extra RPC outcomes** beyond the plan's list: `not_started`, `invalid` (no strike) and `not_found` (the player's
  `users.venue_id` must equal `p_venue_id`, and so must the puzzle's, so points can't land on another bar's
  leaderboard). There's also **`repeat: true`** on a player's stored `solved`/`wrong`. **Phase 2 must apply
  `applyChallengeCampaignPoints` only on a `solved` without `repeat`**: that helper is a read-then-write and not
  idempotent. `snatchphrase_credit_points` is idempotent, so it's safe to call on every `solved`.
- **Credit outcomes:** `credited`, `already_credited` (with the amount first paid), `no_winner` (winner deleted →
  marked paid with 0, so repair stops), `not_solved`, `not_found`. Points outside 0–1000 **raise**.
- **`ends_at` is pinned by a CHECK** to `started_at + letter_count × 10 s`, so the engine can't store a timeline the
  RPC disagrees with. Phase 2 just computes it the same way.
- **The solve uses `now()`** (transaction start, so a guess that waited on the row lock is judged by when it arrived).
  The SQL test swaps `now()` for a settable `test_now()`.
- **Bank:** a partial unique index on `answer_normalized` among **active** rows (a retired duplicate is allowed). The
  `letter_count` CHECK is 8–20 and `word_count` is 1–5; the TS constants are pinned to them by a test.
- **Content tooling uses `node --import tsx`**, so the validator and sync scripts `require("@/lib/…")` the same TS rules
  the app uses. There's one source of rules, no `.cjs` copy.
- **Sync refusals:** any row with `"fixture": true`, **and any file inside this repo** (real puzzles must come from the
  private writer repo). Without DB credentials, `--dry-run` checks the file only; a real run without credentials exits 1.
- `story_share_events_game_type_valid` was **not** widened: Share Your Win for Snatchphrase isn't in the plan. If Phase 5
  adds one, it needs its own migration (template `20261130210500_story_share_events_crowd_sourced.sql`).

### 4. Files

| File | What |
|---|---|
| `supabase/migrations/20261207144209_….sql` | 5 tables (`snatchphrase_bank`, `_matches`, `_puzzles`, `_puzzle_secrets`, `_attempts`), RLS on + forced, no policies, `service_role` grants only; `snatchphrase_is_reveal_order(int[], int)` (CHECK helper); `snatchphrase_submit_guess(uuid, uuid, text, text)` and `snatchphrase_credit_points(uuid, integer)`, both SECURITY DEFINER with execute revoked from public/anon/authenticated and granted to service_role; `game_sessions_type_valid` and `challenge_campaigns_game_types_valid` rebuilt with `'snatchphrase'`. |
| `lib/snatchphraseShared.ts` | `SNATCHPHRASE_NAME`, `SNATCHPHRASE_GAME_ID`, `isSnatchphraseEnabled()` (`NEXT_PUBLIC_SNATCHPHRASE_ENABLED`), timing (`REVEAL_INTERVAL_MS`, `SOLVED_HOLD_MS`, `MATCH_STANDINGS_MS`, `PUZZLES_PER_MATCH`, `STALE_MATCH_MS`, `NO_REPEAT_DAYS`), content limits, `SNATCHPHRASE_CATEGORIES`, `snatchphraseChannelName(roomId)` (FNV hash, like Category Blitz). |
| `lib/snatchphraseNormalize.ts` | `normalizeGuess`, `buildLayout(phrase)` → `[{word:[{kind:'letter',i}\|{kind:'punct',ch}]}]`, `layoutLetterCount`. Letter `i` shows `normalizeGuess(phrase)[i]`. |
| `lib/snatchphraseScoring.ts` | `BASE_POINTS`, `POINTS_PER_HIDDEN`, `basePointsFor(hidden)`. |
| `lib/snatchphrasePuzzleRules.ts` | `validateSnatchphrasePuzzles`, `puzzleListOf`, `planSnatchphraseSync`, `SNATCHPHRASE_BANK_COLUMNS`. |
| `scripts/validate-snatchphrase-puzzles.cjs` | CLI `npm run snatchphrase:validate -- --file <json>`. |
| `scripts/sync-snatchphrase-puzzles.cjs` | CLI `npm run snatchphrase:sync -- --file <json> [--dry-run]`; upsert by slug, never deletes. |
| `scripts/test-snatchphrase-sql.cjs` | PGlite proof (`npm run test:snatchphrase-sql`); exports `setup(db)` for Phase 2/6 route tests on real SQL (pattern: `tests/api.crowd-sourced.test.ts`). |
| `tests/fixtures/snatchphrase-puzzles.json` | 30 **made-up** puzzles, all `"fixture": true`, slugs `fixture-…`. |
| `tests/lib.snatchphrase-shared.test.ts` | Helpers, rules, SQL↔TS constants, script CLIs, and runs the PGlite test inside `npm run test`. |
| `tests/account-deletion-contract.test.ts` | `HANDLED_OTHERWISE.snatchphrase_puzzles` (see §3). |
| `CLAUDE.md` / `AGENTS.md` | Feature rules row / plan pointer. |
| `package.json` | `test:snatchphrase-sql`, `snatchphrase:validate`, `snatchphrase:sync`. |

### 5. Facts and traps

- **No `.env.local` in the worktree** (it's gitignored and append-only; never copy, print or read it). For the real
  sync in Phase 7, either run `npm run snatchphrase:sync -- --file …` from the root checkout once the branch is merged,
  or from the worktree let Node load the root file without printing it:
  `node --env-file=/Users/andrewserulneck/Documents/Trivia-Predictions/.env.local --import tsx scripts/sync-snatchphrase-puzzles.cjs --file /Users/andrewserulneck/Documents/hightop-question-writer/snatchphrase/puzzles.json --dry-run`
  (adjust the writer-repo path to wherever it's cloned).
- `supabase migration list` in the worktree needs `--project-ref pkmxupsayzshvpirkaav`.
- `npx tsc --noEmit` in a fresh worktree needs `npx next typegen` first (done).
- PGlite is single-connection: true races are Phase 6's `scripts/test-snatchphrase-race.cjs` on a throwaway local Postgres.
- "Too short" is 8 letters (valid!), which is easy to trip on when writing negative fixtures.
- **Phase 2 clock note:** `hidden_at_solve` uses the **database** clock; the engine sets `started_at` from the
  server's `Date.now()`. Vercel ↔ Supabase skew is usually milliseconds, so they agree except within a few ms of a
  boundary. If that matters, set `started_at` from SQL (`now()` + hold) in a Phase 2 migration. Folding it into
  `20261207144209` is fine, since it isn't applied.

### 6. Verification (all run 2026-12-07 in the worktree)

- `npm run test`: **666 files passed, 1 skipped; 9,424 tests passed, 13 skipped**.
- `npm run test:snatchphrase-sql`: passes. It covers grants (anon/authenticated can't select/insert/update/delete any
  table or execute either RPC; RLS forced, no policies), bank rules, one active match per venue, the `ends_at` pin,
  reveal-order permutations, `not_started`, wrong → `wrong` → (same guess) `wrong`+repeat → (any other) `eliminated`,
  `invalid` costs no strike, other-venue `not_found`, first solve wins with `hidden_at_solve` from the DB clock
  (25 s → 8 hidden → 18 points), the winner's retry repeats, later guesses get `already_solved` + winner name,
  credit pays once, accepted at `ends_at − 1 ms` / `closed` at `ends_at` (marks unsolved), 9.999 s vs 10 s
  boundaries, deleted winner → SET NULL → `no_winner` → repair stops, venue delete cascades, and both widened checks.
  It was **mutation-checked**: flipping `>=`→`>` on `ends_at`, removing the credited-once guard, an off-by-one in
  hidden, or dropping the attempts unique key each makes it fail.
- `npm run lint`: exit 0. `npx tsc --noEmit`: exit 0.
- Validator on the fixtures: 30 valid. Sync refusals and the offline dry run are tested in vitest.
- **Not verified:** nothing against production (by design); real concurrency (Phase 6).

### 7. Open questions for Andrew

- O1 (name trademark check) and O2 (400 puzzles), both from the plan. Neither blocks Phase 2.

### 8. Recommended first steps for Phase 2

1. `cd /Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase && git log --oneline -2`.
2. Read `docs/snatchphrase-plan.md` (§How it works, §Phase 2, §Standing rules), then `lib/categoryBlitz.ts` (driver
   and round-boundary pattern), `lib/categoryBlitzRealtime.ts`/`broadcastOnChannel`, and
   `app/api/category-blitz/sessions/route.ts` (session binding, presence, peek).
3. Build `lib/snatchphraseClock.ts` first (pure, with tests), then `lib/snatchphrasePublic.ts` with its property test,
   then the driver and routes. Use `setup` from `scripts/test-snatchphrase-sql.cjs` for route tests on real SQL.
4. Model / effort: **Opus 5.5 / high**.
