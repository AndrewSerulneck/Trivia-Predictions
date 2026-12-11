# Phase 3 handoff — survey questions admin API (2026-12-11)

## For Andrew

The server side of the question editor is built: it can list, add, reword, switch off/on and delete survey questions.
There is no screen for it yet (that's Phase 4), and nothing is live: the code ships with the batch at Phase 6. One small
database addition (two read-only functions the editor uses to list questions) is already in production; it changes no
data and the live site doesn't use it yet. Nothing needs you now.

## For the next agent (Phase 4: Admin UI)

### 1. Goal and scope
Phase 4 (plan §4): a **Questions** part in `/admin` → Crowd Survey over this phase's API. Out of scope: `survey-pull`
(Phase 5), pushing (Phase 6). The API should need no change; if it does, change it with its tests.

### 2. Starting state
- Branch `feat/crowd-survey-question-admin`. Two local commits, **not pushed**: Phase 2 (`51d736bb`) and Phase 3 (the commit
  after it, "Crowd Survey: question admin API (question admin plan Phase 3)"). No PR, no deploy (CLAUDE.md "Batch pushes").
- **Database:** `supabase/migrations/20261211164943_crowd_survey_questions_list.sql` applied to production 2026-12-11.
  It only creates two `stable` SECURITY DEFINER read functions; no table, row or grant changed. Checked afterwards,
  read-only: `crowd_survey_questions_list` returns `total: 972`, 50 rows a page, 25 topics, tranches 1–11;
  `crowd_survey_question_texts` returns 972; the anon key is refused (42501) on both.
  Undo: `drop function public.crowd_survey_questions_list(integer, text, integer, integer), public.crowd_survey_question_texts();`
- Push used the Phase 2 workaround (copy `20261205130000_crowd_sourced_tv.sql` from `feat/crowd-sourced-tv`, push, delete
  the copy). The copy is deleted; `git status` is clean apart from Andrew's untracked `.claude/settings 2.json` (not ours).

### 3. Decisions made in this phase
- **Any topic is allowed**, the sheet's or a new typed one (1–40 chars). The list returns every topic in use (`topics`)
  for a picker/datalist.
- **Near-duplicate warning = saved anyway, then reported.** Add and edit save, then return `similar` (up to 3 other
  questions sharing ≥ 80% of their words, both ≥ 4 words; `QUESTION_RULES` in `questionRules.ts`). The UI should show
  them after "Saved." so Andrew can switch one off. On the current sheet this flags 4 pairs (e.g. cs-172/cs-173
  "instant no"/"instant yes"), which is fine for a warning.
- **Edit takes the whole row** (`id, question, topic, style, tranche, ask`): On/Off is a PATCH with the row as listed and
  `ask` flipped. No partial patch.
- **Delete takes `{ id, answers }` in a JSON body**; `answers` must be the row's `answers` as listed (typed answers, skips
  left out — exactly what SQL counts). A missing/odd count → 400 before any database call.
- Whitespace inside a question/topic is collapsed to single spaces before saving.
- Exact duplicate is decided by SQL (`lower(question)` equal) → 409 "Already a question.". Note SQL checks duplicate
  **before** not-found, so an edit to an unknown id with an existing question's text says "Already a question.".
- The banned-word list moved from the originality test to `lib/crowdSourced/content/questionRules.ts`
  (`ORIGINALITY_BANNED`); the test imports it and skips that one file when scanning. `readSheet` now applies the same
  rules (120-char question, 40-char topic, banned words); the current sheet passes all of them.

### 4. Files and the API
- `lib/crowdSourced/content/questionRules.ts` — pure: `QUESTION_RULES`, `ORIGINALITY_BANNED`, `questionTextProblem`,
  `topicProblem`, `styleProblem`, `questionProblems`, `questionKey`, `similarQuestions`, `isStyle`, `isTranche`. Safe to
  import in the browser (Phase 4 can pre-check fields with `questionProblems`).
- `lib/crowdSourced/content/boards.ts` — `readSheet` uses those rules.
- `lib/crowdSourced/server/survey.ts` — new wrappers: `listSurveyQuestions`, `readSurveyQuestionTexts`,
  `addSurveyQuestion`, `editSurveyQuestion`, `deleteSurveyQuestion(id, expectedAnswers: number)`. `forgetSurveyQuestions`
  is now also called after every admin write (this instance shows it at once; others within 60 s).
