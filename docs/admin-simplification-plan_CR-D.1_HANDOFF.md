# Admin simplification — CR-D.1 handoff (rulings keyed on the answer as typed, F-D4)

## For Andrew

Fixed the problem that had to be fixed before the AI answer judge goes on. The judge's saved rulings are now filed
under what the player typed, lightly cleaned (lower case, no accents or punctuation, no leading "the"). Before, they
were filed under the answer checker's rewritten copy, so a ruling that "Hamilton" is right for *Lewis Hamilton* could
have added "Alexander Hamilton" to that question's answers. No ruling had been saved yet, so no data needed fixing.
Nothing is pushed or live; the judge is still off. Still waiting on your OK: CR-D.2 (the North/South Korea scoring
problem, live today) and CR-D.3 (small Answers-tab tidy-ups). Then Ship-D.

## For the next agent

### 1. Next phase
**CR-D.2** (Opus 5.5 / high): plan §6 "CR-D.2" — the grader rewrites country and person aliases only when they are
the whole answer (F-D5). Then **CR-D.3** (Sonnet 5.5 / medium), then **Ship-D** (Opus 5.5 / medium). Both CR-D.2 and
CR-D.3 still await Andrew's OK (he OK'd CR-D.1 only, 2026-12-13, by asking for it). Out of scope: re-scoring past
answers (D15).

### 2. Starting state
- Branch `feat/admin-grading-gate`, base `origin/main` `a1decbab`. All Batch D commits local, none pushed; the CR-D.1
  commit sits on top of `c4f5b4a7` (CR-D). `git log --oneline origin/main..HEAD` lists them.
- No migration, data change or env var. Production unchanged. `LIVE_TRIVIA_AI_JUDGE_ENABLED` is not set (judge off).
- Read-only check 2026-12-13, before the commit: `live_trivia_answer_verdicts` has **0 rows**, so the new key form
  orphans nothing.

### 3. Decisions
- New `normalizeWriteInForVerdict` = the grader's existing private `aliasForm` (case/whitespace, accents, punctuation,
  possessives and hyphens, leading article). No alias rewrites; idempotent.
- `normalizeWriteInForStorage` is unchanged: it still fills `live_showdown_answers.normalized_answer` (two call sites in
  `lib/liveShowdownSubmission.ts`). CR-D.2 changes what it returns; that no longer touches verdicts.
- `LIVE_AI_JUDGE.promptVersion` not raised: the judge's input is unchanged (raising it needs a gate run, §9).
- The fold test accepts either "added" (as "hamilton") or a `screenForm` hold for *Lewis Hamilton* + "hamilton"; today
  it is "added". The pinned property is "never 'alexander hamilton'", and "already" when the key holds "Hamilton".
  Kept loose so CR-D.2's grader change can't break it for the wrong reason.

### 4. Files
- `lib/liveShowdownGrading.ts`: new exported `normalizeWriteInForVerdict` (after `normalizeWriteInForStorage`).
- `lib/liveTriviaGradingLadder.ts`: `liveVerdictKeyHash` (official answer, line 84) and the ladder's
  `normalizedAnswer` (line 130) use it.
- `lib/liveTriviaVerdictFold.ts`: `planFold`'s "already" check (line 55) uses it.
- `scripts/live-trivia-fold-verdicts.cjs` and `components/admin/sections/LiveAnswersList.tsx` unchanged: they use the
  stored `normalized_answer`, which is now the light form, and the script gets `liveVerdictKeyHash` from the ladder.
- Tests: `tests/lib.live-trivia-grading-ladder.test.ts` ("the verdict key": answer as typed — "Hamilton", "Holland",
  "Dutch" keep apart; idempotent on "Hamilton", "North Korea", "JFK", "The Beatles"; `liveVerdictKeyHash("Q", "North
  Korea")` pinned to `855728a75f0fd4bd410e751717d418ce`), `tests/lib.liveTriviaVerdictFold.test.ts` (Lewis Hamilton
  case). All four new tests failed before the fix (wrong key / missing export / old hash / "already" missed).
- `docs/admin-simplification-plan.md`: status line, phase-table row, §6 "CR-D.1" heading, §9 "Live grading ladder"
  standing rule (verdict keys use the light form).

### 5. Facts and traps
- Small cost effect: answers the old form merged (plurals, "&"/"and", number words, aliases) now get separate verdict
  rows, so a few more judge calls; still inside the $1/day cap. Ship-D's 7-day spend compare covers it.
- `planFold` hands `screenForm` the light form; `screenForm` compares with the grader itself, so it is unaffected.
- A quick planFold probe on a one-line JSON fails with "has no answer line": `appendAcceptableAnswers` needs the
  multi-line canonical layout. Use the test file's layout.
- `grep -rn "normalizeWriteInForStorage" lib scripts components app` now hits only `lib/liveShowdownGrading.ts` and
  `lib/liveShowdownSubmission.ts`.

### 6. Build, run, test
`npm run test` (700 files, 9,826 tests passed), `npm run lint`, `npx tsc --noEmit` — all clean on this commit. No paid
calls. Unverified until Ship-D: real rulings in a live game.

### 7. Open questions for Andrew
- OK to run CR-D.2 and CR-D.3?
- Still open (none blocks): §8 Q1, Q2, Q6 (defaults stand).

### 8. Recommended first steps (CR-D.2)
1. Read plan §6 "CR-D.2" and §9 "Live answer keys".
2. Write the failing `gradeWriteInAnswer` cases in `tests/lib.live-showdown-acceptable-answers.test.ts`.
3. Change `normalizeCountryNames` / `normalizePersonNames` to whole-answer rewrites; re-run the 300-answer old/new
   comparison read-only and list every flip in the handoff.
