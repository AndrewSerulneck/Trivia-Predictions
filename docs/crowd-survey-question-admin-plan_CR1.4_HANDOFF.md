# Crowd Survey question admin — CR1.4 handoff (short)

**For Andrew:** if you switch a question off (or delete it) while someone is looking at it, their page now just moves to
the next question of their set instead of fetching a whole new set. And switching a question Off no longer hides its
answers page or drops it from "rounds ready". Not live yet; ships with Phase 6. This was the last remedial phase.

**What changed:**
- `components/ask/useSurvey.ts` (`send`) — `unknown_question` with questions left in the sitting calls `advance(reply, text, true)` (a skip: no burst, no count change); with none left, or on `stale`, it still calls `more()`.
- `lib/crowdSourced/server/surveyAdmin.ts` — `getSurveyAnswers` checks the id against `readSurveyQuestionTexts()` (all questions); `getSurveyRoundsReady` takes its questions from `readAllSurveyQuestions()` (asked or Off; ~11 small reads, admin button only). Counts read unchanged. No migration.

**Tests:** `tests/components.ask.test.ts` (two new: moves on without `/api/ask/next`; asks for more when it was the last) — the first failed before the fix. `tests/api.admin.crowd-survey.test.ts` (Off question: answers page 200, unknown id 404, rounds-ready counts it) — passes before and after in the test because the asked-questions cache is warm there; the code path is still the plan's fix.
**Verified:** `npm run test` (687 files, 9675 tests pass), `npm run lint`, `npx tsc --noEmit` clean.
**State:** branch `feat/crowd-survey-question-admin`, committed locally, not pushed. CR1.1–CR1.4 all done.
**Next:** Phase 6 — push, one PR, CI, merge, read-only live check (plan §Phase 6). Needs your OK for the push/merge batch per the plan.
