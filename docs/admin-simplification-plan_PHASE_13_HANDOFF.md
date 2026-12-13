# Admin simplification: Phase 13 handoff (learn and fold)

## Summary for Andrew

- **New questions arrive with checked answer keys.** Every night, after a new Live question passes the other checks,
  two AI checks look at the other answers it should accept (the writer's, plus any the first check suggests, such as
  "Mt. Vesuvius"). Only answers the second check confirms are kept. If the first check doubts the official answer, the
  question shows "Answer may be wrong: …" in Question Review. In a test, it kept "da Vinci" for Leonardo da Vinci and
  dropped "Leonardo" alone.
- **The judge's rulings join the answer key.** Each night, a second AI check reviews every answer the judge ruled
  right. If it agrees, the next Live Publish adds that answer to the question's key for good. Answers the judge ruled
  wrong are only remembered, never added.
- **An Answers tab** appears in Question Review only when the two checks disagree. Choose Accept or Reject. Accepted
  answers join the key at the next Publish.
- **Not live yet.** This all arrives with Batch D. Until Ship-D turns the judge on, there are no rulings to review.
- **Database:** four empty columns added to the rulings table. They're applied to production and the website can't
  read them. Undo steps are below.
- **Cost:** about $2.40 a month for checking new keys. This stays under the nightly cap. Checking rulings costs
  pennies.
- **Needs you:** nothing.

---

## For the next agent (CR-D: code review of Phases 10–13)

### 1. Next phase and scope
Plan `docs/admin-simplification-plan.md` §4 row CR-D (Opus 5.5 / high): review Phases 10, 10.1, 11, 11.1–11.4, 12, 13
on branch `feat/admin-grading-gate` (points path: `lib/liveShowdownGrading.ts`, `lib/liveTriviaGradingLadder.ts`,
`lib/liveTriviaJudging.ts`, `lib/liveShowdownSubmission.ts`; data: the JSON keys; pipeline: this phase). Findings become
remedial phases (CLAUDE.md). **Out of scope:** pushing, the flag (`LIVE_TRIVIA_AI_JUDGE_ENABLED`, Ship-D), §8 Q2/Q6.

### 2. Starting state
- Branch `feat/admin-grading-gate`, local, unpushed (Batch D). Phase 13 is one commit on top of `26cbaf07` (11.4).
- **Migration `20261212191436_live_trivia_verdict_fold.sql` is applied to production** (2026-12-12; dry run listed
  only it). It exists only on this branch until Batch D merges, like `20261212145846` and `20261212153607`; other
  branches will see all three as remote-only. Don't repair them.
- Checked on production afterwards (read-only): `readFoldableVerdicts` and `readAnswerDisagreements` run (0 rows each;
  the judge is off, so the table is empty); `npm run live-trivia:fold-verdicts` (dry) runs: "0 AI rulings for 8 Live
  answers" in the last 7 days.
- **Undo** (only if Phase 13 is dropped): a new migration that drops the two constraints
  (`live_trivia_answer_verdicts_second_check_valid`, `_fold_valid`) and the four columns (`second_check`, `decided_at`,
  `fold`, `folded_at`). Nothing outside this phase reads them.
- Paid calls: one smoke test of the key check on 3 made-up questions, $0.0045 (not in `llm_usage_logs`).
- The nightly workflow change (`.github/workflows/trivia-nightly.yml`) takes effect only once merged to `main`.

### 3. Decisions (don't re-ask)
- D14: a form joins a key only when two checks agree. D12: nothing here keeps a question; Andrew still reviews each.
- Plan step 1 read as: the writer's accepted answers (it already wrote them: `rules.cjs` `acceptableAnswers`) are
  checked by Phase 11's propose + confirm. The confirm judges every form against the **official answer alone**. Forms
  the grader already accepts (`redundant`) are confirmed too, because a confirmed form becomes a strong match. Forms
  that would let a shorter answer score (`widens`) are dropped without asking. The writer prompt is unchanged, so no
  writer-repo sync is needed.
- My departures from the plan text:
  - The second check of rulings is `npm run live-trivia:fold-verdicts` (nightly), and the fold itself is in
    `publishLive`, because the Publish PR is built on the server.
  - Folded rows get `fold = 'folded'`, not `source = 'fold'`, so the 'ai'/'admin' origin stays. `source = 'fold'` is
    unused.
  - The Answers tab shows only when one waits (D1).
- A fold rides only in a Publish that has kept questions. If no question is published, folds wait; the saved ruling
  still grades in the meantime.

