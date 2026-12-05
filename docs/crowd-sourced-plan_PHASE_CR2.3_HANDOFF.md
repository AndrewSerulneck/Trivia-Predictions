# Crowd Sourced: CR2.3 handoff (a quiet room; done 2026-12-02)

## For Andrew

**Fixed: two ways a quiet moment at the bar could cost a game night its Prize.** Game nights are still switched off, so nobody was
ever affected.

- **The bar's Wi-Fi drops, or everybody's phone is in a pocket, between rounds** (F19): before, two minutes of nobody looking ended the
  night the moment the first phone came back, and nobody got the Prize. Now only time somebody was watching counts. A team that really
  has gone still ends the night, about 2 min 50 after its phones went quiet instead of 2 minutes.
- **A team whose phones were all locked when the round started** (F27): before, it sat out the whole round (15 minutes) and could run out
  of evening for its third game. Now the round waits up to 30 seconds for it, once, and starts the moment it is back.
- Measured on 300 simulated five-team nights with phones locked between rounds and Wi-Fi drops of 1, 2 and 5 minutes: **all 300 now
  get their three games inside 90 minutes; before, 152 did** (148 ended early). One phone a team, half of them locked, plus drops:
  294 now, 106 before. Nights without trouble are unchanged (66 minutes on average).

**Database: all three waiting game-night changes are now applied to production** (on your word today): Phases 13 and 14, and CR2.1.
I checked them there without writing anything: four new empty tables the public can't read, and the new functions answer only the
server. Nothing is switched on.

**Not live:** the CR2.3 code is committed on the `feat/crowd-sourced-prize` branch only, not pushed.
**Needs you:** OK for CR2.2, CR2.4 and CR2.5 (CR2.2 and CR2.5 with choices (b) and (a), plan §10).

## For the next agent

