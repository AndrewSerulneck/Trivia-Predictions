# Crowd Sourced — S7 planning handoff (2026-12-13)

**For Andrew:** the plan to take the "how many people said that" lines off `/ask` is written (S7.1–S7.3 in
`docs/crowd-sourced-plan.md` §13 "S7"). Nothing is built or live yet. You chose: the whole crowd cheers after each answer,
your answer isn't shown back, and the "10 done." / 25-50-100 rewards stay (D116–D118). Nothing else is needed from you
until S7.3, when you try it on your phone.

**For the next agent:** planning only. Branch `feat/ask-no-counts` from `main` at `524a7fa8`; one local commit (this
note and the plan edits), not pushed. Decisions D116–D118 are in §2; phases S7.1 (Sonnet 5.5 / high), S7.2 (Opus 5.5 /
high), S7.3 (Sonnet 5.5 / low) are in §3 with full details in §13 "S7 — No counts on the survey page". No data, migration
or env change was made. Facts found: counts are made in SQL (`crowd_survey_answer` in
`supabase/migrations/20261211163736_crowd_survey_questions.sql` lines 1191–1277) and sent by
`lib/crowdSourced/server/surveyService.ts` ≈ line 132; the page shows them via `lib/crowdSourced/survey/page.ts`
(`resultOf`), `components/ask/ResultLine.tsx` and the crowd's `common` / `rare` / `first` moments in
`components/ask/scene.ts`. The server's quiet refusal (`{ ok: true }` with nothing else) is why S7.1 adds `saved: true`:
without it the page can't tell a saved answer from a refused one when counting toward 25 / 50 / 100. Tests that pin
counts today: `tests/components.ask.test.ts`, `tests/api.ask.test.ts` (≈ lines 215–284),
`scripts/test-crowd-survey-sql.cjs` (≈ 121–164, including a "two at once" check that uses `total`). Unrelated: the old
branch `docs/admin-simplification-ship-d` still holds one unpushed docs commit (`ff4a85ae`); leave it alone.
First step: S7.1 step 1, write the failing tests.
