# Crowd Survey — Question Admin Plan

**Status (2026-12-11): Phase 1 done and shipped** ([handoff](crowd-survey-question-admin-plan_PHASE_1_HANDOFF.md)). **Phase 2 done**
([handoff](crowd-survey-question-admin-plan_PHASE_2_HANDOFF.md)). **Phase 3 done** ([handoff](crowd-survey-question-admin-plan_PHASE_3_HANDOFF.md)).
**Phase 4 done** ([handoff](crowd-survey-question-admin-plan_PHASE_4_HANDOFF.md)): the Questions list in `/admin` → Crowd
Survey. **Phase 5 done** ([handoff](crowd-survey-question-admin-plan_PHASE_5_HANDOFF.md)): `crowd-sourced:survey-pull`. Phases 2–5 committed on `feat/crowd-survey-question-admin`, not pushed (ships at Phase 6). Next: CR1 (code review).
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
| D114 | Desktop admin only, beside the existing Crowd Survey panel (as S4, D65) | Planning default; Andrew can change |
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

### Phase 6 — Ship and check live

1. Push `feat/crowd-survey-question-admin`, one PR, `gh pr checks <n> --watch`, merge when green.
2. After the production build: read-only check that `/ask` serves questions and `/admin` → Crowd Survey → Questions
   lists them. Then ask Andrew to make one real edit and confirm it appears on `/ask` within about a minute.
3. Compare usage after a week (Supabase egress, function invocations) with the §3 cost estimate; report any
   material difference.

## 5. Open questions for Andrew

None blocking. D114 and D115 are planning defaults he can change.
