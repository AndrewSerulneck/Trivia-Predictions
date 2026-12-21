# Crowd Sourced pace & clarity — Phase 1 handoff (switched-off questions never reach a game)

Plan: [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md). Owner plan:
[crowd-sourced-plan.md](crowd-sourced-plan.md). Date: 2026-12-20.

## For Andrew

- **What changed:** when a survey question is switched off in the admin, it no longer turns up as a round in Crowd
  Sourced (pick-up games and game nights). Switching it back on brings the round back at once; no rebuild is needed.
- **Live?** The database part is **live in production now**. Production has 44 rounds; 36 now play. The 8 switched off on
  Dec 18–19 (cs-112, cs-120, cs-123, cs-129, cs-137, cs-164, cs-184, cs-737) are out. The live website needed no change
  for this. The small admin and build-script changes are committed on the branch, not pushed. They go out with the rest
  of the plan at Ship.
- **One side effect:** the hand-run `crowd-sourced:survey-status` count of "rounds ready" no longer counts a
  switched-off question, because it can't become a round now. Its survey answers are still kept (D112).
- **Needs you:** nothing for Phase 2. One optional question is below (the local copy of the question sheet is out of date).

## For the next agent

### 1. Next phase: Phase 2 — 60 s clocks and longer reveals (D129, D130)

Scope and steps are in the plan, § "Phase 2". Out of scope: the clock's look (Phase 4) and wording (Phase 5).
**Model / effort:** Sonnet 5.5 / medium. Phases 5a (wording table, doc only) and 6 (names before picking a side; Opus
5.5 / high, needs a migration) can also start now, since both only depend on Phase 1.

### 2. Starting state

- Branch `feat/crowd-sourced-pace-clarity`, on top of `fa05f70d`. Phase 1 is one local commit ("Crowd Sourced Phase 1: …").
  Nothing is pushed: the branch also carries the unpushed D125–D127 lobby work from `fix/crowd-survey-word-check`.
  One PR for the whole plan, at Ship.
- **Production database:** migration `20261220223430_crowd_sourced_rounds_skip_off_questions.sql` was applied on
  2026-12-20 with `supabase db push`. Before that, `supabase migration list` and `supabase db push --dry-run` showed only this file.
  No data was written; it adds a view and redefines two functions.
- **Undo** (only if needed): a new migration that copies `crowd_sourced_start_data` again from
  `20261130132017_crowd_sourced_games.sql` (line 326) and `crowd_sourced_night_boards` from
  `20261201150000_crowd_sourced_nights.sql` (line 257) as `create or replace`, then
  `drop view public.crowd_sourced_playable_boards`. Do the undo only after the admin code reads `crowd_sourced_boards` again.
- `data/crowd-sourced/boards.json` is still untracked and unchanged. It was not committed, written or deleted.

### 3. Decisions

- D128–D135 were copied into the owner plan's decision table (`docs/crowd-sourced-plan.md`, after D127), each
  credited "Andrew, 2026-12-20".
