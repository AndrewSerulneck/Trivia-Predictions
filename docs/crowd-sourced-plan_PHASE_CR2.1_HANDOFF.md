# Crowd Sourced: CR2.1 handoff (a partner's change never costs players their Prize; done 2026-12-02)

## For Andrew

**Fixed: four ways a partner could take a game night's Prize away from the players without meaning to.** Game nights are still
switched off and their database changes still aren't applied, so nobody was ever affected.

- **Changing the date or time while the night is being played** (F14): now refused, with "This game night has a prize and is being
  played. Try again when it's over." The title can still be changed. A night without a Prize can be changed as before.
- **Moving a one-time night after a team has sat down** (F15): tonight's waiting room closes, but the Prize now moves with the night,
  and next week's winners get it. Moved back the same evening by mistake, the night can be played after all.
- **Changing it at the very moment the night starts** (F16): the database now checks and saves in one step, so one of the two wins
  cleanly; the Prize is never lost in between.
- **Ending the Prize right after the last game, before it's paid** (F25): its winners are now paid first. While the night is being
  played, ending it is refused with the same words. Other games' Prizes still have this gap (noted in the Prizes plan, not fixed).

**Not live:** committed on the `feat/crowd-sourced-prize` branch only, not pushed. One new database change
(`20261202120000_crowd_sourced_schedule_change.sql`) waits behind the two game-night changes, which still need your OK to apply.
**Needs you:** OK for CR2.2–CR2.5 (CR2.2 and CR2.5 with choices (b) and (a), plan §10), and OK to apply the game-night migrations.

## For the next agent

