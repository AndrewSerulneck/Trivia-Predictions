# Phase 2 handoff — survey questions in the database (2026-12-11)

## For Andrew

The survey's 972 questions (943 asked, 29 switched off) are now in a database table in production, ready for the
`/admin` editor. **Nothing changed for people taking the survey yet.** The live site still reads its built-in list
until this batch ships at Phase 6. No answers were lost: production still has its 102 answers. Nothing needs you now.

**Until Phase 6 ships, don't publish question edits from the sheet** (the old `crowd-sourced:survey-questions` routine
on `main`). A question added that way would be shown but its answers would not be saved. If an edit is urgent, ask an
agent to make it in the database with `crowd_survey_question_edit` (see the "Facts and traps" section below).

## For the next agent (Phase 3: Admin API)

### 1. Goal and scope
Phase 3 (plan §4): `lib/crowdSourced/server/surveyQuestions.ts` with `listQuestions` / `addQuestion` / `editQuestion` /
`deleteQuestion`, a single validator shared by the sheet and the admin, and routes under
`app/api/admin/crowd-survey/questions/`. Out of scope: the UI (Phase 4), `survey-pull` (Phase 5), and pushing (Phase 6).

### 2. Starting state
- Branch `feat/crowd-survey-question-admin`, made from `origin/main` at `f915e0b1` (PR #86 merged). Phase 2 is **one local
  commit, not pushed** (per CLAUDE.md "Batch pushes": push once at Phase 6). No PR yet. No Vercel deploy.
- **Database: migration `20261211163736_crowd_survey_questions.sql` is applied to production** (2026-12-11, `supabase db
  push`). Read-only check afterwards: `crowd_survey_questions` 972 rows (943 `ask = true`), meta `{ version: 1, last_id:
  1072 }`, `crowd_survey_answers` 102 and `crowd_survey_progress` 78 (unchanged from before), `crowd_survey_questions_read`
  returns 943 questions and `{ version: 1 }` when given version 1. The anon key is refused (42501) on both tables and on
  `_read`, `_add` and `_delete`.
- Orphans: before the push, production had **0** answers or progress rows for ids outside the seed, so the migration's
  orphan delete removed nothing. Its guard raises an error if more than 50 would go.
- Undo: in the migration's header comment. Answers removed by a later `crowd_survey_question_delete` can't be restored.

### 3. Decisions (beyond the plan's D110–D115)
- **Delete takes the expected count in SQL:** `crowd_survey_question_delete(p_id text, p_expected_answers integer)`
  (the plan said `(id, by)`). A different count returns `{ ok: false, code: "answers_changed", answers }`, atomically
  under the question's row lock. Null skips the check (tests only). Your route should always pass the count the admin
  was shown, and log the actor itself (`console.info`), because the database doesn't record who deleted.
- **Exact duplicates are refused in SQL** (`lower(question)` equal → `duplicate`), matching the sheet's own rule that
  a question can't appear twice. The plan's near-duplicate warning stays in TypeScript (Phase 3).
- Writes go **only** through functions. `service_role` has `select` only on both tables (no insert/update/delete).
- Seeded rows have `updated_by = 'sheet'`; `position` = sheet order (1–972); a new question goes last.

### 4. Files
- `supabase/migrations/20261211163736_crowd_survey_questions.sql` contains the tables, the generated seed (between
  `-- seed:begin` and `-- seed:end`), the orphan guard, two foreign keys (`on delete cascade`) and these functions:
  - `crowd_survey_questions_read(p_version bigint)` → `{ version }`, or `{ version, questions: [{id, question, style, tranche}] }`
    (asked only, by `position, id`) when the version isn't the caller's.
  - `crowd_survey_question_add(question, topic, style, tranche, by)` → `{ ok, id }` | `invalid` | `duplicate`. The id is
    `cs-` + (`last_id` + 1). It is never reused.
  - `crowd_survey_question_edit(id, question, topic, style, tranche, ask, by)` → `{ ok }` | `invalid` | `duplicate` | `not_found`.
  - `crowd_survey_question_delete(id, expected_answers)` → `{ ok, answers, people }` | `answers_changed` | `not_found`.
  - `crowd_survey_question_invalid(...)` is the shared rule check: trimmed text 1–120, topic 1–40, standard/spicy, tranche ≥ 1.
  - `crowd_survey_answer` is re-created with the same signature, plus one check: the question must exist and be asked,
    else `{ status: "unknown_question" }`, taken with `for key share` so a delete and an answer can't race.
  - Every write function bumps `meta.version`. All functions: revoked from `public, anon, authenticated`; execute for `service_role`.
- `lib/crowdSourced/server/survey.ts` now has `readSurveyQuestions(now?)`, `findSurveyQuestion(id, now?)` and
  `forgetSurveyQuestions()` (tests only). They replace `SURVEY_QUESTIONS` / `surveyQuestion`. The version is checked at most
  once per `SURVEY_RULES.questionsCacheMs` (60 s) per instance, and the list is re-read only when it changed. If the read
  fails, it throws `StoreUnavailable`, which the routes turn into a 503. `SavedAnswer` gains `unknown_question`.
- `lib/crowdSourced/server/surveyService.ts`: `serve` reads questions and counts in parallel; `unknown_question` →
  400 `unknown_question`. `lib/crowdSourced/server/surveyAdmin.ts`: reads questions via the reader.
- `lib/crowdSourced/survey/questions.ts`: `surveyQuestionsFromSheet` also returns `all` (asked and off, with `topic`,
  `ask`); `serializeSurveyQuestions` was removed. `lib/crowdSourced/survey/seed.ts` (`surveySeedSql`, `withSeed`) and
  `scripts/crowd-survey-seed-sql.cjs` (`node --import tsx scripts/crowd-survey-seed-sql.cjs [--write|--check <file>]`).
- Removed: `data/crowd-sourced/survey-questions.json`, `scripts/crowd-sourced-survey-questions.cjs`, and the npm script
  `crowd-sourced:survey-questions`.
- Tests: `scripts/test-crowd-survey-sql.cjs` (new `questionChecks`; the harness now loads the new migration; it uses `cs-208`
  where it used `cs-201`, which is off in the seed), `tests/api.ask.test.ts` (new "questions from the database" block),
  `tests/api.admin.crowd-survey.test.ts`, `tests/crowd-survey-contract.test.ts`, `tests/crowd-sourced-content-contract.test.ts`,
  `tests/crowd-sourced-originality-contract.test.ts` (now scans `.sql`, including the seed), and
  `tests/lib.crowdSourced.survey-questions.test.ts`.
- Docs: the parent plan's Standing rule now reads "Survey questions come only from `crowd_survey_questions`, read only
  in `lib/crowdSourced/server/survey.ts`". The parent's status line, D110 row and the old publish-step lines are marked
  retired. The S0 step 1 rewrite and the "nothing is deleted" rule are still Phase 5's.

### 5. Facts and traps
- **Postgres `lpad` truncates:** `lpad('1073', 3, '0')` is `'107'`. The SQL test caught this; ids are built as
  `'cs-' || n::text`.
- **`tests/crowd-survey-contract.test.ts` says `crowd_survey_*` names appear only in `lib/crowdSourced/server/survey.ts`.**
  Phase 3's `surveyQuestions.ts` should call through functions exported from `survey.ts`, or update that test on purpose.
- The SQL harness and the route tests run on the **real seed** (972 rows) in PGlite. A test that inserts answers needs
  real, asked ids because of the foreign key (see the 30-a-minute test in `api.ask.test.ts`).
- `supabase db push` refuses because of the remote-only `20261205130000_crowd_sourced_tv.sql` (from the unmerged
  `feat/crowd-sourced-tv`). Workaround used: `git show feat/crowd-sourced-tv:supabase/migrations/20261205130000_crowd_sourced_tv.sql
  > supabase/migrations/20261205130000_crowd_sourced_tv.sql`, dry-run, push, then delete that copy. Never `migration repair`.
- **Live window until Phase 6:** production runs the old code (built-in JSON list) against the new SQL. That is safe:
  every id the JSON serves is seeded and asked. But an id the table lacks or has switched off now gets
  `unknown_question`, which the old code treats as a silent success, so the answer isn't saved. So no sheet publishes
  from `main` until Phase 6. For an urgent edit, call `crowd_survey_question_edit` from a one-off script
  (`node --env-file=.env.local`). The live site won't show it until Phase 6, but the data stays right.
- Production reads in this phase used throwaway scripts run with `node --env-file=.env.local` (deleted after). `.env.local`
  was never read.

### 6. Build, run and test
- `npm run test` (682 files, 9,624 tests passed, 13 skipped), `npm run lint` (clean), `npx tsc --noEmit` (clean), and
  `npm run test:crowd-survey-sql` ("all checks passed").
- Re-check the seed against the sheet: `node --import tsx scripts/crowd-survey-seed-sql.cjs --check supabase/migrations/20261211163736_crowd_survey_questions.sql`.
  This holds only until Phase 5's `survey-pull` changes the sheet. It is not a contract test, on purpose.
- Not verified: the new reader on the live site, which isn't deployed until Phase 6.

### 7. Open questions for Andrew
None.

### 8. Recommended first steps (Phase 3: **Opus 5.5 / medium**)
1. Read the parent plan's Standing rules and §4 (banned words: `tests/crowd-sourced-originality-contract.test.ts` `BANNED`).
2. Add thin wrappers in `survey.ts` (`addSurveyQuestion`, `editSurveyQuestion`, `deleteSurveyQuestion`,
   `listSurveyQuestions`). The list needs a paged read with `people` and the in-game flag. The table is select-able by
   `service_role`, but a new SQL function would keep "functions only" consistent; if you add one, it's a new migration.
3. After each admin write, call `forgetSurveyQuestions()` so the same instance shows the change at once. Other instances
   pick it up within 60 s.
4. Build the shared validator from `readSheet`'s rules plus the banned-word list, then the routes and tests. Commit
   locally; don't push.
