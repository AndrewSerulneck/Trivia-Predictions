# Crowd Survey question admin — CR1.2 handoff (short)

**For Andrew:** a rare timing slip is closed: if you save a question at the very moment a visitor's page is checking
for new questions, that visitor no longer gets an error, and the site no longer keeps showing the old wording for up to
a minute. Not live yet; ships with Phase 6. Your "Execute CR1.2" (2026-12-11) was the go-ahead for this phase only;
CR1.3 and CR1.4 still wait on your OK.

**What changed:** `lib/crowdSourced/server/survey.ts` — a module `generation` counter, bumped by
`forgetSurveyQuestions()`. `loadQuestions` captures the generation and hands the current list to a new `readQuestions(known)`,
so the unchanged-version reuse no longer reads the module variable a forget may have cleared. A read that finishes after
a forget still answers its own callers but isn't stored; `.finally` clears `loadingQuestions` only if it is still that
read. A version-only reply with no list to reuse re-reads once with `p_version: null` (the SQL never sends that today;
defensive). Unchanged: one version check a minute per instance, shared by concurrent callers; a null reply or an rpc
error still throws `StoreUnavailable` (the routes' 503), and a failure isn't cached.

**Test:** new `tests/lib.crowdSourced.survey-reader.test.ts` (mocked store, each read a deferred promise). The plan named
`tests/lib.crowdSourced.survey-questions.test.ts`, but that file tests only the sheet parsers and has no store mock, so
the reader got its own file. Six cases; the four race cases failed before the fix (version-only reply after forget
threw; old list kept; old `.finally` cleared the newer read; version-only reply with no reusable list threw) and pass
after. The null-reply 503 and the once-a-minute shared check passed before and after.

**Verified:** `npm run test` (686 files, 9665 tests pass), `npm run lint`, `npx tsc --noEmit` clean.
**State:** branch `feat/crowd-survey-question-admin`, committed locally, not pushed (the batch ships at Phase 6). No
migration, no data change.
**Next:** CR1.3 — a deleted in-game question keeps its round; `survey-pull` can't drop rows mid-edit (F3, F6); plan
§"Phase details — CR1.3". Opus 5.5 / medium. Awaits Andrew's OK.
