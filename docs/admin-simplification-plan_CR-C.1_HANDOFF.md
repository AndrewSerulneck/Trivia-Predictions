# CR-C.1 handoff — review lists show the warnings; Speed Edit keeps the right answer

**For Andrew:** Question Review's list view now shows the same warnings and fact-check aids as One at a time (Over star cap,
Repeats / note, flag words, Source link, a "Why" toggle). Editing a Speed question and clearing an option no longer moves the
right answer. Local only (branch `feat/admin-content-pages`, unpushed); nothing live.

**Changed:** `app/api/admin/trivia/questions/[id]/route.ts` (index mapped through the blank filter; 400 "The correct option
can't be blank."), new `lib/questionReviewLabels.ts` (`LIVE_FLAG_LABELS`, `SPEED_FLAG_LABELS`, imported by both Quick Reviews
and both lists), `components/admin/sections/LiveReviewList.tsx`, `SpeedReviewList.tsx`.
**Tests:** new `tests/api.admin.trivia-question-patch.test.ts`; extended `tests/components.question-review-lists.test.ts`.
**Verified:** `npm run test` (693 files pass), `npm run lint`, `npx tsc --noEmit` (only stale `.next/dev/types` errors for routes that
no longer exist, present before this change).
**Next agent:** CR-C.2 (plan §CR-C.2), then CR-C.3. Note CR-C.3 deletes `app/api/admin/trivia/questions/route.ts`, whose `POST`
`tests/api.admin.speed-trivia-review.test.ts` imports; keep that file's PATCH/DELETE tests.
