# CR-LT1 handoff: prize progress never misses points

## For Andrew

- **What changed:** when two games pay the same player at the same moment, both payments now count toward their prize. Before, one could be lost.
- **Is it live?** The database part is applied (2026-12-31). The code goes live when this pull request is merged.
- **What stays the same:** which prizes count, bonus multipliers, and how many people can win. Points already lost are not paid back.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

None: no phases remain in the rewards plan. Out of scope here: paying back past losses, changing who wins, and the squares, bracket and Pick 'Em prize paths.

### 2. State

- Branch `fix/prize-progress-atomic`, worktree `.claude/worktrees/prize-progress`, cut from `origin/main` at `d7f0ec9c`, shipped as one PR into `main`. Check the merge and the production build before assuming it is live.
- Migration `supabase/migrations/20261231200000_add_challenge_campaign_progress.sql` was applied to production on 2026-12-31, before the merge. Checked with a zero-point call that writes nothing: the server gets `null`, the public key gets "permission denied for function". No rows were changed.

### 3. Decisions

- **Migration first, then the merge.** Without the function every call fails, so no prize progress is saved (`[PrizeProgress] rpc-missing` in the logs).
- **A failed call awards nothing for that prize.** The old code ignored a failed write and could still award from a total it hadn't saved. Now the player keeps the game's own points, that prize is skipped, and `[PrizeProgress] add-failed` is logged.
- **No retry.** Each call adds, and a timed-out call may have been saved.

### 4. Files

- `supabase/migrations/20261231200000_add_challenge_campaign_progress.sql`: `add_challenge_campaign_progress(uuid, uuid, text, timestamptz, integer) returns integer`. Runs with the caller's rights; only `service_role` may call it. Returns null and writes nothing when the points aren't positive.
- `lib/challengeCampaigns.ts`: new `addCampaignProgress`, used by `applyChallengeCampaignPoints`.
- `lib/snatchphraseGuess.ts`: one comment.
- `tests/lib.prize-progress-concurrent.test.ts`: overlapping payments, multiplier, failed call.
- `tests/prize-progress-sql.test.ts`: the real migration in PGlite (a local Postgres): totals, separate players, bars and weeks, and who may call it.

### 5. Facts and traps

- Production's unique key is `(challenge_id, user_id, venue_id, cycle_start)`, checked 2026-12-31. 57 rows, no duplicates.
- Row security is on in production for `challenge_campaign_progress`, `challenge_campaigns` and `challenge_campaign_redemptions`, with no policies, so the public key sees no rows. No migration turns it on by name, and `20260923130841` grants `anon` everything on the first two. A database rebuilt from the migrations could leave them open. Not a live problem; not fixed here.
- `scripts/recompute-challenge-cycles.cjs` also writes this table. It is a manual repair script; don't run it while games are paying.
- `node_modules` in the worktree is a link to `.claude/worktrees/lt-phone-hierarchy/node_modules`. The main checkout's copy lacks `@napi-rs/canvas`.
- Right after the migration the API answered `PGRST202` (function not found) for a few seconds, until it reloaded its list. Check again before merging code that calls a new function.
- Supabase CLI 3.7 uses a local database unless given `--remote=pkmxupsayzshvpirkaav`.

### 6. Tests

- Before the fix, 90 + 10 + 10 gave 100, and two first payments made two rows of 10. After it: 110, and one row of 20.
- `npm run test`: 12,529 passed. One suite, `tests/promo-server-picture.test.ts`, couldn't load for want of `@napi-rs/canvas`; it passed (16 tests) after the link was changed. `npm run lint` and `npx tsc --noEmit` pass.
- PGlite has one connection, so the SQL test can't run two payments at once. That part rests on Postgres's row lock in `on conflict do update`.
- **Cost:** one database call per prize per payment, where there were two. No new jobs or polling.

### 7. Open questions

None.

### 8. First step

After the production build, look for `[PrizeProgress]` in the logs. There should be none.

**Undo:** revert the code first, then drop the function in a new migration.