- `lib/crowdSourced/server/surveyQuestions.ts` — `parseQuestionFilter`, `parseQuestionFields`, `listQuestions`,
  `addQuestion`, `editQuestion`, `deleteQuestion`, `QUESTIONS_PAGE_SIZE` (50), `QUESTION_ID`. Logs
  `[CrowdSurvey] question-added|edited|deleted` with the admin's username (the database doesn't record who deleted).
  `inGame` comes from `countRoundsInGame(ids, 0)` in `server/admin.ts` (active `crowd_sourced_boards` rows).
- `lib/crowdSourced/survey/adminTypes.ts` — `SurveyAdminQuestion`, `SurveyQuestionList`, `SurveyQuestionFields`,
  `SurveyQuestionSaved`, `SurveyQuestionDeleted`.
- `app/api/admin/crowd-survey/questions/route.ts` — every response `Cache-Control: private, no-store`; 401 for non-admins
  before any database call:

  | Call | Body / query | Success | Refusals |
  |---|---|---|---|
  | `GET` | `?tranche=&search=&page=` (search matches question/topic text or an exact id; bad page → 1, bad tranche → none) | `{ ok, questions: SurveyAdminQuestion[], total, page, pageSize: 50, topics, tranches }` | 500 "Couldn’t reach the database." |
  | `POST` | `{ question, topic, style, tranche }` (tranche a number) | `{ ok, id, similar: [{id, question}] }` | 400 `{ error: "Check the question.", problems: [...] }`; 409 "Already a question." |
  | `PATCH` | `{ id, question, topic, style, tranche, ask }` | `{ ok, id, similar }` | 404 "Question not found."; 400 (problems); 409 |
  | `DELETE` | `{ id, answers }` | `{ ok, id, answers, people }` | 409 `{ error: "Answers changed. Check again.", answers: <now> }`; 404; 400 if `answers` isn't a whole number ≥ 0 |

  `problems` strings are the rule texts, e.g. `question is over 120 characters`, `question uses another show's words`,
  `style "mild" must be standard or spicy`, `tranche must be a whole number above 0`. Show them as they are or map to
  shorter UI copy.
- `supabase/migrations/20261211164943_crowd_survey_questions_list.sql` — the two read functions.
- Tests: `tests/api.admin.crowd-survey-questions.test.ts` (new; PGlite with the real seed: auth, paging, filters, answers
  vs skips, inGame, add/new id/forget, validation, near-duplicate, edit keeps answers, on/off, delete stale count, delete
  cascade, id never reused, delete needs a count), `scripts/test-crowd-survey-sql.cjs` (list/texts checks),
  `tests/crowd-survey-contract.test.ts` (every method goes through `admin(request)`; only this route imports
  `surveyQuestions`; delete always passes a count; the list migration writes nothing),
  `tests/crowd-sourced-originality-contract.test.ts` (imports the list; scans the new migration).
- Docs: plan status line + Phase 3 "As built" note; parent plan §4 points at the new home of the banned words.

### 5. Facts and traps
- `tests/crowd-survey-contract.test.ts` still requires `crowd_survey_*` names only in `lib/crowdSourced/server/survey.ts`.
- The contract test matches each handler's first lines exactly (`const { … } = await admin(request);` then
  `if (denied) return denied;`). Keep that shape if you touch the route.
- In route tests a question with answers needs real, asked seed ids (foreign key); `cs-201` is a switched-off seed row.
- `crowd_survey_answer` rejects a share code outside `[2-9A-HJKMNP-Z]{6}`; use `newShareCode()` in tests.
- `.env.local` was never read; the production check ran as a throwaway `node --env-file=.env.local` script, deleted.

### 6. Build, run and test
- `npm run test` (683 files passed, 1 skipped; 9,639 tests), `npm run lint` clean, `npx tsc --noEmit` clean,
  `npm run test:crowd-survey-sql` "all checks passed".
- Not verified: the route on a real deployment (Phase 6).

### 7. Open questions for Andrew
None.

### 8. Recommended first steps (Phase 4: **Sonnet 5.5 / medium**)
1. Read `design-system/hightop-challenge-design-system/project/README.md`, CLAUDE.md "Product copy must be minimal", and
   `components/admin/sections/CrowdSurveySection.tsx` (how it fetches `/api/admin/crowd-survey`).
2. Build the Questions part against the table in §4; the delete confirm uses the row's `answers` and `inGame`
   ("Deletes the question and its N answers." / "Also a round in the game."), and on 409 shows the new count.
3. Mocked-route tests + text-size floor; browser-check from a scratchpad clone with no `.env.local`. Commit locally.