- **One rule, one place:** instead of pasting the `not exists` check into each function, I added a view
  `public.crowd_sourced_playable_boards` (`security_invoker = true`, `select` granted to `service_role` only, revoked from
  public/anon/authenticated). Both pools and the admin read it. The plan allowed this ("a view or helper function is
  fine if it's simpler").
- `getSurveyRoundsReady` (`lib/crowdSourced/server/surveyAdmin.ts`) now counts asked questions only. Before, it counted
  switched-off ones too ("asked or Off", from D111/D112). D131 makes a switched-off question unable to be a round, so
  counting it as ready would be wrong. The test that pinned the old behaviour was rewritten (see §4).
- A new standing rule ("Rounds dealt") was added to the owner plan's § "Standing rules".

### 4. Files

- `supabase/migrations/20261220223430_crowd_sourced_rounds_skip_off_questions.sql`: the view, then both functions
  copied exactly. Only `from crowd_sourced_boards b where b.active` changed, to `from crowd_sourced_playable_boards b`.
  Checked by `diff` against the originals: the only other change is `create` → `create or replace`. The revoke/grant
  pairs are repeated at the end.
- `lib/crowdSourced/server/admin.ts` `countRoundsInGame`: reads `crowd_sourced_playable_boards` (the `active` filter is
  in the view). It feeds the admin question list's "in game" flag (`surveyQuestions.ts` `listQuestions`) and the
  status's `addRounds` (`surveyAdmin.ts` `getSurveyOverview`).
- `lib/crowdSourced/server/surveyAdmin.ts` `getSurveyRoundsReady`: `q.ask &&` added to the filter.
- `scripts/crowd-sourced-build-boards.cjs` `main`: reads the sheet's `ask` column (`surveyQuestionsFromSheet(...).all`),
  builds from `playable` rows only, and lists switched-off rounds as `switched off: …` instead of `removed`. So they
  don't trip the "survey round would leave the game" guards. `keepDeletedRounds` still gets every sheet id, so an
  off round is not mistaken for a deleted question's round and carried along.
- Tests:
  - `tests/crowd-sourced-off-questions-contract.test.ts` (new): the view's rule and grants. Both functions' latest
    definitions deal only from the view. The admin reads the view. The build filters before `buildBoards`.
  - `scripts/test-crowd-sourced-sql.cjs`: a minimal `crowd_survey_questions(id, ask)` table in `SCHEMA`, loads the new
    migration (with the test clock), and checks: an off question isn't dealt, back on it is, a deleted question's round
    still plays, an inactive board stays out, and a night doesn't deal an off question.
  - `tests/lib.crowdSourced.survey-status.test.ts`: "keeps an Off question's answers but doesn't count its round until
    it's back on (D112, D131)" replaces the old "still … counts its round".
  - `tests/scripts.crowd-sourced-boards.test.ts`: the script drops an `ask = no` row from `boards.json` and puts it back.
  All four failed before the fix (checked).

### 5. Facts and traps

- The survey tables may be named only in `lib/crowdSourced/server/survey.ts` (`tests/crowd-survey-contract.test.ts`
  greps for `crowd_survey_\w+` strings). That is why the admin reads the view, whose name is `crowd_sourced_…`.
- `scripts/test-crowd-sourced-sql.cjs` replaces `clock_timestamp()` with `public.test_now()` in each migration. A new
  migration that is loaded without the swap breaks the "for 60 days" check far from where the cause is.
- **The local sheet is stale.** `data/crowd-sourced/starter-questions.csv` was last changed on Dec 11. It marks 29 rows
  `ask = no`, and none of the 8. Production has 193 off. The sheet is refreshed only by
  `npm run crowd-sourced:survey-pull`, which writes the sheet, so I didn't run it. The game doesn't need it: the view
  reads the live switch. Until a pull, the build still puts the 8 in `boards.json`. That is harmless, because the view
  keeps them out of games anyway.
- Build dry runs before and after (`npm run crowd-sourced:build`, with and without
  `--survey=data/crowd-sourced/raw/survey-latest.csv`): the only difference is the 29 locally-off rows leaving the
  counts (972 → 943 waiting). With the survey export, both runs give "Playable boards: 44" and no change to
  `boards.json`. Nothing was written (`--write` / `--import` never run).
- Cost: for each game start, one primary-key probe per active board (~44). No new request, cron or poll.

### 6. Verified

- `npm run test`: 723 files passed, 1 skipped; 10,281 tests passed. `npm run lint` and `npx tsc --noEmit` are clean.
  `npm run test:crowd-sourced-sql` prints "all checks passed".
- Production, read-only, after the push (service role via `node --env-file=.env.local`):
  - 44 active boards, 36 in the view, none of the 8.
  - `crowd_sourced_start_data` with a seatless game id returns 36 boards, none of the 8.
  - `crowd_sourced_night_boards` with a nil night id and `[]` returns 36, none of the 8.
  - The anon key reading the view is refused (`42501`).
- Not verified: a real rehearsal game end to end. That is the Ship step's job ("none of the 8 off questions appears").

### 7. Open questions for Andrew

- Optional: should someone run `npm run crowd-sourced:survey-pull` to refresh the local question sheet? That would let
  `boards.json` drop the 8 too. It writes the sheet file, so it's your call. The game doesn't need it.

### 8. Recommended first steps for Phase 2

1. Read the owner plan's § "Standing rules" and §5, then the plan's § "Phase 2".
2. Change `lib/crowdSourced/rules.ts` `ms` (`tipOff`, `turn`, `swing`, `closing` → `seconds(60)`; `boardReveal` → 20;
   `closingReveal` → 15) and the pinned numbers in `tests/crowd-sourced-originality-contract.test.ts`.
3. Run `npx vitest run tests/*crowd* tests/venue-screen-crowd-sourced*` and follow the failures.
4. Do the night-window check before committing (step 5). If a 3-team night doesn't fit 90 minutes, stop and ask Andrew.

**Model / effort for Phase 2:** Sonnet 5.5 / medium.
