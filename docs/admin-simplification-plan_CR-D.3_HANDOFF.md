# Admin simplification — CR-D.3 handoff (Answers tab and key-check tidy-up, F-D6–F-D8)

## For Andrew

Three small fixes to Question Review → Answers and the new-question answer check. If an answer was already decided
(say, the page open in two tabs), it now says "Already decided." and refreshes the list, instead of a false "Saved.".
If the Answers list can't load, its tab now shows with the error instead of hiding. And when the answer check drops one
of the writer's extra answers for being too long or malformed, the review row now lists it as dropped. Nothing is
pushed or live yet; all of Batch D ships together. No database change. Next is Ship-D: one PR for the whole batch, then
turning the AI answer judge on.

## For the next agent

### 1. Next phase
**Ship-D** (Opus 5.5 / medium): plan §6 "CR-D and Ship-D". Push `feat/admin-grading-gate`, open one PR for Batch D,
wait on CI once (`gh pr checks <n> --watch`), merge when green (Andrew's standing rule: merge yourself once verified).
Then turn the judge on in Production only if the Phase 10 gate passed (it did, D18): `vercel env add
LIVE_TRIVIA_AI_JUDGE_ENABLED production` (server-only; takes effect on the next deploy). Watch the first live game's
rulings read-only; after 7 days compare spend and the share of answers judged with §5. Out of scope: re-scoring past
answers (D15), §8 Q8 (Roman-numeral near misses; awaits Andrew).

### 2. Starting state
- Branch `feat/admin-grading-gate`, base `origin/main` `a1decbab`. All Batch D commits local, none pushed. The CR-D.3
  commit sits on top of `bf63b824` (CR-D.2). `git log --oneline origin/main..HEAD` lists them.
- No migration, data change or env var. Production unchanged; `LIVE_TRIVIA_AI_JUDGE_ENABLED` not set.
- Writer repo (`AndrewSerulneck/hightop-question-writer`) untouched by this phase.

### 3. Decisions
- Andrew OK'd CR-D.2 and CR-D.3 on 2026-12-13 ("You have my Ok for both that phase and CR-D.3, but wait to do CR-D.3
  until after CR-D.2 is completed"). CR-D.2 was committed first.
- Model: the plan names Sonnet 5.5 / medium; this phase ran on Opus 5.5 (same session as CR-D.2). Higher tier, no effect
  on the result.
- F-D6: a failed decision of any kind (409, 500, network) shows the error and reloads the list; a reload keeps the
  error on screen. Copy: "Already decided." only.
- F-D8: every `invalid` form goes to `dropped` except an exact (case-insensitive) repeat of the official answer, so a
  closest-guess question lists all its writer forms as dropped.

### 4. Files
- `app/api/admin/trivia/live-answers/route.ts`: POST returns 409 `{ ok: false, error: "Already decided." }` when
  `decideAnswer` is `false`.
- `components/admin/sections/LiveAnswersList.tsx`: new required prop `onError(message | null)` (called on each load);
  `reload` counter in the load effect's deps, bumped when a decision fails.
- `components/admin/sections/TriviaPendingReviewSection.tsx`: `answersFailed` state via `onAnswersError`; the Answers
  tab shows when `answers > 0 || answersFailed || game === "answers"`.
- `lib/liveTriviaKeyCheck.ts` (`checkKeys`, the screen loop): `invalid` forms join `dropped` unless they equal the
  official answer.
- Tests (each failed before its fix): `tests/api.admin.live-answers.test.ts` "refuses a ruling that was already
  decided"; `tests/components.question-review-lists.test.ts` "says when an answer was already decided, and reloads the
  list" and "shows the Answers tab and its error when the answers can't load" (the fetch mock gained `answersGet` /
  `answersPost` and a status on `json`); `tests/lib.liveTriviaKeyCheck.test.ts` "lists a writer form refused as invalid
  among the dropped, but not a repeat of the official answer" (a 64-character form, plus "MOUNT VESUVIUS" proposed).
- `docs/admin-simplification-plan.md`: status line, phase-table row, §6 CR-D.3 heading.

### 5. Facts and traps
- `LiveAnswersList` is only used by `TriviaPendingReviewSection`; `onError` must be stable (`useCallback`) or the load
  effect loops.
- `screenForm` returns `invalid` also for a form equal to any key answer; in `checkKeys` the key passed is the official
  answer alone, so that case is exactly "repeat of the official answer".

### 6. Build, run, test — what was verified
`npm run test` (700 files, 9,833 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`: all clean on this commit. No
paid calls, no production reads or writes. Not checked in a browser (admin page, signed in); Andrew's one look at the
signed-in admin pages is still pending from Batches B and C.

### 7. Open questions for Andrew
- §8 Q8 (from CR-D.2): refuse Roman-numeral / one-letter near misses in the grader's rules too? Default: no.
- Still open (none blocks): §8 Q1, Q2, Q6.

### 8. Recommended first steps (Ship-D)
1. Read plan §6 "CR-D and Ship-D", §5 (cost), and the CR-D.1, CR-D.2 and this handoff.
2. `git log --oneline origin/main..HEAD`; run `npm run test`, `npm run lint`, `npx tsc --noEmit` once more.
3. Push, open one PR for Batch D (docs ride in it), `gh pr checks <n> --watch`, merge when green.
4. Then the judge flag, the first-game watch and the 7-day compare, as the plan says.