### 4. Files
- `lib/liveTriviaKeyCheck.ts`: `KEY_CHECK` (model `gpt-6.1-sol`, batch 20, 4k output), `checkKeys(inputs, ask)` (a
  candidate missing from the result = a call failed; its writer's forms stand), `createKeyCheckAsk({ apiKey, budget })`
  (reserve, then settle on the nightly budget; stops at the first refused reservation).
- `lib/question-writer/liveProcess.cjs`: step 5 after admission. `createKeyCheck` is injectable (default loads the TS
  module lazily; plain `node` → warning and writer's forms). It writes `payload` (`acceptableAnswers`,
  `writerAcceptableAnswers`, `keyCheck`) with `.eq('status','pending_review')`. `report.keys` = { checked, unchecked,
  dropped, flagged }. Exports `keyCheckedPayload`.
- `lib/liveTriviaReview.ts`: `keyNoteOf` → `LiveReviewItem.keyNote`. In `publishLive`, `foldFor` → `planFold`. The
  folded text goes into the files planned; fold-only files are added to the PR with `added: 0`. The summary says
  "Adds N accepted answers…". After settle, `deps.folds.mark(outcomes, merged)`. `PublishDeps.folds` is optional: tests
  without it don't fold.
- `lib/liveTriviaVerdictFold.ts` (pure): `isFoldable`, `planFold(files, rows)`. Outcomes: `added` (folded once merged),
  `already` (key holds it), `held` (`gone`, `reworded` = key hash differs, or the screen result).
- `lib/liveTriviaVerdicts.ts` (server-only): `readFoldableVerdicts` (≤ 200), `markFoldOutcomes`,
  `readAnswerDisagreements` (≤ 100, plus `trivia_questions` question/official answer by slug), `decideAnswer` (only rows
  still `ai` + `disagree`), `isVerdictKey`.
- `app/api/admin/trivia/live-answers/route.ts` (GET list, POST accept/reject; admin only).
  `components/admin/sections/LiveAnswersList.tsx`; `TriviaPendingReviewSection.tsx` (Answers tab);
  `LiveReviewList.tsx` (key note); `types/liveTriviaReview.ts` (`keyNote`, `AnswerDisagreement`).
- `scripts/live-trivia-fold-verdicts.cjs` + npm `live-trivia:fold-verdicts`. Keys come from this checkout's JSON; a
  ruling on a gone/reworded question is set `fold = 'held'`. It prints the weekly share.
- `lib/openai/ledger.cjs`, `lib/llmCostTracker.ts`: feature `live_answer_fold`. `lib/liveTriviaGithub.ts`: PR body
  wording.
- `.github/workflows/trivia-nightly.yml`: the Live step runs `node --conditions react-server --import tsx …`. A new
  step, "Second check of Live answer rulings", runs before Live Publish.
- Tests: `tests/lib.liveTriviaKeyCheck.test.ts` (4), `tests/lib.liveTriviaVerdictFold.test.ts` (3),
  `tests/api.admin.live-answers.test.ts` (2), plus additions to `tests/scripts.live-question-candidates.test.ts` (2),
  `tests/api.admin.live-review.test.ts` (2), `tests/components.question-review-lists.test.ts` (2).

### 5. Facts and traps
- The verdict table stores only the **normalized** answer (lowercase, accents flattened), so folded forms are written
  that way ("vesuvio"). Players never see `acceptableAnswers` (only admin pages do); the grader normalizes anyway.
- `planFold` compares the key hash with the JSON question text + official answer. A ruling made before an 11.4
  rewording is held, never folded.
- A Live JSON entry may already hold a form (e.g. `largest-country-by-area` has "Russian Federation"). That comes out
  `already` and is marked folded.
- The key check rewrites `payload` of a waiting candidate. If Andrew keeps a candidate before the nightly's step 5
  reaches it (the nightly runs ~02:15 UTC, so unlikely), the update matches nothing and the writer's forms publish.
- Each test of the nightly must pass `createKeyCheck` (the harness defaults it to `() => null`). Otherwise the default
  tries a real OpenAI key under tsx.
- zsh: quote globs in `grep --include` (as in Phase 12).

### 6. How to build, run and test
- `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test` 700 files, 9,822 passed, 13 skipped (2026-12-12).
- Phase only: `npx vitest run tests/lib.liveTriviaKeyCheck.test.ts tests/lib.liveTriviaVerdictFold.test.ts
  tests/api.admin.live-answers.test.ts tests/api.admin.live-review.test.ts tests/scripts.live-question-candidates.test.ts
  tests/components.question-review-lists.test.ts`.
- `npm run live-trivia:fold-verdicts` (free, read-only) / `-- --run` (paid, writes `second_check`).
- **Tests were written after the code** (not test-first). The fold test checks byte preservation of the untouched entry.
- **Unverified:**
  - A real nightly with the key check: the first run after the merge. Check the Live report artifact's `keys` counts
    and `llm_usage_logs` feature `live_question_checks` for the night's dollars.
  - A real fold in a merged Publish PR: needs the judge on and an agreed ruling.
  - The Answers tab signed in (Andrew's one look, with the other admin pages).

### 7. Open questions for Andrew
- None from this phase. Still open: §8 Q2 (near-duplicate pairs), Q6 (five borderline answers), the 96 undecided
  11.3 fixes.

### 8. Weekly share of answers that needed the AI (plan step 4)
- 2026-12-12: 0 AI rulings for 8 Live answers in the last 7 days (judge off). Ship-D starts the count. Run
  `npm run live-trivia:fold-verdicts` weekly. When the share stays under 1% for 4 weeks, recommend turning the judge
  off (Andrew decides).

### 9. First steps for CR-D (Opus 5.5 / high)
1. Run `git log --oneline main..feat/admin-grading-gate` and read each phase's handoff, 10 to 13.
2. Review the points path first (ladder order, weak-only matches, the flag's one reader). Then check that folds can't
   widen a key (`planFold` → `screenForm`/`wideningForms`), and that the key check fails safe.
3. Write the findings as remedial phases (CR-D.1, …) in this plan.
