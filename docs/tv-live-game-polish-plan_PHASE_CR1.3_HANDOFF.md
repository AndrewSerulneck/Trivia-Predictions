# TV games: Phase CR1.3 handoff, "No games" only when every league has answered (2027-01-02)

## For Andrew

The Pick 'Em channel now says "No games to pick right now." only when every league's sports feed has really answered. Before, it could
say so on a day with games: for a moment after a TV was switched on following a night off, or for as long as the sports feed was down.
Until it knows, the TV shows Auto.

**Is it live?** The one new database column is on the live database, and nothing uses it yet. The rest ships with everything else in
Phase 9. That was the last of the review's fixes.

**Needs you:** the highest number of connections in Supabase (Reports → Realtime) before Phase 9. Each TV that is on adds one; your plan
includes 500.

## For the next agent

### 1. Next: Phase 9 (ship)

Goal and steps: "Phase 9 — Ship" in `docs/tv-live-game-polish-plan.md`. Out of scope: the real-TV check (Phase 10), the cost compare (Phase 11),
and anything under `native/`, `native-tv/` or `native-tv-vega/` (no store release).

### 2. Starting state

- Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, this phase committed on top of `3961c733`. Not pushed, no PR, not deployed.
  `origin/main` was still at `b29468f9` on 2027-01-02, where the branch was cut.
- **Production database:** `20261231204700_tv_sports_answered_at.sql` applied 2027-01-02: one nullable column, `tv_sports_refresh.answered_at`. No
  rows changed. Undo, only once no code uses it: `alter table public.tv_sports_refresh drop column answered_at;`.
- `feat/game-timing-and-graders` (worktree `.claude/worktrees/game-timing`) is not merged either. Its `20261231204500` is on production; its
  `20261231204928` is **not**, and goes in only after that branch deploys.

### 3. Decisions

- Andrew's OK: "Execute CR1.3", 2027-01-02.
- An answer counts for 6 h 40 min, not the plan's 6 h 10 min. A league with no games is asked every 6 h and, after a miss, again 30 minutes
  later, so 6 h 10 min would have dropped the message after a single miss, which the plan says must not happen.
- If the games can't be saved, no league in that run counts as having answered, not even one with no games (as planned).
- The migration's version is earlier than the day it was written, on purpose: `20261231204928` can then still be pushed in order.

### 4. Files

| File | What |
|---|---|
| `supabase/migrations/20261231204700_tv_sports_answered_at.sql` (new) | The column |
| `lib/tvSportsSnapshot.ts` | `refreshTvSportsIfDue` writes `answered_at`, in two upserts; `isTvSportsCopyCurrent` needs it; `ANSWER_COUNTS_MS` |
| `tests/lib.tvSportsSnapshot.test.ts` | What is written: answered, silent, no games, failed save |
| `tests/lib.tvPickEm-data.test.ts` | What the TV says: claimed, silent, one miss, two misses. Its fake database no longer matches null in `gte`/`lt`/`lte` |

### 5. Facts and traps

- **After the deploy** every `answered_at` is empty until that league is next asked, up to 6 h for one with no games. Until then an empty Pick 'Em
  channel shows Auto, as it does today. Not a bug. When no TV has been on overnight, it fills in with the first TV.
- **Never run `supabase db push` from this worktree or the main checkout:** neither is right for it. This worktree isn't linked and lacks
  `20261231204500`. Push from a scratch copy of `supabase/` with the missing files added, and read `--dry-run` first.
- The Supabase CLI (3.7.0) now talks to a local database unless you pass `--remote`.

### 6. Run and verify

```bash
for i in 1 2 3; do npx vitest run --shard=$i/3 --maxWorkers=3 & done; npm run lint & npx tsc --noEmit; wait
npm run build   # on its own, afterwards
```

- The new tests failed before the fix. Full suite: 12,711 passed, 13 skipped. Lint and typecheck pass.
- The real refresh code and Supabase client, against a fake local database and feed: silent while the feed is down, says it once the feed
  answers, keeps saying it through a routine refresh and one miss, stops after two. With only hockey silent, hockey kept its last answer.
- Production, read only: the column is there, all 17 leagues empty, the new query is accepted, and the public key is refused.
- **Not verified:** the build (Phase 9 runs it), a browser (the screen itself didn't change), a real TV (Phase 10).

### 7. Waiting on Andrew

The Supabase peak, before Phase 9. Open and blocking nothing: the lost-connection notice that covers part of the sixth Category Blitz
category and the QR card's edge; a start date on Venue Home for games a week or more away; redrawing about 70 older maps; G4 and G11.

### 8. First steps for Phase 9 (model and effort: the plan's phase table)

1. `git fetch`; check whether `feat/game-timing-and-graders` has merged. If so, merge `main` in and re-run everything.
2. Get the Supabase peak from Andrew, then build, push, one PR, one wait on CI. Merge only when no Live Trivia game is running.