### 1. Next phase
**CR2.4** (the sweep: never two Prizes for one, never stuck, old Prizes end; F17, F23, F24), Opus 5.5 / high, once Andrew OKs it. CR2.2
waits on choice (b), CR2.5 on choice (a) and CR2.2. All specified in plan §11. Out of scope for all of them: turning switches on, the TV
(Phase 15), scoring, questions.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`. CR2.3 is one commit on top of CR2.1 (`8b3e1842`);
  see `git log --oneline -3`. Not pushed, no PR. Batch B = 13, 14, CR2 and its fixes: one PR at the end of the batch.
- **Migrations: none pending.** Applied 2026-12-02 with `supabase db push` from this worktree, after `supabase migration list` and
  `--dry-run` listed exactly `20261201150000_crowd_sourced_nights.sql`, `20261201170000_crowd_sourced_night_prizes.sql` and
  `20261202120000_crowd_sourced_schedule_change.sql`. CR2.3 has no migration. Undo (only if ever needed, nothing uses them while the switch is
  off): a new migration dropping the four `crowd_sourced_schedules` / `_nights` / `_night_members` / `_night_games` tables and their functions,
  and restoring `challenge_campaigns_game_types_valid` from `20261019213121` (only if no campaign has `crowd-sourced`).
- To run `supabase` here the worktree needed the link files: `supabase/.temp/{project-ref,linked-project.json,pooler-url,…}` were copied
  from the main checkout (git-ignored). Already done in this worktree.
- No env var, flag, deploy, paid call, store release or production data changed.
- The plan here still doesn't know about CR1.3 (`8d72e942` on `feat/crowd-sourced`) or CR1.5 (`d239f38a` on `feat/crowd-sourced-cr15`);
  other chats did those. Merging batch A and B's plan docs is the batch PR's job.

### 3. Decisions
- Andrew's "Execute CR2.3. Also apply all migrations that need to be applied" (2026-12-02) is the OK for CR2.3 and for the three
  migrations. CR2.2, CR2.4 and CR2.5 still wait. Recorded as D84 (F19) and D85 (F27).
- Done as plan §11 CR2.3 specified. Choices where the spec was silent:
  - `missingSince` is not cleared when a break begins (the spec said "null when a break begins"): it is always null when a round starts,
    because a round needs two ready teams, and `betweenRounds` sets it in the same request. Clearing it was dead code (a mutation proved it).
  - The hold is stored as `hold: { round, until }`, cleared when a round starts. `until` is `startTime + holdMs`, fixed when first set, so
    a phone that comes and goes can't push it; `startTime` itself can still move with `readyAt` + `settleMs` as before.
  - "Never past `endsAt`": no hold is made if `at + holdMs >= endsAt`, and one already made is dropped if the partner shortens the evening
    under it. (Holding up to `endsAt` would have meant no round at all.)
  - A team "nearly here" = owed a game, not here (45 s), and some member not left and not in another game seen within `seatWithinMs`
    (180 s). Its own heartbeat (a request) makes it here, so the round starts on that request.
  - New fields are optional in `NightState` and read with `?? null`; `missingSince` is written only when it differs, so an older stored
    night isn't rewritten for nothing (none exist: the tables were empty when checked).
  - No new words on screen: the lobby already counts down to `deadlineAt` ("Game 2 in 0:28").

### 4. Files
- `lib/crowdSourced/nights/night.ts`: `nearlyHere`, `missingSince` / `setMissing` (F19), `holdFor` (F27); `betweenRounds` uses them;
  `openNight` sets both fields null; `startRound` clears `hold`.
- `lib/crowdSourced/nights/shapes.ts`: `NightState.missingSince?`, `NightState.hold?`.
- `lib/crowdSourced/rules.ts`: `CROWD_SOURCED_NIGHT.holdMs = 30 s`; `noShowMs` comment now says "from when somebody first saw it missing".
- Tests:
  - `tests/lib.crowdSourced.night.test.ts`: describe "a quiet room" (U, U2, U3, gap reset, watched gap, last round, old stored night, W, W2,
    one hold a round, a phone that comes and goes, between rounds, Leave / gone too long / busy, only with two teams, `endsAt`); "everyone
    gone but one" rewritten to the new timing (ends at 60 s + 120 s with 20 s heartbeats); the simulation's `night()` takes `drops` and a new
    test runs 100 ordinary + 250 chaotic nights with drops of 60, 130 and 300 s, asserting no night ends while the teams that were ready come back.
  - `tests/api.crowd-sourced-nights.test.ts`: describe "a quiet room" (U, U3, W, W2 on the real route and night SQL).
  - `tests/components.crowd-sourced-night.test.ts`: a held round's later deadline is counted down to and asked for (passes before and after:
    the phone already handled it; it pins what the fix relies on).
- Docs: plan (status, D84, D85, table, §10, findings F19/F27 fixed, §11 CR2.3 as built, Standing rules, Phases 4/13/14/CR2.1 headings now
  "migration applied", CR2's PostgREST item checked); `docs/crowd-sourced-plan_CR2_PROBES.md` (U, U2, U3, W now real tests).

### 5. Facts and traps
- In `w.tick()` of the night test harness every phone in `open` is marked seen at that moment; to make a Wi-Fi drop you must empty `open`
  and move `w.now` without ticking.
- TypeScript narrows `w.state.phase` after an `if (… === "break")` and won't see that a later tick changed it; the simulation casts
  `(w.state as NightState).phase` (commented).
- The component test's `payload()` stamps `serverNowMs` when built: a reply built in advance makes the phone think its clock is off.
  Build replies inside the mock.
- A drop that starts after a team was **already** seen missing still counts the watched part: e.g. missing for 10 s, then a 130 s drop,
  ends the night when the first phone returns (140 s > 120, but < 165, so no reset). That is the specified rule; the simulation only
  asserts nights that were ready when the drop began.
- Old probes in `docs/crowd-sourced-plan_CR2_PROBES.md` still describe U/W; W there leaves the phone unseen 5 min (> 180 s), so it is
  correctly not waited for.
- The measuring script (not kept in the repo): `/private/tmp/claude-501/-Users-andrewserulneck-Documents-Trivia-Predictions/f1da8ef9-8aee-44bd-8ad2-bd9447fd6e97/scratchpad/cr23/measure.test.ts`
  (scratchpad, may be gone). It imported the old engine from a copy of `git show 8b3e1842:lib/crowdSourced/nights/night.ts`.

### 6. How it was verified (2026-12-02)
- **Must fail first:** with the old `night.ts` restored, U, U2, U3, W, W2 and the drop simulation fail in the engine tests (14 fail in all,
  some only for the new fields), and all four API tests fail.
- **Broken on purpose**, 8 ways (no gap reset; ready doesn't clear; second hold allowed; no `endsAt` guard; waits after the team is back;
  waits for a team gone long; no hold at all; and the dead break-start clear, then removed): each live part fails at least one test.
- `npm run test`: 649 files, **9,001 passed**, 13 skipped (was 8,980). `npm run lint` clean. `npx tsc --noEmit` clean.
  `node scripts/test-crowd-sourced-sql.cjs` passes.
- **1,000 chaotic nights with drops, once** (the drop test with 1,000 instead of 250): pass, 12.6 s.
- **Five-team nights inside 90 minutes** (300 each, games 12–18 min, heartbeats every 20 s, old engine → new):
  calm 300 → 300 (66 min mean); 25% of phones locked in breaks 300 → 300; plus Wi-Fi drops 60/130/300 s at 30% of breaks **152 → 300**
  (148 → 0 ended early); one phone a team, 25% locked 297 → 300; one phone a team, 50% locked, plus drops **106 → 294** (184 → 0 ended early;
  the 6 left ran out of evening).
- **Production, read-only, after the push:** the four tables exist with 0 rows; `anon` is refused (42501) on each, and on
  `crowd_sourced_night_under_way`, `crowd_sourced_night_here` and `crowd_sourced_schedule_change`; the service role gets answers;
  `nightResults.ts`'s embedded select works on real PostgREST.
- **Not verified:** real phones on a real night (switch off); two real database connections at once (unchanged since CR2.1).

### 7. Open questions
Plan §10: OK for CR2.2, CR2.4 and CR2.5, choices (a) and (b). Nothing new from CR2.3.

### 8. First steps for the next phase
`cd .claude/worktrees/crowd-sourced-prize && git log --oneline -3 && git status --short`. Read plan §11 CR2.4, save its probes (V, I, L, M, Q)
from `docs/crowd-sourced-plan_CR2_PROBES.md` into `tests/_cr2/` (delete the folder after), see them happen, then turn them into failing
tests. Model / effort: Opus 5.5 / high.
