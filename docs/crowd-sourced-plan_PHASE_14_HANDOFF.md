# Crowd Sourced: Phase 14 handoff (Prize and Share to social, built off; done 2026-12-01)

## For Andrew

Partners can offer a Prize at a scheduled game night, and promote the night on Instagram and Facebook. Both are built and
switched off. Nobody sees anything.

**How it goes:** the partner picks one game night and the most winners (1 to 10), sees that number before saving, and reads
that some questions are risqué. Everyone on the winning team gets a coupon, up to that number. It can't be won at a
pick-up game. Results shows the night, its winning team and each player's score. Changing or cancelling the night warns
about the Prize first, pays anything owed, then retires it.

- **Live?** No. Nothing is pushed, and **two database changes wait to be applied**: Phase 13's, then this one.
- **Checked:** the payment code was broken on purpose in 70 ways; after adding six tests, all that could matter were caught.
- **Cost:** nothing while off. On, about 17,000 tiny database calls a month, whatever the number of bars. No new scheduled job.
- **Needs you:**
  1. **OK to apply both database changes?** Phase 14's needs Phase 13's, and an agent may only apply its own.
  2. **Before it's switched on:** a team is losing its third game and quits. Do the winners still get their Prize? Today,
     no: all three games must be played to the end. Nobody can be handed a Prize, but sore losers can cost the winners
     theirs. "Yes" protects the winners, but two groups of friends could fake a win.

## For the next agent

### 1. Next: CR2, review of Phases 13 and 14 (Opus 5.5 / high)
Plan §11 "CR2": prize eligibility, collusion, double award, occurrence dates and time zones. §9 lists the known weak points. Out
of scope: TV (15), CR1.2–CR1.5, turning anything on. CR2 waits for nothing.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`, rebased onto
  `feat/crowd-sourced-nights` (`3f1060f5`: Phase 13 with CR1.1). Three commits on top: the design, the rules, and this one.
  Not pushed, no PR. Batch B (13, 14, CR2 and fixes) goes after batch A. Never merge 13 without 14.
- **Not applied:** `20261201150000_crowd_sourced_nights.sql` (13), then `20261201170000_crowd_sourced_night_prizes.sql` (14). No dry run
  has been seen: this worktree isn't linked, and on 2026-12-01 Phase 13's session got `ECONNRESET` from the pooler. The
  dry run must list only those two. 14's adds one value to `challenge_campaigns_game_types_valid`, one nullable column and
  index on nights, and three functions (service_role only). Undo: a new migration restoring the constraint of
  `20261019213121` (first delete any `crowd-sourced` campaigns) and dropping the rest. **Both before the prize switch goes on.**
- No production data, env var, flag, deploy or paid call.

### 3. Decisions
Plan §2, D78–D83, all planning's. Andrew has answered none. D77's "no prize warning" is replaced by D81.

### 4. Files
- **Who is paid (pure):** `lib/crowdSourcedPrizes.ts` (`decideNightPrize`, the partner's words and limits).
- **Paying:** `lib/nightPrizeAwards.ts` (`payNightPrizes`), from `/api/cron/resolve-live-trivia-winners`. Reads and stamps in
  `lib/crowdSourced/server/nightPrizes.ts`.
- **A partner's change:** `lib/nightPrizeCascade.ts` (`changeNight`, `previewNightChange`), from `lib/ownerSchedule.ts`.
- **Creating:** `lib/nightPrizeSlots.ts`, `createNightReward` and the descriptions' slot read in `lib/rewards.ts`; definition and the
  `game_night` calendar in `lib/rewardDefinitions.ts` / `lib/rewardDescription.ts`; the night steps in `CreateRewardWizard.tsx`.
- **Results:** `lib/results/adapters/gameNight.ts`, `lib/crowdSourced/server/nightResults.ts`, one rule in `rewardPlacement.ts`.
- **Share to social:** `lib/promo/themes/crowdSourced.ts` and its two registry entries.
- **Also:** `ChallengeGameType` `crowd-sourced` and its labels, `/rules`, `scripts/test-crowd-sourced-sql.cjs`.
- Tests: `night-prize-awards` (the real sweep on the real SQL), `night-prizes` (everything else), `lib.crowd-sourced-prizes`, and additions
  to the cron, schedule, ownership, promo and server contract tests.

### 5. Facts and traps
- A file whose path matches `crowd-?sourced` may not name campaigns or definitions (server contract). Hence `nightPrize*` at the
  top of `lib/`, and the split between paying and reading.
- `payNightPrizes` calls `settleDueNights` (20 at most) for every bar, also when asked about one.
- `awardCycleWinner` raises a quota of 0 to 1: the sweep refuses a maximum outside 1–10 before it.
- A Prize with no night pinned pays nothing. Elsewhere, no pin means "every game".
- `NightUnderWayError` carries the name `ScheduleChangeSettlementError`, so the routes answer 409 with its message.
- `listChallengeCampaigns` caps at 200 a bar and finalizes closed cycles as it reads, as in the Live Trivia sweep.
- Coupons and Results date a win in the bar's zone: a night schedule's own zone isn't looked up (`listScheduleTimezones` reads
  `trivia_schedules`). They differ only if a partner chose another zone.
- The prize switch off leaves finished nights unpaid until it is on again. Nothing expires them.
- A night that starts between `changeNight`'s check and its write loses its Prize. Not raced; for CR2.
- In the worktree guard, use Edit/Write or a scratchpad script, and one plain `git` command at a time. A dev server here needs
  `npx next dev --webpack -p <port>`; delete its `.next` afterwards or `tsc` reports pages that are gone.

### 6. Verified / not verified
- 2026-12-01: `npm run test` (649 files, 8,952 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`,
  `npm run test:crowd-sourced-sql`, `npm run test:account-deletion-sql`.
- Broken on purpose: 66 edits, 58 caught. Two were redundant checks, now removed; six were real gaps, now tested. Re-run:
  those six plus four new edits, 9 of 10 caught; the tenth changes nothing (an overwritten spread).
- Browser, Chromium and WebKit at 390 and 320 px, on a temporary page (since removed), no database: the wizard start to finish,
  what it sends, and `/rules`. No page errors, nothing under 12 px, nothing scrolls sideways. WebKit draws the number
  list 24 px high: the wizard's existing inline select, unchanged. `/verify`'s own steps need the shared production
  database, so they weren't run.
- Share to social, by eye: the Reel's frames in Chromium and WebKit, the Post and Story in Chromium only (WebKit drew them
  without error; nobody looked). Andrew hasn't seen any of them.
- **Not verified:** production (migrations not applied); PostgREST's embedded read in `nightResults.ts` (the adapter is tested with it
  stubbed); two sweeps on two real connections (PGlite has one; `award_cycle_winner`'s lock is the existing one); the
  Partner Dashboard itself with the switch on; a real coupon; a screen reader; phones.

### 7. Open questions
The two in "Needs you". Plan §10 question 1 before the prize switch goes on.

### 8. First steps
`cd .claude/worktrees/crowd-sourced-prize`, run §6's commands, read plan §9, D70–D83 and "Standing rules". Start CR2 with the two
unverified money-path items above: real connections, and the embedded read against a real PostgREST.
