# Phase 5 handoff — sheet sync, docs and rules (2026-12-11)

## For Andrew

`npm run crowd-sourced:survey-pull` now copies the admin's questions into the game builder's sheet and rewrites the
readable list (`docs/crowd-sourced-questions.md`). It only reads the database. Run it before building rounds (it is step 0
of the parent plan's "From answers to boards"). Today the sheet was already in step; only the readable list changed
(topic order within tranches differs, so the diff is big but harmless). Not live (nothing here is app code); ships at
Phase 6. Nothing needs you.

## For the next agent (CR1: code review of Phases 2–5)

### 1. Goal and scope
Plan §4 CR1: `/code-review high` over `origin/main..feat/crowd-survey-question-admin`; verified findings become CR1.x
remedial phases in this plan (CLAUDE.md "Code review findings"). Out of scope: fixing them (waits for Andrew's OK), pushing.

### 2. Starting state
Branch `feat/crowd-survey-question-admin`; Phase 5 is committed locally (one commit). Nothing pushed, no PR, no deploy.
Database untouched in Phase 5 (read-only script). `.claude/settings 2.json` is untracked and Andrew's; leave it.

### 3. Decisions
- Pull never writes the database; `--check` writes nothing and exits 1 if the sheet or list is behind.
- A kept row gets only the five question columns changed; unchanged files are returned byte-identical. If anything
  changes the CSV is re-serialised with `formatCsv` (quotes only where needed), so cell values are exact but quoting
  of untouched rows may be normalised.
- `ask` is written as blank or `no`; a typed `No` counts as already off.
- Markdown topic order = first appearance in table order (previously hand-ordered).

### 4. Files
- `lib/crowdSourced/content/sheetSync.ts` (new, pure): `syncSheet(text, questions)` → `{ text, added, changed, removed }`;
  `questionsMarkdown(questions)`. Lives in `content/` because `lib/crowdSourced/survey/` may not name the game
  (`tests/crowd-survey-contract.test.ts` D96) and the link path is built from parts (`tests/crowd-sourced-content-contract.test.ts`).
- `lib/crowdSourced/server/surveySheet.ts` (new): `readAllSurveyQuestions()` pages `listSurveyQuestions` (100 a page, ~10 reads).
- `scripts/crowd-survey-pull.cjs` + npm script `crowd-sourced:survey-pull`.
- `tests/lib.crowdSourced.survey-sheet-sync.test.ts` (9 tests); one new test in `tests/crowd-survey-contract.test.ts`.
- `docs/crowd-sourced-plan.md`: "Changing the questions" rewritten; step 0 added to "From answers to boards"; the S4
  standing rule now allows D112's delete only via `crowd_survey_question_delete`; survey-questions rule mentions pull.
  (§12 S0 lines ~1316 and ~1326 are historical and already marked retired.)
- `docs/crowd-sourced-questions.md`: regenerated.

### 5. Facts and traps
- Retired `cs-001`–`cs-100` rows still trip `readSheet` "this id is retired" in problems (existing behaviour); pull leaves them.
- Cost: one run ≈ 10 small reads of ~100 rows; run by hand; $0.

### 6. Verified
`npm run test` (685 files pass), `npm run lint`, `npx tsc --noEmit`; real run: `--check` on production = sheet up to date
(972 questions), list rewritten, second run "Up to date". Unverified: a real add/edit/delete flowing into the CSV (needs an
admin edit; Phase 6 check).

### 7. Open questions
None.

### 8. First steps (CR1: **Opus 5.5 / high**)
`git diff origin/main --stat`, then `/code-review high`. Watch: the delete path (`crowd_survey_question_delete` with the
expected count), the reader's version cache, the seed migration and FKs, admin auth on every method of the questions route.
