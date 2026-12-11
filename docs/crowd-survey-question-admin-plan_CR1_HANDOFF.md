# CR1 handoff — code review of Phases 2–5 (2026-12-11)

## For Andrew

The review of the question admin found **six problems, none urgent**. Nothing is live yet, the admin route checks your
login on every action, and delete only ever removes the question you picked. The fixes are planned as four small
phases (CR1.1–CR1.4) and **wait for your OK**. After that, Phase 6 ships everything together.

What they fix, in plain words:
1. **CR1.1:** the admin could save a question that differs from an existing one only by a full stop or a plural. The
   game builder's sheet treats those as the same question and would refuse to build rounds.
2. **CR1.2:** a save in the admin at the exact moment a visitor loads questions could show that visitor an error, or
   keep the old wording on that server for another minute. It's rare, but this is the live survey's only question reader.
3. **CR1.3:** deleting a question that is already a round in the game would block every later round build until a
   special flag drops that round. Your decision D112 says the round is left alone, and the fix makes that true. It also
   stops `survey-pull` dropping a sheet row if someone edits during the pull.
4. **CR1.4:** a player answering a question you just switched Off loses the rest of their 10. With the fix they move on to
   the next one. And an Off question's answers stay visible in the admin.

## For the next agent (CR1.1, after Andrew's OK)

### 1. Goal and scope
Do CR1.1–CR1.4 as written in `docs/crowd-survey-question-admin-plan.md` §4 "CR1" (findings table F1–F6 and the four
"Phase details" sections, each with the test that must fail first). Then Phase 6 (ship). Out of scope: anything not in
those findings, SQL changes (none of the fixes needs a migration), and pushing before the batch ends.

### 2. Starting state
Branch `feat/crowd-survey-question-admin`. Phases 2–5 are 5 commits (`51d736bb`…`f0e2b626`) plus this CR1 docs commit.
All are local: nothing pushed, no PR, no deploy. Database: Phase 2 and Phase 3 migrations (`20261211163736`,
`20261211164943`) are already applied to production. CR1 made no data change and ran no scripts. `.claude/settings 2.json`
is untracked and belongs to Andrew, so leave it alone.

### 3. Decisions
- No finding is a live hole, so none was reported early.
- F1 is fixed in the server, not SQL: there is one admin, so the race of two adds at once is accepted and needs no unique
  index or migration.
- F3 is fixed in the build (it carries over a published survey round whose id is gone from the sheet), not by blocking
  delete, because D112 (Andrew's choice) allows deleting in-game questions.
- F4 and F5 are marked "introduced (made reachable)": the behaviour existed before, but switching a question Off is now one
  click instead of a deploy.

### 4. Files
CR1 changed only `docs/crowd-survey-question-admin-plan.md` (status line, phase rows CR1.1–CR1.4, findings table, phase
details, a Phase 6 precondition) and this note. Code each phase touches: CR1.1 `lib/crowdSourced/server/surveyQuestions.ts`;
CR1.2 `lib/crowdSourced/server/survey.ts`; CR1.3 `scripts/crowd-sourced-build-boards.cjs` (plus a pure helper under
`lib/crowdSourced/content/`), `lib/crowdSourced/server/surveySheet.ts`; CR1.4 `components/ask/useSurvey.ts`,
`lib/crowdSourced/server/surveyAdmin.ts`.

### 5. Facts and traps
- The sheet's duplicate rule is `questionKey` = `normalizeAnswer` (`lib/crowdSourced/content/questionRules.ts:71`), much
  looser than SQL's `lower()`.
- `readSurveyQuestions` / `findSurveyQuestion` return only asked (`ask = true`) questions. Anything admin-facing that must
  see Off questions has to use `readSurveyQuestionTexts` or `readAllSurveyQuestions`.
- A deleted question's answers are gone (cascade), so the survey export can never rebuild its round. Only boards.json
  still holds it.
- `crowd_survey_questions_list` already returns `style`, `topic` and `ask`, so CR1.4 needs no migration.

### 6. Verified
Each finding was checked by reading the code at the lines in the findings table. Auth: `requireAdminAuth` runs first in
GET, POST, PATCH and DELETE (`app/api/admin/crowd-survey/questions/route.ts:41-78`). Nothing was run against the
database. Tests, lint and typecheck were not re-run, because CR1 changed only docs (Phase 5 left them green: 685 test files).

### 7. Open questions
Andrew's OK for CR1.1–CR1.4.

### 8. First steps
After the OK: CR1.1 (**Opus 5.5 / medium**): write the failing 409 test in
`tests/api.admin.crowd-survey-questions.test.ts`, then the fix. Then CR1.2 (Opus 5.5 / high), CR1.3 (Opus 5.5 / medium),
CR1.4 (Sonnet 5.5 / medium), committing each locally, then Phase 6 (Sonnet 5.5 / medium).
