# Crowd Sourced: CR2.2 handoff (only people who answer count; done 2026-12-02)

## For Andrew

**Fixed: a game-night Prize could be won by people who never played.** Game nights are still switched off, so nobody was affected.

- **Phones that only sat there counted** (F18). One person with two phones, or friends who sit down and put their phones away, counted as
  players. Now a game counts for somebody only if they answered in it at least once. A wrong answer counts; a teammate's idea doesn't.
- **A Prize always has a minimum now** (your choice (b)). The Prize screen starts at 6 players and won't go below 4 (two a side). Only
  people who answered count toward it. "No minimum" is gone for this Prize.
- **Sitting down early reserved a Prize** (F21). When there are more winners than Prizes, those who answered in the most games are paid
  first, then the earliest to sit down.
- **A loser who deleted their account could cost the winners** (F22). The count now comes from the games themselves, so it doesn't drop.

**What it still can't stop:** one person with two phones who types one letter a game on the second phone. That is what the minimum of 6 is for.

**Your choice (a)** (the winners still get the Prize after a walkout, with two games finished) is recorded for CR2.5, the next fix.

**Database:** one change, applied to production today: the function the Prize sweep reads now also says who answered. Checked: it works for
the server and is refused to the public. Undo: a new migration that restores the old function.
**Not live:** the code is committed on the `feat/crowd-sourced-prize` branch only, not pushed. **Cost:** none (same one call per run).
**Needs you:** say go for CR2.5.

## For the next agent

### 1. Next phase
**CR2.5** (what a team must have played to win the Prize, F20), Opus 5.5 / high. Choice (a) is given (D88): a team qualifies with three
counted games, at least two finished, none walked out of; the best-placed team that qualifies wins. Spec: plan §11 "CR2.5". It edits
`decideNightPrize` (`lib/crowdSourcedPrizes.ts`), the same function CR2.2 changed. No migration. Out of scope: switches, the TV (Phase 15),
scoring, questions. Andrew hasn't said "go" for CR2.5 itself yet; he gave the choice.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`. CR2.2 is one commit on top of CR2.4 (`4b931f27`); see
  `git log --oneline -3`. Not pushed, no PR. Batch B = 13, 14, CR2 and its fixes: one PR at the end of the batch.
- **Migration `20261202140000_crowd_sourced_night_prize_answers.sql` applied to production 2026-12-02** (`supabase db push`, after
  `migration list` and `--dry-run` showed only it). **None pending.** Production has 0 game nights, so the new fields were seen only empty.
- No env var, flag, deploy, paid call, store release or production data changed.
- The plan here still doesn't know about CR1.3 (`8d72e942` on `feat/crowd-sourced`) or CR1.5 (`d239f38a` on `feat/crowd-sourced-cr15`).
  Merging batch A and B's plan docs is the batch PR's job.

### 3. Decisions
- Andrew, 2026-12-02: "Execute CR2.2 and I accepted your recommended answer to questions a and b." Recorded as D87 (choice (b) and the
  counting rules) and D88 (choice (a), for CR2.5). D79's minimum rule is marked replaced.
