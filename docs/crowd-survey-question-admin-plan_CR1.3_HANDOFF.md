# Crowd Survey question admin — CR1.3 handoff (short)

**For Andrew:** deleting a question that is already a round in the game no longer jams the board build: the round stays
in the game exactly as it was, and the build says "kept (question deleted): cs-…". To take such a round out, remove its
board from `data/crowd-sourced/boards.json` yourself. And `survey-pull` now refuses ("Questions changed while reading.
Run again.") and writes nothing if a question is deleted while it reads, instead of dropping an unrelated row. Not live
yet; ships with Phase 6. Your "Execute CR1.3" (2026-12-11) was the go-ahead for this phase only; CR1.4 still waits on
your OK.

**What changed:**
- `lib/crowdSourced/content/survey.ts` — new pure `keepDeletedRounds(published, built, sheetIds)`: published survey
  rounds (`fromSurvey`) whose id has no row in the sheet at all are carried over unchanged, merged into the built
  boards in id-number order; returns `{ boards, kept }`. A round whose row is still in the sheet is untouched by it, so
  today's `--allow-removed` rule still applies there. Non-survey boards are not carried.
- `scripts/crowd-sourced-build-boards.cjs` — calls it before `boardChanges`, prints the kept ids, and writes `boards`
  (built + kept). Applies to dry runs and to builds with or without `--survey`. Header comment updated.
- `lib/crowdSourced/server/surveySheet.ts` — `readAllSurveyQuestions` pages now overlap by one row (offset step 99,
  limit 100). Refuses if the total changes between pages, the overlap row isn't the last row read, or the result has
  duplicates or a count ≠ total. **Departure from the plan:** the plan's check (unique ids and count = last page's
  total) can't catch a delete of an already-read row — the total and the count both drop by one — so the overlap was
  added. It's sound because positions never change and adds go to the end (`crowd_survey_question_add` uses
  `max(position) + 1`; the list orders by `position, id`), so only a delete shifts rows. Cost: ~11 reads a pull instead
  of ~10 for ~1,000 questions; run by hand.
- `docs/crowd-sourced-plan.md` §6 "From answers to boards" — one line on the kept round (step 4 of this phase).

**Tests (failed before, pass after):** `tests/scripts.crowd-survey-rounds.test.ts` — the script keeps deleted cs-902
unchanged with the message and no "removed: cs-902"; two `keepDeletedRounds` unit cases. The existing
"never removes a survey round on --write without --allow-removed" test is unchanged and green. New
`tests/lib.crowdSourced.survey-sheet-reader.test.ts` — mocked list RPC over a table that changes between calls:
delete, delete + add (same total), and add between pages are each refused; an unchanged table of 250 and an empty one
read whole.

**Verified:** `npm run test` (687 files, 9672 tests pass), `npm run lint`, `npx tsc --noEmit` clean.
**State:** branch `feat/crowd-survey-question-admin`, committed locally, not pushed (the batch ships at Phase 6). No
migration, no data change; `boards.json` and the sheet untouched.
**Next:** CR1.4 — switched-off questions: the player skips on, the admin still sees answers (F4, F5); plan §"Phase
details — CR1.4". Sonnet 5.5 / medium. Awaits Andrew's OK.
