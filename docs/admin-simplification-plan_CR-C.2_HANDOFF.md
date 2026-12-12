# CR-C.2 handoff — Batch C tidy-up

**For Andrew:** Small fixes to the new admin pages: Keep/Reject on more than 200 Speed rows now works (sent in batches), a "changed"
Keep reloads the list, One at a time is disabled while a list is saving, opening a Variety category no longer shows the previous
category's table, and the overview totals now match the table's totals. Local only; nothing live.

**Changed:** `SpeedReviewList.tsx` (batches of 200 via local `BATCH`, reload on `changed`, `onBusy`), `LiveReviewList.tsx` (`onBusy`),
`TriviaPendingReviewSection.tsx` (disables the toggle while busy; tab counts stay as-is while One at a time is open, lists remount fresh),
`TriviaVarietySection.tsx` (clears category/data on open, request counter, controls disabled while loading),
new `lib/questionVarietyCells.ts` (`appliesTo`; **not** in `lib/questionVariety.ts` as the plan said, because that file is
`server-only` and the component needs it), `lib/questionVariety.ts` (`summarizeReport(report, columns)`).
**Tests:** `tests/components.question-review-lists.test.ts`, `tests/components.trivia-variety.test.ts`, `tests/api.admin.trivia-variety.test.ts`
(the old totals test summed a stray non-column key; it now expects the table's rule).
**Verified:** full `npm run test`, `npm run lint`, `npx tsc --noEmit` (clean apart from stale `.next/dev/types`).
**Next:** CR-C.3, then Ship-C (push once, one PR, CI, merge).