### 1. Next phase
**CR2.3** (a quiet room doesn't end the night; F19, F27) or **CR2.4** (the sweep: never two Prizes for one, never stuck, old Prizes
end; F17, F23, F24), both Opus 5.5 / high, once Andrew OKs them. CR2.2 waits on choice (b), CR2.5 on choice (a) and CR2.2. CR2.4 edits
`lib/nightPrizeAwards.ts` and `lib/nightPrizeCascade.ts`, which CR2.1 changed: start from this branch's tip. Specifications: plan §11.
Out of scope for all of them: turning switches on, the TV (Phase 15), scoring, questions.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`. CR2.1 is one commit on `aee50fe4` (CR2's review);
  see `git log --oneline -3`. Not pushed, no PR. Batch B = 13, 14, CR2 and its fixes, one PR at the end of the batch.
- **Migrations not applied** (production untouched): `20261201150000_crowd_sourced_nights.sql`, `20261201170000_crowd_sourced_night_prizes.sql`,
  and now `20261202120000_crowd_sourced_schedule_change.sql`, in that order. The first two still need Andrew's OK (CR2 handoff §7); this
  one can't go before them. `supabase db push --dry-run` should list exactly these three (plus nothing from other branches) when the time comes.
- No production data changed, no env var, flag, deploy, paid call or store release.
- The plan here doesn't know about CR1.3 (`8d72e942` on `feat/crowd-sourced`) or CR1.5 (`d239f38a` on `feat/crowd-sourced-cr15`); other chats
  did those. Merging batch A and B's plan docs is the batch PR's job.

### 3. Decisions
- Andrew's "Execute CR2.1" (2026-12-02) is the OK for CR2.1 only. CR2.2–CR2.5 still wait.
- Done exactly as plan §11 CR2.1 specified; no departures. Choices made where the spec was silent:
  - `p_protect` null counts as protect (fail closed).
  - `changeNight` keeps a fast `isNightUnderWay` look before paying, so a plain refusal costs no sweep; the function re-checks under the lock.
  - It pays first only when a Prize would end (as before). With a Prize that survives the change, the sweep pays later as normal: the
    night keeps its own date and weekday, which is what the Prize matches.
  - Cancelling a schedule that is already gone answers "cancelled" (idempotent); updating one that is gone throws "Schedule not found." as before.
  - `settleNightPrizeBeforeEnding` does nothing while the prize switch is off (no night can be played or paid then).
- A no-show night whose end has passed still uses up its evening, even if the partner then moves the schedule later that same day (spec).

### 4. Files
- `supabase/migrations/20261202120000_crowd_sourced_schedule_change.sql` (new): `crowd_sourced_schedule_change(uuid, jsonb, boolean)` returns
  `{"outcome":"changed","schedule":{…row}}`, `{"outcome":"under_way"}` or `{"outcome":"not_found"}`; replaces `crowd_sourced_night_open` (schedule
  `for share`, reopens a no-game cancelled/no-show night) and `crowd_sourced_night_here` (`done` filter). Grants: `service_role` only.
  Undo: a new migration dropping the function and restoring the two from `20261201150000`.
- `lib/crowdSourced/server/schedules.ts`: `updateNightSchedule(id, input, protect)` and `cancelNightSchedule(id, protect)` call the function;
  `NIGHT_UNDER_WAY` / `NightUnderWay` is what they answer when refused.
- `lib/nightPrizeCascade.ts`: `changeNight(schedule, change, write)` — `write(protect)`; protect = any active Prize pinned; title-only
  (`keepsTiming`) skips the early look. New `settleNightPrizeBeforeEnding(prizeId, venueIds)`.
- `lib/nightPrizeAwards.ts`: a one-off is spent only by a `played` or `no_show` night (`SPENDS_A_SINGLE_PRIZE`).
- `lib/ownerSchedule.ts`: passes `protect` through. `lib/ownerCompetitions.ts`: for `crowd_sourced_challenge` only, settles first.
  `app/api/owner/competitions/[id]/route.ts`: `isScheduleChangeSettlementError` → 409 with the message (the client already shows it).
- Tests: `scripts/test-crowd-sourced-sql.cjs` (new block "A partner's change to a night (CR2.1)"; function count 29 → 30),
  `tests/night-prize-awards.test.ts` (describe "a partner's change while players are there (CR2.1)", and the F15 unit test),
  `tests/api.crowd-sourced-nights.test.ts` (K2 and "uses up its evening for good"), `tests/crowd-sourced-night-schedule.test.ts` (rpc stub
  `nightRpc`, F14/F16 at the route), `tests/api.owner.competitions.test.ts` (F25 at the route), `tests/helpers/crowdSourcedServer.ts`
  (`world.beforeNightCommit`).
- Docs: plan (status, table, §10, §11 CR2.1 as built, findings F14/F15/F16/F25 marked fixed, Standing rules), `docs/crowd-sourced-plan_CR2_PROBES.md`
  (which probes are now tests), `docs/rewards-system-plan.md` §7 (the F25 gap for other Prizes).

### 5. Facts and traps
- Lock order is schedule, then night. `crowd_sourced_night_commit` takes only the night, so a commit can't deadlock with a change; a change
  that wins makes the commit answer `conflict`, and `apply` re-reads (that is how "change first" ends with no round).
- The version bump writes both `version` and `state.version`; if they ever differ, every later commit raises "the version must rise by one".
- `to_jsonb(schedule)` gives `start_time` as `2026-12-11T01:00:00+00:00`; `deriveEndTimeIso` reads it fine.
- `tests/api.crowd-sourced-nights.test.ts` "starts on a request…" was flaky before this phase: its "no answer ids" regex `b\d+-a\d` matched random
  UUIDs (`…17b0-a3…`). Now `(?<![0-9a-f])b\d+-a\d`. The same loose regex is in `tests/helpers/crowdSourcedSim.ts:79`, left alone (no UUIDs there).
- The CR2 probes for D and X bypass the new paths (raw update; a flag flip), so they still print the old outcome. The real tests don't.
- Never `git checkout` a file to undo a trial: the mutation runs here copied files aside to the scratchpad and copied them back.

### 6. How it was verified
- Before: the probes A, B, B2, C, D, K2, X reproduced every loss (output saved during the session, not kept).
- After, 2026-12-02: `npm run test` 649 files, **8,980 passed**, 13 skipped (was 8,959); `npm run lint` clean; `npx tsc --noEmit` clean;
  `node scripts/test-crowd-sourced-sql.cjs` passes.
- **SQL broken on purpose**, 11 ways (no under-way check; `break` unprotected; no version bump; state version not bumped; title-only ignoring
  start or days; null protect = off; reopen ignoring games or reason; `done` ignoring the end or every no-game night): all 11 caught.
- **Code undone on purpose**, 8 ways (F15 condition; old guard; write unprotected; settle no-op; settle not called; and three in the migration):
  each fails at least one new test.
- **Not verified:** two real database connections (the locks were reasoned about and tested one connection at a time in PGlite); a real
  PostgREST call of the new function; the partner dashboard by hand with the switch on.

### 7. Open questions
Plan §10: OK for CR2.2–CR2.5, choices (a) and (b); OK to apply 13's and 14's migrations (then this one). Nothing new from CR2.1.

### 8. First steps for the next phase
`cd .claude/worktrees/crowd-sourced-prize && git log --oneline -3 && git status --short`. Read plan §11 for CR2.3 or CR2.4, save its probes
from `docs/crowd-sourced-plan_CR2_PROBES.md` into `tests/_cr2/` (delete the folder after), see them happen, then turn them into failing tests.
Model / effort: Opus 5.5 / high for CR2.2–CR2.5.
