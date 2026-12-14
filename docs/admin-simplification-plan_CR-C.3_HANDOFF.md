# CR-C.3 handoff — removed the uncalled bulk-approve route

**For Andrew:** The old route that could approve or delete questions with no review (and run the paid streaming checker) is gone;
nothing called it. Local only; nothing live.

**Caller check:** grep of `components lib app scripts native docs tests` found only `lib/triviaBulkAction.ts` (itself uncalled) and its tests;
`gh search code` on the writer repo returned no hits; no runbook names it (only historical handoffs).
**Deleted:** `app/api/admin/trivia/questions/route.ts`, `lib/triviaBulkAction.ts`, `lib/triviaReviewApproval.ts`,
`tests/lib.trivia-bulk-action.test.ts`, `tests/lib.trivia-review-stream.test.ts`. Trimmed the POST tests from
`tests/api.admin.speed-trivia-review.test.ts` (PATCH/DELETE kept) and `tests/api.admin.speed-trivia-progress.test.ts` (diagnostic tests kept).
**Kept, unlike the plan:** `lib/triviaReviewParser.ts` — `scripts/probe-speed-trivia-review-transport.ts` and the kept
`review-diagnostic` route's test still use it. Also kept: `approveSpeedTrivia`, `openSpeedTriviaAdmission`, `lib/triviaReviewTransport.ts`, `[id]/`, `export-speed-json/`.
**Pin:** `tests/components.question-review-lists.test.ts` asserts the route file doesn't exist. §9 updated.
**Verified:** full `npm run test`, `npm run lint`, `npx tsc --noEmit` (see final message).
**Next:** Ship-C — push the branch once, one PR, `gh pr checks <n> --watch`, merge, then a Ship-C handoff.
