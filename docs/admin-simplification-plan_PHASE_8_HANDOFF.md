# Admin simplification — Phase 8 handoff (Question Review: one list per game)

## For Andrew
Question Review now lists every waiting question with "One at a time" off. Before, the Live list was always empty
because it read the wrong table. Two tabs, **Live** and **Speed**, each show their real waiting count. The page opens
on the tab that has questions. Each row has Keep, Reject and Edit; tick rows for Keep selected or Reject selected.
Live has **Publish (n)** for what you've kept. **One at a time** is the old Quick Review over the same questions.

- Speed Keep works like Quick Review: free, and older questions are approved after the overnight repeat check. The old
  Speed "Approve Selected" ran a paid check per click; the list no longer uses it.
- Removed: the Speed "Add To Live Export List" download. The **L** key in Speed one-at-a-time already queues a question
  for Live.
- **Not live yet.** It's committed on `feat/admin-content-pages` and ships with Phase 9 as one PR (Ship-C).
- **Needs you:** nothing now. After Ship-C, open Question Review once.

## For the next agent

### 1. Next phase
**Phase 9** (Batch C, Sonnet 5.5 / medium): the Variety overview. Spec: `docs/admin-simplification-plan.md` §6
"Phase 9". Out of scope: Question Review (done), Batch D. Then CR-C (Opus 5.5 / high) and Ship-C.

### 2. Starting state
- Branch `feat/admin-content-pages` from `origin/main` (`43d5aec0`). Commits: `bec2dcf3` (Ship-B handoff + plan
  status), then the Phase 8 commit (named in `git log`, message "Admin simplification: Phase 8 …"). Nothing pushed.
- No migration, no data change, no env var. Production unchanged.

### 3. Decisions
- D4 / D12 as in the plan: every question waits for Andrew's click; nothing sets `keep` automatically.
- Speed list uses Quick Review's queue (`speed_trivia_review_queue`, view `waiting`, sort `best`) and RPCs, as §6 step 2
  says. That queue excludes questions already kept and waiting for the overnight check, so the Speed count can be lower
  than the old list's (it counted every `pending_review` row; 499 on 2026-12-11).
- Kept, for CR-C to decide: `lib/triviaBulkAction.ts` (+ `lib/triviaReviewParser.ts`, tests
  `tests/lib.trivia-bulk-action.test.ts`, `tests/lib.trivia-review-stream.test.ts`) and the paid streaming approve on
  `POST /api/admin/trivia/questions` no longer have a UI caller. Removing the server path touches the Speed uniqueness
  gate, so it wasn't done here.
- Ledger feature name `live_trivia_rewrite` stays in `lib/openai/ledger.cjs` / `lib/llmCostTracker.ts` for past rows.

### 4. Files
- `components/admin/sections/TriviaPendingReviewSection.tsx`: rewritten as the shell (tabs with counts, One at a time,
  opening tab chosen from the first two counts in `onTotal`; lists remount after One at a time).
- `components/admin/sections/LiveReviewList.tsx` (new): GET/POST `/api/admin/trivia/live-review`; category filter, per-row
  and selected Keep/Reject, Edit (answer + also accept; `parseLiveEdit` rules), Publish; reloads the next best 200 when
  the page empties.
- `components/admin/sections/SpeedReviewList.tsx` (new): GET/POST `/api/admin/trivia/quick-review`; category filter,
  Keep (`rows` with `contentHash`; outcomes approved/queued/subject_full/untagged/changed/not_pending reported), Reject
  (`reason: "quality"`), Edit (PATCH `/api/admin/trivia/questions/:id`, then reload for the new hash), More (keyset),
  Export PR (`export-speed-json`, CLAUDE.md Admin Review PR flow).
- `lib/liveTriviaReview.ts`: `liveDecideMany`, `LIVE_DECIDE_MANY_LIMIT` (200).
- `app/api/admin/trivia/live-review/route.ts`: `keep` / `reject` with `ids` → `{ decidedIds }`.
- Deleted: `app/api/admin/trivia/questions/convert-live-export/route.ts`, `lib/liveTriviaExport.ts`,
  `tests/lib.live-trivia-export.test.ts`, `tests/lib.live-trivia-export-budget.test.ts`,
  `tests/components.trivia-pending-progress.test.ts`.
- Tests: new `tests/components.question-review-lists.test.ts` (4 cases; all 4 fail on the old page), new case in
  `tests/api.admin.live-review.test.ts`.
- Docs: plan status line, Phase 8 "Done", phase table, §9 standing rule.

### 5. Facts and traps
- The Quick Review components bind a window `keydown` listener; they're mounted only in One at a time, so list mode has
  no shortcut keys.
- `npx tsc --noEmit` errors only in `.next/dev/types/validator.ts` (Andrew's dev server, stale removed routes); source
  is clean. Don't touch the dev server.
- Lint rule `react-hooks/set-state-in-effect`: choose state in callbacks, not effects.

### 6. Verification
`npm run test`: 692 files passed, 1 skipped. `npm run lint` clean. `npx tsc --noEmit` clean on source. Unverified: the
page in a signed-in browser (needs Andrew's admin login); the Speed count against production.

### 7. Open questions
None new. Plan §8 Q1–Q2 still open; neither blocks Batch C.

### 8. First steps for Phase 9
Read plan §2 (Variety row), D5, §6 Phase 9; `components/admin/sections/TriviaVarietySection.tsx`; the RPC
`question_variety_report` and its route under `app/api/admin/trivia/variety`. Write the totals test first (overview =
sum of per-category reports). Keep the overview read bounded (~18 RPC calls per open, admin-only, §5).
