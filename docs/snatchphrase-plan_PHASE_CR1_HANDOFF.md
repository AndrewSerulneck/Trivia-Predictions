# Snatchphrase — CR1 handoff (code review of Phases 1–6)

Written 2026-12-07 by Claude Opus 5.5 (high), the model the plan names for CR1.

## Summary for Andrew

I reviewed everything built so far for Snatchphrase and found **7 problems, none live** (the game is switched off and its
database changes aren't applied). The three that matter:

1. **The "No one got it" card can be skipped on the TV.** If someone guesses just after the last letter appears, the
   TV isn't told the puzzle ended and may miss most of the 8-second answer card.
2. **Snatchphrase points don't show on the Today / This week / Month / Year leaderboards**, only on All-time.
3. **A player signed in at one bar could start Snatchphrase at another bar** and keep it running on that bar's TV. Whether
   that's possible in production depends on a setting I didn't read (`VENUE_PRESENCE_ENFORCEMENT`); the fix is small
   either way.

The other four are minor (a rare missed "Out this round." message, a puzzle-sync safety check, and two tidy-ups).

Each fix is written up as a step in the plan (**CR1.1–CR1.4**) and **waits for your OK**. Launch (Phase 7) should wait
for CR1.1–CR1.3. No code was changed in this review.

---

## For the next agent

### 1. Next phase, scope

**CR1.1** (Opus 5.5 / high), once Andrew says OK: SQL fixes F1 + F3 + the F2 index, folded into the two unapplied
migrations. Then CR1.2 (Sonnet 5.5 / medium), CR1.3 (Sonnet 5.5 / medium), CR1.4 (Haiku 5.5 / low). Full steps,
including the test that must fail first, are in `docs/snatchphrase-plan.md` §"CR1 remedial phase details".
**Out of scope:** applying migrations, pushing, Phase 7.

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  `feat/snatchphrase`. Reviewed at `6846e568` (Phase 6) over `origin/main` `cf781eea`. This review adds one docs-only
  commit (plan + this note). **Not pushed**, no PR (push once, in Phase 7).
- Database: nothing applied or written. Migrations `20261207144209_snatchphrase.sql` and
  `20261207150621_snatchphrase_engine.sql` are still local-only, so CR1.1 edits them in place (Phase 1 planned this).
  Re-check with `supabase migration list` first.
- The root checkout has other people's uncommitted edits. Don't touch it.

### 3. Decisions made (don't re-ask)

- Every finding was checked against the code by hand; all are "introduced" by this branch. None is a live hole, so all
  wait for Andrew's OK (CLAUDE.md §Code review findings).
- F3 is fixed in SQL (`snatchphrase_drive` checks `users.venue_id`) rather than with an extra read in `mayDrive`: no
  extra round trip, and it matches the solve RPC's own venue check.
- F2's leaderboard source is "all" only, like Crowd Sourced; a game-filter entry is a question for Andrew, not CR1.2.
- F5 converts only the two new functions in `lib/venueScreen.ts` (that file uses `function` throughout).

### 4. Files

Changed: `docs/snatchphrase-plan.md` (status line; phase table rows CR1.1–CR1.4; §CR1 findings table F1–F7 and phase
details). New: this file. No code changed.

### 5. Facts and traps

- `scripts/test-snatchphrase-sql.cjs:270-271` **pins the F1 bug** ("and a late guess closes it"); CR1.1 rewrites it.
- `VENUE_PRESENCE_ENFORCEMENT` is set on Vercel for Development, Preview and Production (`vercel env ls`, 148 days
  old). Its value was not read (encrypted; never decrypt it). Code default is off (`lib/venuePresence.ts:167`).
- F7 needs two replies to arrive out of order; it's the likely cause of the flaky Phase 3 phone-server test.
- The code-review tool ran as a forked agent; its raw output named F1–F6. F7 is the Phase 6 handoff's "plausible"
  item, verified in code here (`lib/snatchphraseLive.ts:33`, `lib/snatchphrase.ts:29-30`, `lib/snatchphraseGuess.ts:107-108`).

### 6. How to run, and verification

Review only. Each remedial phase's proof: `npm run test`, `npm run lint`, `npx tsc --noEmit`, plus
`npm run test:snatchphrase-sql` (CR1.1) and `npm run snatchphrase:simulate` (CR1.1, numbers unchanged from the Phase 6
handoff). Still unverified from earlier phases: the 25-connection race (no local Postgres), real phone keyboards, real
Realtime, a real TV.

### 7. Open questions for Andrew

- OK to do CR1.1–CR1.4?
- Carried over: install Postgres for the race test? Safety poll 20 s → 40 s? O1 name check; C1 puzzle review; solo
  players earning Prizes; FAQ / rules / privacy mentions. New: a "Snatchphrase" entry in the leaderboard game filter?

### 8. Recommended first steps

1. Confirm Andrew's OK. 2. `supabase migration list` in the worktree (both Snatchphrase migrations local-only).
3. CR1.1 step 1: rewrite the late-guess SQL test and watch it fail. Model / effort: **Opus 5.5 / high**.
