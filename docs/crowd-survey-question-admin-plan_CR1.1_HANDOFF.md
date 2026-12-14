# Crowd Survey question admin — CR1.1 handoff (short)

**For Andrew:** the admin now refuses a new or reworded question that the sheet would call a duplicate (e.g. the same
words with a full stop), saying "Already a question." Not live yet; ships with Phase 6.

**What changed:** `lib/crowdSourced/server/surveyQuestions.ts` — `addQuestion` / `editQuestion` read
`readSurveyQuestionTexts()` once (every question, on or off), refuse with 409 "Already a question." when another id has
the same `questionKey` (the board build's test, `lib/crowdSourced/content/boards.ts:77`), and reuse that list for the
"similar" warning (same one read per save as before; no SQL change, the DB's `lower()` check stays as a backstop).
Test: `tests/api.admin.crowd-survey-questions.test.ts` "duplicates by the sheet's key" — failed before the fix (200 ≠
409), passes after. The plan asked for a mocked rpc with cs-300; that file runs the real SQL on PGlite, so the test uses
seeded cs-214 / cs-215.

**Verified:** `npm run test` (685 files pass), `npm run lint`, `npx tsc --noEmit` clean.
**State:** branch `feat/crowd-survey-question-admin`, committed locally, not pushed (batch ships at Phase 6).
**Next:** CR1.2 — reader race in `lib/crowdSourced/server/survey.ts` (F2); plan §"Phase details — CR1.2". Opus 5.5 / high.
Still needs Andrew's OK for CR1.2–CR1.4.