- Choices where the spec was silent:
  - `PrizeMember.games` became `answered` (nothing else read it). `PrizeNight` gained `players`; the sweep passes `{ ...result, players }`.
  - A member's game counts if the **seat's team in that game** isn't the game's `extra_for` (not the member's team now): a player who
    changed team mid-night is judged by where they sat, like `members.games`.
  - `players` counts distinct member ids that answered in **any** of the night's games, extra ones included (spec).
  - `answers` that is missing or not a JSON number counts as 0 (and doesn't break the cast).
  - `readUnpaidNights` **throws** if a row lacks `players` or a member lacks `answered` (an old database function): the night stays
    unchecked and is retried, rather than being stamped with nobody paid.
  - A `players` that isn't a number never meets a minimum (`!(players >= minPlayers)`); with no minimum it isn't looked at.
  - `createNightReward`: a missing minimum, or one below 4, is refused with `NIGHT_PRIZE_MIN_PLAYERS_MESSAGE`
    ("Minimum players must be a whole number from 4 to 100."); 100 is the shared `REWARD_MIN_PLAYERS_MAX`, written literally to avoid an
    import cycle (`rewardDefinitions` imports `crowdSourcedPrizes`) and pinned equal by a test.
  - Wizard: for this Prize the two chips are hidden, the number box shows at once with 6, `min` 4; any bad value shows the night message.
    Picking any definition now resets the box (6 for this Prize, 3 for others).
  - Wording: fine print "Up to 5 prizes, most games first, then first to sit down. Answer in at least 2 of your team's 3 games. The team
    must finish all 3. At least 6 players need to answer."; partner's terms "… At least 6 players need to answer."; wizard line "Pay out
    only if at least this many players answer that night."; `/rules` two sentences (who wins, and the minimum).

### 4. Files
- `supabase/migrations/20261202140000_crowd_sourced_night_prize_answers.sql`: `create or replace` of `crowd_sourced_nights_unpaid`
  (an `answered` CTE over the night's games' `summary.seats`), with its revoke/grant restated.
- `scripts/test-crowd-sourced-sql.cjs`: loads it (`ANSWERS`).
- `lib/crowdSourced/server/nightPrizes.ts`: `FinishedNight.players`, `answered` per member, the out-of-date check.
- `lib/crowdSourcedPrizes.ts`: `answered` in `isEligible` and the order; `players` from the night; `NIGHT_PRIZE_LEAST_MIN_PLAYERS` (4),
  `NIGHT_PRIZE_DEFAULT_MIN_PLAYERS` (6), `NIGHT_PRIZE_MIN_PLAYERS_MESSAGE`; terms wording.
- `lib/nightPrizeAwards.ts` (`payPrize` passes `players`), `lib/rewards.ts` (`createNightReward`), `components/rewards/CreateRewardWizard.tsx`
  (`minPlayersRequired`), `lib/rewardDescription.ts`, `app/rules/page.tsx`.
- Tests: `tests/night-prize-awards.test.ts`: the synthetic `night()` now also writes three ended games with every player answering (helper
  `games()`, option `games`), describe "who answered, as the database counts it (CR2.2)", and, nested in the CR2.1 describe to reuse its real-route
  helpers, "only people who answer count (CR2.2: F18, F21, F22)" with E, F, G, H and Y (two cases, real games). CR2.1's `endGames` now writes
  each seat's `answers` (one by default). `tests/lib.crowd-sourced-prizes.test.ts` (rewritten for `answered`/`players`, F21 order),
  `tests/night-prizes.test.ts` (minimum required, wizard, wording, `/rules`), `tests/api.crowd-sourced.test.ts` ("an idea isn't an answer").
- Docs: plan (status, D79 note, D87, D88, table, F18/F21/F22 fixed, §9, §10, §11 CR2.2 as built, Standing rules); probes doc (CR2.2 line).

### 5. Facts and traps
- A seat's id in a game is its member's id, so summaries can be matched to members per night (`member_id` is unique per night only).
- Members rows are deleted with the account (`on delete cascade`); summaries aren't, which is why `players` reads summaries.
- The cleanup closes a stale game with `summary = {"phase": "abandoned"}`: no seats, so it counts for nobody.
- Any test that ends night games by writing summaries must put `answers` in the seats, or nobody is paid. The probes in
  `docs/crowd-sourced-plan_CR2_PROBES.md` don't, so they now print "nobody paid".
- PGlite refuses several statements in one `query()` call; loop them.
- Don't run `npx prettier --write` on `CreateRewardWizard.tsx`: the repo's config reflows the whole file (it isn't kept formatted). It was
  restored with `git show HEAD:… >` and the edits reapplied.

### 6. How it was verified (2026-12-02)
- **Must fail first:** with the old code, the SQL count test, the out-of-date test, E, F (`[1, 3]` paid), G (`[9, 1]`), H (nobody) and Y
  (only open: paid) failed.
- **Broken on purpose**, 15 ways (extra game counted for its team; a seat without an answer; the number check on `answers`; `players` from
  member rows; a join that changes nothing; eligibility ignoring answers; leaving early allowed; no most-games-first; NaN meets the minimum;
  minimum optional; floor dropped; wizard "No minimum"; wizard floor; wizard default; old function read as nobody). 12 caught at once.
  Of the three survivors: the join was a no-op; the number check got a test (a seat whose `answers` is a string) and is now caught; the
  "minimum optional" line was redundant (the floor check already refuses null) and was removed.
- `npm run test`: 649 files, **9,035 passed**, 13 skipped (was 9,022). `npm run test:crowd-sourced-sql` passed. `npm run lint` clean.
  `npx tsc --noEmit` clean.
- **Production, read-only, after the push:** the function answers the service role (0 unpaid nights; 0 nights exist) and refuses anon (42501).
- **Not verified:** a real game night on production (switch off); the wizard in a real browser (component test only).

### 7. Open questions
Andrew's go for CR2.5 (choice given). CR1.3 and CR1.5 still wait for his OK (batch A). Nothing new from CR2.2.

### 8. First steps for the next phase
`cd .claude/worktrees/crowd-sourced-prize && git log --oneline -3 && git status --short`. Read plan §11 CR2.5 and D78/D88. Save probes J, R, S, T
from `docs/crowd-sourced-plan_CR2_PROBES.md` into `tests/_cr2/` (delete after); note the night probes now need `answers` in their summaries
(see §5). Turn them into failing tests, then change `decideNightPrize` and `standings.ts`. Model / effort: Opus 5.5 / high.
