# Crowd Survey — Question Admin Plan

**Status (2026-12-11): Phase 1 done and shipped** ([handoff](crowd-survey-question-admin-plan_PHASE_1_HANDOFF.md)). **Phase 2 done**
([handoff](crowd-survey-question-admin-plan_PHASE_2_HANDOFF.md)). **Phase 3 done** ([handoff](crowd-survey-question-admin-plan_PHASE_3_HANDOFF.md)).
**Phase 4 done** ([handoff](crowd-survey-question-admin-plan_PHASE_4_HANDOFF.md)): the Questions list in `/admin` → Crowd
Survey. **Phase 5 done** ([handoff](crowd-survey-question-admin-plan_PHASE_5_HANDOFF.md)): `crowd-sourced:survey-pull`. Phases 2–5 committed on `feat/crowd-survey-question-admin`, not pushed (ships at Phase 6). **CR1 done** ([handoff](crowd-survey-question-admin-plan_CR1_HANDOFF.md)): 6 findings, no live hole; remedial phases CR1.1–CR1.4 added. **CR1.1 done** (2026-12-11, [handoff](crowd-survey-question-admin-plan_CR1.1_HANDOFF.md)). **CR1.2 done** (2026-12-11, [handoff](crowd-survey-question-admin-plan_CR1.2_HANDOFF.md)). **CR1.3 done** (2026-12-11, [handoff](crowd-survey-question-admin-plan_CR1.3_HANDOFF.md)); **CR1.4 done** (2026-12-11, [handoff](crowd-survey-question-admin-plan_CR1.4_HANDOFF.md)); **Phase 6 (ship) in progress 2026-12-11:** pushed, PR open, CI then merge; live check and the one-week usage compare follow ([handoff](crowd-survey-question-admin-plan_PHASE_6_HANDOFF.md)).
**Fix (2026-12-12, live):** Add, Edit and Delete all failed with "Couldn’t reach the database." Production refuses an
`UPDATE` with no `WHERE` (code 21000, safeupdate), and the three functions bumped `crowd_survey_questions_meta` without
one. Migration `20261212145846_crowd_survey_meta_where.sql` (`where only_row`) applied to production 2026-12-12 and
checked read-only; committed on `feat/admin-grading-gate`, ships with admin-simplification Batch D. Guard:
`tests/migration-update-where-contract.test.ts` (every later migration's UPDATE/DELETE has a WHERE).
**Change (2026-12-19):** the "another show's words" check is gone; a question or topic may use any words (parent D125).
Parent feature: `docs/crowd-sourced-plan.md` (§13 Survey website). Read its **Standing rules** before any phase; this plan
changes two of them (Phase 2, Phase 5).

## 1. Summary for Andrew

1. **Your edits to `starter-questions.csv` go live first, on their own** (Phase 1). They are still **unsaved** in VS Code:
   press Cmd+S on that tab before Phase 1 starts, or they are lost.
2. Then the survey's questions move into the database, and `/admin` → Crowd Survey gets a **Questions** list where you
   add, reword, switch off or delete a question. A Save reaches the survey within about a minute, with no deploy.
3. The CSV stays the game builder's sheet; one command (`npm run crowd-sourced:survey-pull`) copies the admin's questions
   back into it before a build.

## 2. Decisions (Andrew, 2026-12-11)

Numbered after the parent plan's D109.

| # | Decision | Why |
|---|---|---|
| D110 | **The database holds the survey's questions** (`crowd_survey_questions`); `/admin` edits them; no deploy per edit. `survey-questions.json` and its "must match the sheet" contract are retired. The CSV becomes a copy refreshed by `survey-pull`, still the input to `crowd-sourced:build` | Andrew chose this over "each save commits the CSV and runs a production build" (minutes per edit, a build each) |
| D111 | **Rewording keeps the answers.** Same id, same answers, whatever the change. The edit form shows how many answers the question has, as information only | Andrew's choice. Accepted risk: answers to the old wording mix with the new |
| D112 | **Delete removes the question and all its survey answers, permanently.** The confirm states the answer count, and says so if the question is also a round in the game (`crowd_sourced_boards`, active). A round already in the game is not touched; it leaves the game only if a later build drops it. A separate **On/Off** (the sheet's `ask` column) hides a question without deleting | Andrew's choice. On/Off already exists in the data (`ask = no`), so it costs nothing to keep |
| D113 | **Andrew's current CSV edits ship now**, as their own PR and production build, before the admin work | The survey is live and being shared |
| D114 | Desktop admin only. **2026-12-11: the old panel beside it is removed (admin-simplification D6); the page is this editor alone** | Planning default; Andrew can change |
| D115 | Editable fields: question, topic, style (`standard` / `spicy`), tranche, On/Off. Ids are never typed or reused: a new question gets the next `cs-NNN` above the highest ever used | Planning default; ids are permanent (S0 rule "never renumber `id`") |

**Supersedes in the parent plan's Standing rules:** "Survey questions come only from the sheet, through
`survey-questions.json`" (→ D110) and "Survey admin and export (S4): nothing is deleted" (→ D112, delete of a whole
question only). Phase 2 and Phase 5 rewrite those lines.

## 3. Phases

| Phase | What | Model / effort | Why |
|---|---|---|---|
| 1 | Andrew's CSV edits: check, publish, ship (own PR) | Sonnet 5.5 / medium | Sheet checks and a known publish routine; it ships to the live survey, so not low |
| 2 | Table, seed and live reader (migration, applied) | Opus 5.5 / high | Migration with seeded data and a foreign key on live answers; switches the live survey's source |
| 3 | Admin API: list, add, edit, On/Off, delete | Opus 5.5 / medium | Permanent delete of answers; validation shared with the sheet's rules |
| 4 | Admin UI: Questions list in Crowd Survey | Sonnet 5.5 / medium | Well-specified UI over Phase 3's API |
| 5 | Sheet sync (`survey-pull`), docs, standing rules | Sonnet 5.5 / medium | Script plus tests; must not damage the sheet's answer columns |
| CR1 | Code review of Phases 2–5 | Opus 5.5 / high | Live data path and a destructive action |
| CR1.1 | Admin refuses a question the sheet calls a duplicate (F1) | Opus 5.5 / medium | Write-path validation; small, but a miss blocks every build |
| CR1.2 | Question reader: a forget during a read can't 503 or keep old questions (F2) | Opus 5.5 / high | The live survey's only reader; a concurrency fix |
| CR1.3 | Deleted in-game question keeps its round; pull can't drop rows mid-edit (F3, F6) | Opus 5.5 / medium | Touches the board build that publishes the game |
| CR1.4 | Switched-off questions: player skips on, admin still sees answers (F4, F5) | Sonnet 5.5 / medium | Well-specified client and admin-read changes with tests |
| 6 | Ship the batch (2–5 + CR fixes) and check live | Sonnet 5.5 / medium | PR, CI, merge, read-only production check, Andrew's first real edit |

**Branching and batches.** Phase 1: branch `feat/crowd-survey-sheet-edits` from `origin/main`, own PR (D113). Phases
2–6: branch `feat/crowd-survey-question-admin` from `origin/main` **after Phase 1 is merged**; commit per phase locally,
push once at Phase 6 (CLAUDE.md "Batch pushes"). No Vercel preview needed.

**Cost (global rule).** Today a sitting reads the bundled JSON (free). After Phase 2 each server instance checks a
one-row version stamp at most once a minute (≈1,440 tiny reads a day per busy instance, a few KB) and reloads the full
list (~1,000 rows, ~120 KB) only when the stamp changed, i.e. after an edit. Admin reads are paged (≤ 100 rows). Expected
change: about $0 a month. No cron, no poll, no paid API.

## 4. Phase details

### Phase 1 — Andrew's CSV edits: check, publish, ship

Goal: Andrew's edits to `data/crowd-sourced/starter-questions.csv` are kept, checked and live. Out of scope: any admin work.

1. **Precondition:** the file is saved. `git diff --stat -- data/crowd-sourced/starter-questions.csv` must show changes;
   if it shows none, stop and ask Andrew to save the tab (on 2026-12-11 the edits existed only in VS Code's unsaved
   buffer). Never `git checkout`/`restore` this file.
2. `git fetch && git switch -c feat/crowd-survey-sheet-edits origin/main` (the sheet is identical on `origin/main` and
   `feat/tv-category-blitz`, so the unsaved-then-saved edit carries over; `git status` must show only the CSV and this
   plan as changes). Commit this plan doc in the same PR.
3. Run the parent plan's **S0 step 2** checks exactly: `npm run crowd-sourced:build` and
   `npx vitest run tests/crowd-sourced-* tests/crowd-survey-* tests/lib.crowdSourced.*` still pass; list reworded,
   added and deleted ids against `origin/main` for Andrew; flag duplicates and near-duplicates, questions over 120
   characters, words the originality test bans (parent §4), and a spicy-sounding question not marked spicy; report each
   tranche's size, spicy share and topics. **Report, never fix unasked.**
4. **Answered questions (D111):** for each reworded or deleted id, read its answer count from production read-only
   (`crowd_survey_progress.people`; on 2026-12-11: 3 respondents, 98 answers over 78 questions, max 2 per question).
   A reworded question keeps its answers. A **deleted row** with answers leaves those answers orphaned in the database
   (the survey stops asking it; S4's admin still lists them): tell Andrew the ids and counts; Phase 2's seed handles them
   (step 2.3).
5. `npm run crowd-sourced:survey-questions` (rewrites `survey-questions.json`), rewrite
   `docs/crowd-sourced-questions.md` by tranche then topic (same layout as now), then `npm run test`, `npm run lint`,
   `npx tsc --noEmit`.
6. Commit; push; one PR; `gh pr checks <n> --watch`; merge when green (shipping now is D113). After Vercel's production
   build, check `https://hightopchallenge.com/ask` loads (read-only; don't answer). Record D110–D115 in the parent plan's
   decisions table and add a status line there pointing here.
7. Handoff `docs/crowd-survey-question-admin-plan_PHASE_1_HANDOFF.md` (short form is fine): ids changed, counts, PR number.

### Phase 2 — Table, seed and live reader

Goal: the live survey reads its questions from the database. Out of scope: admin routes and UI (3, 4), the sheet script (5).
Read first: `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`, `supabase/migrations/20261205160000_crowd_survey.sql`,
`lib/crowdSourced/server/survey.ts`, `lib/crowdSourced/survey/questions.ts`, CLAUDE.md §Database changes.

1. **Migration** (one new file, `supabase migration new crowd_survey_questions`):
   - `crowd_survey_questions`: `id text pk check (id ~ '^cs-[0-9]{3,}$')`, `question text` (1–120 chars after trim),
     `topic text not null`, `style text check in ('standard','spicy')`, `tranche int > 0`, `ask boolean default true`,
     `position int not null` (sheet order, for stable listing), `updated_at timestamptz`, `updated_by text`.
     RLS on and forced; `service_role` only; no `anon`/`authenticated` grants (grants contract test).
   - `crowd_survey_questions_meta`: one row, `version bigint`, `last_id int` (highest number ever issued; never goes
     down, so a deleted id is never reused, D115). Same grants.
   - **Seed:** generated `insert` of every row `surveyQuestionsFromSheet` would publish **plus** the `ask = no` rows
     (stored with `ask = false`), skipping retired `cs-001`–`cs-100` and the practice question, exactly as the sheet
     reads at `origin/main` after Phase 1. Generate the SQL with a small script (`scripts/crowd-survey-seed-sql.cjs`,
     committed) so it can be re-run and diffed; never hand-type rows. `last_id` = highest `cs-` number in the whole sheet,
     retired rows included.
   - **Orphans:** before adding the foreign key, list `crowd_survey_answers` / `crowd_survey_progress` ids not in the
     seed (rows Andrew deleted in Phase 1). Delete them in the migration (D112: deleting a question deletes its answers),
     and say how many in the handoff. If there are more than 50 such answers, stop and ask Andrew.
   - Foreign keys `crowd_survey_answers.question_id` and `crowd_survey_progress.question_id` → `crowd_survey_questions(id)
     on delete cascade`.
   - Every write through SECURITY DEFINER functions (revoke from `public, anon, authenticated`; grant `service_role`):
     `crowd_survey_question_add(question, topic, style, tranche, by)` → new id from `last_id + 1`;
     `crowd_survey_question_edit(id, question, topic, style, tranche, ask, by)`;
     `crowd_survey_question_delete(id, by)` → `{ answers, people }` deleted (cascade does the rows); each bumps `version`.
     Check the same rules as the sheet (length, style, tranche) in SQL too.
   - `crowd_survey_answer` must refuse an id that isn't an asked question (`ask = true`) with a clear result, not an FK
     error, so `/api/ask/answer` returns 400 `unknown_question` (a question deleted or switched off while someone has it
     on screen).
2. **Reader:** `lib/crowdSourced/server/survey.ts` stays the only reader. Replace the JSON import with: read
   `version` at most once per 60 s per instance; reload the asked questions (`ask = true`, ordered by `position`, id) only
   when it changed. Keep `SurveyQuestion`'s shape so `pick.ts` and the routes don't change. Numbers in
   `lib/crowdSourced/survey/rules.ts`. If the database read fails, return the existing 503 `unavailable`.
3. **Retire the JSON:** delete `data/crowd-sourced/survey-questions.json`, `scripts/crowd-sourced-survey-questions.cjs`
   and its npm script; update `tests/crowd-survey-contract.test.ts`, `tests/crowd-sourced-content-contract.test.ts`
   (the import allow-list) and `tests/crowd-sourced-originality-contract.test.ts` (path lists). Keep
   `surveyQuestionsFromSheet` (the seed and Phase 5 use it).
4. **Tests that must fail first:** a PGlite SQL test in the style of `scripts/test-crowd-survey-sql.cjs` (add gives the
   next id and never reuses a deleted one; edit keeps answers; delete removes answers and progress and returns counts;
   an answer to a deleted or off question is refused cleanly; every function bumps `version`); a reader test (no reload
   without a version change; reload after one).
5. Apply under CLAUDE.md §Database changes: `supabase migration list` and `supabase db push --dry-run` show only this
   file; it works with the live code (live code never reads the new table; the FK only covers ids the live JSON serves,
   all seeded). After: read-only check row count = seed count and grants. Rewrite the parent plan's Standing rule
   "Survey questions come only from the sheet…" to "…only from `crowd_survey_questions`, read only in
   `lib/crowdSourced/server/survey.ts`".

### Phase 3 — Admin API

Goal: admin-only routes to list, add, edit, switch and delete. Out of scope: UI.

1. `lib/crowdSourced/server/surveyQuestions.ts` (all database access through `lib/crowdSourced/server/`):
   `listQuestions({ tranche?, search?, page })` (≤ 100 a page, with each row's `people` from `crowd_survey_progress` and
   whether an active `crowd_sourced_boards` row has the same id), `addQuestion`, `editQuestion`, `deleteQuestion`.
2. One validator shared by the sheet and admin (move from `questions.ts`/`boards.ts` rather than copy): trimmed length
   1–120, style, tranche, topic from the topics the sheet already uses (or a new one, typed), no word the originality test
   bans (parent §4), and a warning (not a block) for a near-duplicate of another question.
3. Routes under `app/api/admin/crowd-survey/questions/` (`requireAdminAuth`, `Cache-Control: private, no-store`, not
   behind the survey switch, like `app/api/admin/crowd-survey/route.ts`). Delete needs the id **and** the answer count the
   admin was shown; a different count refuses ("Answers changed. Check again."), so a stale screen can't delete more
   than it said. (Phase 2 built this check into the SQL: `crowd_survey_question_delete(p_id, p_expected_answers)`
   returns `answers_changed` with the count now; pass the shown count, never null, from the route.)
4. Tests: auth required; validation; paging; delete refuses a stale count; add returns the new id.
5. **As built (2026-12-11):** `lib/crowdSourced/content/questionRules.ts` (shared rules, the banned-word list, the
   near-duplicate warning), `lib/crowdSourced/server/surveyQuestions.ts`, one route file
   `app/api/admin/crowd-survey/questions/route.ts` (GET/POST/PATCH/DELETE), and a read-only migration
   `20261211164943_crowd_survey_questions_list.sql` (`crowd_survey_questions_list`, `crowd_survey_question_texts`), applied.
   API shape for Phase 4: see the Phase 3 handoff §4.

### Phase 4 — Admin UI

Goal: Andrew can manage questions from `/admin` → Crowd Survey. Read `design-system/hightop-challenge-design-system/project/README.md`
and CLAUDE.md "Product copy must be minimal".

1. A **Questions** part in `components/admin/sections/CrowdSurveySection.tsx` (or a sibling file it renders, if that file
   grows past ~500 lines): tranche filter, search, a table (id, question, topic, style, tranche, answers, On/Off),
   paged. Tailwind only; no text under 12 px.
2. Row edit in place: question, topic, style, tranche. Save → "Saved." The answer count shows beside the question (D111;
   no warning text).
3. **Add**: same fields, tranche defaults to the highest open one; new row shows its id.
4. **Delete**: confirm states "Deletes the question and its N answers." plus "Also a round in the game." when true.
   On/Off is a separate toggle.
5. Tests with mocked routes: edit, add, toggle, delete confirm shows the count, the text-size floor contract.
   Browser-check from a scratchpad clone with no `.env.local` (CLAUDE.md "Manual Testing").

### Phase 5 — Sheet sync, docs and rules

Goal: the game builder's sheet follows the admin. Out of scope: changing how rounds are built.

1. `npm run crowd-sourced:survey-pull` (`node --env-file=.env.local`, read-only on the database through
   `lib/supabaseAdmin.ts`): writes the question columns (`question`, `topic`, `style`, `tranche`, `ask`) for every id in
   the table; adds new ids as rows at the bottom; removes rows for survey ids no longer in the table (deleted, D112);
   never touches retired `cs-001`–`cs-100`, the practice question, or any answer column (`total_people`, `sources`,
   `collected_on`, `answer_n`, `people_n`) of a kept row. Prints added / changed / removed ids. `--check` fails if the
   sheet is behind.
2. It also rewrites `docs/crowd-sourced-questions.md` (by tranche, then topic) and says at its top that edits are made
   in `/admin`.
3. Add `survey-pull` as the first step of the parent plan's §6 "From answers to boards" routine; update the S0 step 1
   instructions ("edit only the sheet") to point at the admin. Rewrite the Standing rule "Survey admin and export (S4):
   nothing is deleted" to allow D112's delete only through `crowd_survey_question_delete`.
4. Tests: a fixture sheet plus a fake table: answer columns kept byte-for-byte; added, changed and removed rows right;
   retired rows untouched; running twice changes nothing; `crowd-sourced:build` output unchanged when nothing changed.

### CR1 — Code review of Phases 2–5

Run `/code-review high` over the branch. Findings become remedial phases here (CR1.1, …), per CLAUDE.md; a live hole
(e.g. an admin route reachable without auth, or delete removing the wrong question's answers) goes to Andrew at once.

**Done 2026-12-11** ([handoff](crowd-survey-question-admin-plan_CR1_HANDOFF.md)). `/code-review high` over
`origin/main..feat/crowd-survey-question-admin` (5 commits, `51d736bb`…`f0e2b626`); every finding below was checked
against the code. No live hole: all four methods of the questions route call `requireAdminAuth`; delete is scoped to one
id and refuses a stale answer count; nothing is pushed. **CR1.1–CR1.4 await Andrew's OK.** All four go in the Phase 6
batch on the same branch.

#### CR1 findings

| # | Finding | file:line | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | Admin duplicate check is `lower(question)` only; the sheet's is `questionKey` (punctuation, accents, articles, plurals) | `supabase/migrations/20261211163736_crowd_survey_questions.sql:1108`, `:1145`; `lib/crowdSourced/content/boards.ts:77` | introduced | medium | Admin adds "…at the beach." beside "…at the beach"; saved with only a "similar" warning; `survey-pull` writes both; `crowd-sourced:build` stops: "question is already in the sheet" | Server refuses (409 "Already a question.") when another question has the same `questionKey`, before the RPC | CR1.1 |
| F2 | `forgetSurveyQuestions` doesn't cancel a read in flight; that read then finds `questions` null (→ 503) or stores the pre-edit list; its `.finally` clears a newer load | `lib/crowdSourced/server/survey.ts:31-54` | introduced | medium (rare race) | Admin saves while a visitor's version check is in flight on the same instance: visitor gets 503, or the instance serves the old question for another minute | Generation counter; capture the old list in the closure; drop a result started before a forget; `.finally` clears only its own promise | CR1.2 |
| F3 | Deleting a question that is a round in the game: cascade deletes its answers, `survey-pull` drops the row, and every later `--survey` build refuses ("would leave the game") until `--allow-removed`, which drops the round. Contradicts D112 "a round already in the game is not touched" | `lib/crowdSourced/content/sheetSync.ts:66`; `scripts/crowd-sourced-build-boards.cjs:237` | introduced | medium | Andrew deletes in-game cs-150; next build blocks all board publishing until he passes `--allow-removed` | Build carries over a published survey round whose id is no longer in the sheet at all (deleted in admin), unchanged, reported as "kept (question deleted)"; rounds still in the sheet keep today's `--allow-removed` rule | CR1.3 |
| F4 | A switched-off/deleted question on a player's screen: `unknown_question` makes the client fetch a whole new sitting (losing the other 9), which another instance (cache ≤ 60 s) may serve again | `components/ask/useSurvey.ts:173`; `lib/crowdSourced/server/surveyService.ts:123` | introduced (made reachable) | low | Player answers cs-210 just after Andrew switches it off; refused, new sitting, cs-210 again, until caches expire or `crowdSurveyNextIp` limits | Client: on `unknown_question` drop that question and advance; call `more()` only when none are left. `stale` keeps today's behaviour | CR1.4 |
| F5 | Admin answers page and "rounds ready" only see asked questions, so switching a question Off hides its answers there (D111/D112 say Off keeps them) | `lib/crowdSourced/server/surveyAdmin.ts:85`, `:99` | introduced (made reachable) | low | Andrew switches off a question with 45 answers; its answers page says "No such question."; Count rounds drops it | Look the id up among all questions (`crowd_survey_question_texts` or the list RPC), not the asked-only cache, for the answers page and rounds-ready | CR1.4 |
| F6 | `survey-pull` reads by offset pages; a delete/add during the run shifts rows, one question is skipped, and the pull removes its sheet row | `lib/crowdSourced/server/surveySheet.ts:13` | introduced | nit | Admin deletes a question while Andrew runs pull; an unrelated question is reported "Removed" and its row (with answer columns) is dropped | After reading, require unique ids and count = the last page's `total`; otherwise throw "Questions changed while reading. Run again." and write nothing | CR1.3 |

#### Phase details — CR1.1: duplicates by the sheet's key (F1)

Goal: the admin can't save a question `readSheet` would call "already in the sheet". Out of scope: SQL changes (the
database's `lower()` check stays as a backstop; one admin, so the two-adds-at-once race is accepted, no unique index).
1. Read `lib/crowdSourced/server/surveyQuestions.ts` (`addQuestion`, `editQuestion`, `similarTo`) and
   `lib/crowdSourced/content/questionRules.ts` (`questionKey`).
2. **Test first** in `tests/api.admin.crowd-survey-questions.test.ts` (mocked rpc, as that file does): `crowd_survey_question_texts`
   returns `{ id: "cs-300", question: "Name something people do at the beach" }`; POST
   `"Name something people do at the beach."` → 409 `"Already a question."` and `crowd_survey_question_add` never called;
   PATCH of cs-300 with its own text plus "." → 200 (itself excluded). Must fail before the fix.
3. Fix: in `addQuestion` / `editQuestion`, read `readSurveyQuestionTexts()` once, refuse when any other id has the same
   `questionKey`, then reuse that list for `similarTo` (no extra read).
4. `npm run test`, `npm run lint`, `npx tsc --noEmit`; commit locally.

**Done 2026-12-11** ([handoff](crowd-survey-question-admin-plan_CR1.1_HANDOFF.md)): `sameAsAnother` in
`surveyQuestions.ts`; test in the real-SQL (PGlite) harness, so it uses seeded cs-214/cs-215 instead of a mocked cs-300.

#### Phase details — CR1.2: reader race (F2)

Goal: `lib/crowdSourced/server/survey.ts`'s question cache stays right when an admin write forgets it mid-read.
1. **Test first** in the reader test (`tests/lib.crowdSourced.survey-questions.test.ts`): make the rpc a deferred promise;
   start `readSurveyQuestions`, call `forgetSurveyQuestions()`, resolve with `{ version: V }` (no list): the read must not
   throw `StoreUnavailable`, and the next `readSurveyQuestions` must issue a fresh `crowd_survey_questions_read` with
   `p_version: null`. Second case: resolve the in-flight read with the old list after a forget: the next call must re-read,
   not use it. Third: a load started after the forget is not cleared by the old load's `.finally`.
2. Fix: a module `generation` number bumped by `forgetSurveyQuestions`. `loadQuestions` captures `generation` and the
   current `questions` (for the unchanged-version reuse) in its closure; on completion, if the generation changed, return
   the result to its own callers but don't store it; `.finally` sets `loadingQuestions = null` only if it is still that
   promise. A version-only reply with no captured list re-reads once with `p_version: null` instead of throwing.
3. Keep: one read per minute per instance, the 503 on a real database failure.
4. `npm run test`, `npm run lint`, `npx tsc --noEmit`; commit locally.

**Done 2026-12-11** ([handoff](crowd-survey-question-admin-plan_CR1.2_HANDOFF.md)): `generation` + `readQuestions(known)` in
`survey.ts`; test in a new `tests/lib.crowdSourced.survey-reader.test.ts` (the named file has no store mock).

#### Phase details — CR1.3: deleted in-game round; safe pull (F3, F6)

Goal: D112 holds: deleting a question that is a round in the game leaves the round as it is; a pull never drops a row
because of a concurrent edit. Read `scripts/crowd-sourced-build-boards.cjs` (lines ~225–245, `fromSurvey`,
`boardChanges`) and `lib/crowdSourced/server/surveySheet.ts`.
1. **Tests first:** (a) a build test with a published survey board `cs-150`, a sheet without any `cs-150` row and a
   survey export without it: `--survey … --write` writes boards.json still holding `cs-150` unchanged and prints
   "kept (question deleted): cs-150"; a survey round whose row *is* still in the sheet but no longer builds still needs
   `--allow-removed` (today's test stays green). (b) `readAllSurveyQuestions` with a mocked `listSurveyQuestions` whose
   second page shifts (total drops by one, one id missing): it throws and returns nothing.
2. Fix (a): in the build, before the `removed` check, carry over each published survey board whose id is absent from the
   sheet's rows entirely; put them in the written boards and leave them out of `removed`. Prefer a pure helper in
   `lib/crowdSourced/content/` with its own test over logic in the `.cjs`.
3. Fix (b): in `readAllSurveyQuestions`, collect ids; after the loop require `new Set(ids).size === all.length ===` the
   last page's `total`, else throw `"Questions changed while reading. Run again."` (the pull writes nothing).
4. Update the parent plan's §6 "From answers to boards" with one line: a question deleted in the admin keeps its round
   until Andrew removes the board himself.
5. `npm run test`, `npm run lint`, `npx tsc --noEmit`; commit locally.

**Done 2026-12-11** ([handoff](crowd-survey-question-admin-plan_CR1.3_HANDOFF.md)): `keepDeletedRounds` in
`content/survey.ts`; the pull's pages overlap by one row (the count check alone misses a delete of a row already read).

#### Phase details — CR1.4: switched-off questions (F4, F5)

**Done 2026-12-11** ([handoff](crowd-survey-question-admin-plan_CR1.4_HANDOFF.md)).

Goal: a player whose question was switched off or deleted just moves on; the admin still sees an Off question's answers.
1. **Tests first:** (a) `tests/components.ask.test.ts` (mocked routes): an answer reply 400
   `unknown_question` with 3 questions left advances to the next one with no `/api/ask/next` call; with none left, it calls
   `/api/ask/next`. `stale` still calls `/api/ask/next`. (b) `tests/api.admin.crowd-survey.test.ts`: the answers page for an
   id that exists but is Off returns 200 with its answers; an unknown id still 404s; rounds-ready counts an Off question
   with enough answers.
2. Fix (a) in `components/ask/useSurvey.ts:173`: split `unknown_question` from `stale`; drop the question from
   `questions` (keep the draft cleared) and advance as a skip would, without a burst or count change.
3. Fix (b) in `lib/crowdSourced/server/surveyAdmin.ts`: the answers page checks the id with `readSurveyQuestionTexts()`
   (all questions, id and text); rounds-ready takes its questions from `readAllSurveyQuestions()`
   (`lib/crowdSourced/server/surveySheet.ts`: every question, asked or Off, with style; ~10 small reads, admin-only, on a
   button press). No migration. Keep the counts read as is.
4. No text under 12 px; no new copy. `npm run test`, `npm run lint`, `npx tsc --noEmit`; commit locally.

### Phase 6 — Ship and check live

0. Precondition: CR1.1–CR1.4 done (after Andrew's OK) and committed on the branch.
1. Push `feat/crowd-survey-question-admin`, one PR, `gh pr checks <n> --watch`, merge when green.
2. After the production build: read-only check that `/ask` serves questions and `/admin` → Crowd Survey → Questions
   lists them. Then ask Andrew to make one real edit and confirm it appears on `/ask` within about a minute.
3. Compare usage after a week (Supabase egress, function invocations) with the §3 cost estimate; report any
   material difference.

## 5. Open questions for Andrew

None blocking. D114 and D115 are planning defaults he can change.
