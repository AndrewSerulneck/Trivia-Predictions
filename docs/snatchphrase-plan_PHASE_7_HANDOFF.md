# Snatchphrase — Phase 7 handoff (ship) — LIVE, checks left

Written 2026-12-07 by Claude Opus 5.5 (the plan names Sonnet 5.5 / medium; the session was already on Opus).

## Summary for Andrew

**Snatchphrase is live for everyone** (2026-12-07, 1:33 pm ET). **It has not been played yet**: the database had no
matches at launch, so the phone, app and TV checks never ran. **Needs you:** play a few rounds at one venue with the
TV on. After that evening, an agent records the usage numbers.

**To switch it off:** in Vercel, set `NEXT_PUBLIC_SNATCHPHRASE_ENABLED` (Production) to `false`, then redeploy.

## For the next agent

### 1. Goal and scope
Finish Phase 7 (`docs/snatchphrase-plan.md` §"Phase 7 — Ship"): steps 3 (device check) to 6. Out of scope: CR1.4
(awaiting Andrew's OK), Phase 8 (~7 days after launch).

### 2. Starting state
- Worktree `.claude/worktrees/snatchphrase`, branch the original game branch (PR #82), **pushed**; PR open (see the PR list for
  the original game branch (PR #82)). The commit carrying this note has `[preview]` in its message, so Vercel builds a preview.
- **Database (production `pkmxupsayzshvpirkaav`):** `20261207144209_….sql` and
  `20261207150621_…_engine.sql` **applied 2026-12-07**. Additive only: five new `snatchphrase_*` tables, the
  `snatchphrase_*` functions, and two rebuilt game-type checks (`game_sessions_type_valid`,
  `challenge_campaigns_game_types_valid`) that keep every value their latest applied versions allowed, plus
  `'snatchphrase'`. **Undo** (only if Andrew asks): drop the five tables and the functions, and rebuild the two checks
  from `20261130233000_game_sessions_crowd_sourced.sql` / `20261201170000_crowd_sourced_night_prizes.sql`, in a new
  migration.
- **Checked on production without writing:** the five tables exist (0 rows before the sync); `anon` gets
  `42501 permission denied` on every table and on `snatchphrase_submit_guess` / `snatchphrase_credit_points`.
- **Puzzles:** `snatchphrase_bank` = **400 active**, synced from the writer repo's committed `snatchphrase/puzzles.json`
  (writer commit `4613ac3`) with `scripts/sync-snatchphrase-puzzles.cjs` (dry run first: added 400, changed 0).
- **Vercel:** `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true` for **Preview, branch the original game branch (PR #82) only**. Production is
  **not** set (the game is off and the API returns 404 there).

### 3. Decisions already made
- Andrew, 2026-12-07: "Sync now and continue phase 7" (the 400 were synced before his puzzle review; anything he
  removes is set to `"status": "retired"` in the writer repo and re-synced; the sync never deletes).
- Andrew, 2026-12-07: **most puzzles should be 3–5 words.** In the writer repo, `snatchphrase/generate.mjs` now defaults
  to 3–5 words (`--min-words`, `--max-words`, `--add N`), and `WRITING_RULES.md` says so. A run of `--add 20` per
  category is going (Codex), with a second pass of +10 per category planned (≈ 436 of 730 at 3–5 words). Those new
  puzzles go to `REVIEW.md` for Andrew, then a second sync.

### 4. Files changed in this phase
`docs/snatchphrase-plan.md` (status), this note. No code changes.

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

### 7. Steps 4–6, done 2026-12-07 (Claude Sonnet 5.5). Replaces §2's PR / Vercel state and the old next steps
- **Merged:** PR #82, merge commit `73872c72`, 18:33:49 UTC (CI green on head `a9d7982e`, level with main).
- **Flag:** `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true` added for Production *before* the merge, so the merge's build
  carried it (no extra redeploy). Production deployment `hightop-challenge-pod8uof94` Ready.
- **Checked without writing:** `GET play.hightopchallenge.com/api/snatchphrase/state?peek=1&venueId=zz-no-such-venue`
  → 200, `phase: "idle"`; without `venueId` → 400 (404 would mean off); `/snatchphrase` with no cookies → 307 to `/`.
- **Baseline at launch:** `snatchphrase_bank` 400; `snatchphrase_matches` 0; `snatchphrase_puzzles` 0.
- **Step 3 never ran** (0 matches in the shared database). Unverified: real database + Realtime play, phone keyboards,
  both native apps, TV.

### 8. Left in Phase 7
1. Andrew: play at one venue with a real TV; iPhone, Android, both apps.
2. First evening's usage: Vercel runtime logs, `[snatchphrase] minutes=… rooms=… state=… peek=… kick=… guess=…
   broadcast=…` (`lib/snatchphraseUsageCounter.ts`). Compare (state+peek+kick+guess) ÷ rooms ÷ hours with 2,800.
   **Read the logs the same night or next morning** (short retention). A line is written only when a request arrives
   10+ minutes into a window, so play longer than 10 minutes. Row counts in the tables above are the durable fallback.
3. Mark Phase 7 done in the plan.

Also waiting: OK for CR1.4; review of the new 3–5 word puzzles (writer repo `snatchphrase/REVIEW.md`), then a second sync.

This note and the plan status are committed locally on the original game branch (PR #82) after the merge, **not pushed**: carry them
in the next Snatchphrase PR. The main checkout holds an old untracked `docs/snatchphrase-plan.md` ("Nothing built"); the
merged one on `origin/main` is the real plan.
