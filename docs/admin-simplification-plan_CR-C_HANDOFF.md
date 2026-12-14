# Admin simplification — CR-C handoff (code review of Phases 8–9)

## For Andrew
I reviewed the two new admin pages (Question Review lists, Variety overview). Nothing is live yet and nothing is
broken for players. Eight things are worth fixing, written into the plan as three small fix phases. They wait for
your OK.

- **Worth fixing before these pages go live (CR-C.1):**
  1. The new Question Review lists don't show the warnings that One at a time shows ("Over star cap", "Repeats",
     the Source link, the bar-test flags). You could keep a flagged question without seeing the flag.
  2. An old bug, live today in One at a time too: if you edit a Speed question and clear one of the wrong options,
     the saved correct answer can shift to a different option. It only happens if you blank an option and save;
     I've seen no sign it has happened.
- **Tidy-ups (CR-C.2):** selecting more than 200 Speed questions fails; a "changed, reload" message with no reload;
  the One at a time button can be pressed mid-Publish; Variety can briefly show the previous category; one Variety
  total differs by one between the overview and the table (Live Current Events, 12 vs 11).
- **Clean-out (CR-C.3):** an old paid "approve" path has no button left on any page; remove it so nothing can approve
  questions outside your review.
- **Needs you:** OK to run CR-C.1–CR-C.3. Ship-C (the PR) should wait for at least CR-C.1.

## For the next agent

### 1. Next phase
**CR-C.1** (Sonnet 5.5 / medium), once Andrew OKs: plan §6 "CR-C.1". Then CR-C.2, CR-C.3 (both Sonnet 5.5 / medium),
then Ship-C (one push, one PR, CI once, merge; CLAUDE.md "Batch pushes"). Out of scope: Batch D.

### 2. Starting state
- Branch `feat/admin-content-pages`, from `origin/main` `43d5aec0`. Local commits, none pushed: `bec2dcf3` (Ship-B
  handoff), `896c223b` (Phase 8), `453119a1` (Phase 9), then the CR-C docs commit (this file + plan).
- No code changed in CR-C. No migration, data change or env var. Production unchanged.
- Read-only production queries only (below); nothing written.

### 3. Decisions
- D12 holds: the lists decide only through `liveDecide` / `liveDecideMany` and the Quick Review RPCs.
- F2 is fixed in the PATCH route, not the clients, so Speed Quick Review's Edit is covered too.
- F8: the paid streaming approve path goes (Phase 8 left it "for CR-C to judge"); the Speed admission code it shared
  (`approveSpeedTrivia`, `openSpeedTriviaAdmission`) stays.
- Not a security hole, leak, wrong points or lost picks, so nothing was escalated. F2 is the closest: a live path to a
  wrong Speed answer that needs Andrew to blank an option.

### 4. Files
Only `docs/admin-simplification-plan.md` (status line, phase table rows CR-C.1–CR-C.3, CR-C findings F1–F8, phase
details) and this file. Code the fixes touch: `components/admin/sections/LiveReviewList.tsx`, `SpeedReviewList.tsx`,
`TriviaPendingReviewSection.tsx`, `TriviaVarietySection.tsx`, `LiveTriviaQuickReview.tsx`,
`SpeedTriviaQuickReview.tsx`, `lib/questionVariety.ts`, `app/api/admin/trivia/questions/[id]/route.ts`,
`app/api/admin/trivia/questions/route.ts` (delete), `lib/triviaBulkAction.ts`, `lib/triviaReviewParser.ts`,
`lib/triviaReviewApproval.ts`.

### 5. Facts and traps
- Dismissed finding: 200 UUIDs in one PostgREST `.in()` filter work on production (read-only select with
  `question_candidates` filters, 200 and 300 random ids → 200 OK); 400 ids fail with `fetch failed`. Keep batch limits
  ≤ 300.
- Variety totals, production 2026-12-12: overview and table agree for every category except Live Current Events
  (12 vs 11) — months outside `writingMonths(today)` (now 2026-02 … 2026-12).
- `lib/speedTriviaQuickReview.ts` is `server-only`; client code can't import `QUICK_REVIEW_BATCH_LIMIT`.
- `setCoverageAreaActive` filters by `game`, so a cross-game toggle returns 404 rather than changing the wrong row.
- Check scripts used (scratchpad, not in repo): `node --env-file=.env.local <script>` with
  `createRequire(process.cwd() + "/package.json")`.

### 6. Build, run, test
`npm run test`, `npm run lint`, `npx tsc --noEmit` (fresh clone: `npx next typegen` first; `tsc` errors only in
`.next/dev/types/validator.ts` come from Andrew's running dev server, not source). Never use `npm run dev` on :3000.
Unverified still: both pages signed in with real data (needs Andrew's admin login, after Ship-C).

### 7. Open questions
Andrew's OK for CR-C.1–CR-C.3. Plan §8 Q1–Q2 still open; neither blocks Batch C.

### 8. First steps for CR-C.1
Read plan §3 D1/D12, §9 "Question Review", §6 "CR-C.1". Write the PATCH-route test (F2) and see it fail; fix; then
the list tests (F1) and see them fail; fix. Model / effort: Sonnet 5.5 / medium.
