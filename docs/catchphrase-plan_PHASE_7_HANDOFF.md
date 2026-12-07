# Catchphrase — Phase 7 handoff (ship) — IN PROGRESS

Written 2026-12-07 by Claude Opus 5.5 (the plan names Sonnet 5.5 / medium; the session was already on Opus).

## Summary for Andrew

The game's database is set up on the live site, and the first 400 puzzles are loaded. Players can't see any of it yet:
the game is switched on only in a test version (the preview) of this branch. **What's needed from you:** play it on the
preview on an iPhone, an Android phone, both phone apps and a Fire TV, then say it's OK. After that the PR is merged
and the game is switched on for everyone. More 3–5 word puzzles are being written; they need your review before a
second load. Small tidy-ups (CR1.4) still need your OK and are not in this PR.

## For the next agent

### 1. Goal and scope
Finish Phase 7 (`docs/catchphrase-plan.md` §"Phase 7 — Ship"): steps 3 (device check) to 6. Out of scope: CR1.4
(awaiting Andrew's OK), Phase 8 (~7 days after launch).

### 2. Starting state
- Worktree `.claude/worktrees/catchphrase`, branch `feat/catchphrase`, **pushed**; PR open (see the PR list for
  `feat/catchphrase`). The commit carrying this note has `[preview]` in its message, so Vercel builds a preview.
- **Database (production `pkmxupsayzshvpirkaav`):** `20261207144209_catchphrase.sql` and
  `20261207150621_catchphrase_engine.sql` **applied 2026-12-07**. Additive only: five new `catchphrase_*` tables, the
  `catchphrase_*` functions, and two rebuilt game-type checks (`game_sessions_type_valid`,
  `challenge_campaigns_game_types_valid`) that keep every value their latest applied versions allowed, plus
  `'catchphrase'`. **Undo** (only if Andrew asks): drop the five tables and the functions, and rebuild the two checks
  from `20261130233000_game_sessions_crowd_sourced.sql` / `20261201170000_crowd_sourced_night_prizes.sql`, in a new
  migration.
- **Checked on production without writing:** the five tables exist (0 rows before the sync); `anon` gets
  `42501 permission denied` on every table and on `catchphrase_submit_guess` / `catchphrase_credit_points`.
- **Puzzles:** `catchphrase_bank` = **400 active**, synced from the writer repo's committed `catchphrase/puzzles.json`
  (writer commit `4613ac3`) with `scripts/sync-catchphrase-puzzles.cjs` (dry run first: added 400, changed 0).
- **Vercel:** `NEXT_PUBLIC_CATCHPHRASE_ENABLED=true` for **Preview, branch `feat/catchphrase` only**. Production is
  **not** set (the game is off and the API returns 404 there).

### 3. Decisions already made
- Andrew, 2026-12-07: "Sync now and continue phase 7" (the 400 were synced before his puzzle review; anything he
  removes is set to `"status": "retired"` in the writer repo and re-synced; the sync never deletes).
- Andrew, 2026-12-07: **most puzzles should be 3–5 words.** In the writer repo, `catchphrase/generate.mjs` now defaults
  to 3–5 words (`--min-words`, `--max-words`, `--add N`), and `WRITING_RULES.md` says so. A run of `--add 20` per
  category is going (Codex), with a second pass of +10 per category planned (≈ 436 of 730 at 3–5 words). Those new
  puzzles go to `REVIEW.md` for Andrew, then a second sync.

### 4. Files changed in this phase
`docs/catchphrase-plan.md` (status), this note. No code changes.

### 5. Traps
- **The worktree isn't linked to Supabase by default.** Copy the main checkout's `supabase/.temp/*` into the worktree's
  `supabase/.temp/` (git-ignored); copying only `project-ref` gives an IPv6 error.
- **`supabase db push` refuses** because production has `20261205130000_crowd_sourced_tv.sql` (applied from the
  unmerged branch `feat/crowd-sourced-tv`) that isn't on main. Workaround used: write that file temporarily from
  `git show feat/crowd-sourced-tv:supabase/migrations/20261205130000_crowd_sourced_tv.sql`, dry-run (shows only this
  task's migrations), push, delete the copy. Never `migration repair`. It stops once that branch merges.
- The worktree has no `.env.local`. Run scripts with `node --env-file=../../../.env.local …` (read-only use; never
  copy, cat or delete it — a hook blocks it).
- `vercel env add … preview <branch>` fails with `branch_not_found` until the branch is pushed.

### 6. Build / test / verification
- Before the push: `npx tsc --noEmit` OK, `npm run lint` OK, `npm run test` 682 files / 9,612 tests passed (13 skipped).
- **Not yet verified:** the game on a real database and Realtime on devices (step 3), CI on the PR.

### 7. Waiting on Andrew
- Device check on the preview with a God Mode account at a test venue: iPhone Safari, Android Chrome, both native apps
  (keyboard), Fire TV on the Display URL. Preview shares the production database, so it writes real rows at that venue.
- OK for CR1.4. Review of the new 3–5 word puzzles in the writer repo's `catchphrase/REVIEW.md`.

### 8. Next steps
1. After Andrew's device OK: `gh pr checks <n> --watch` once, merge.
2. `vercel env add NEXT_PUBLIC_CATCHPHRASE_ENABLED production` (value `true`); a production redeploy is needed
   (`NEXT_PUBLIC_*`). Real-TV check at one venue.
3. Record the first evening's usage-counter baseline (plan §"Cost estimate"; simulated 2,800 requests / venue-hour).
4. Finish this note, update the plan status, tell Andrew it's live.
Model / effort: Sonnet 5.5 / medium (plan).
