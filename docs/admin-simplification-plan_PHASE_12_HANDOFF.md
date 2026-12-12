# Admin simplification: Phase 12 handoff (AI judge in Live grading, flag off), plus Phases 11.2–11.4 added

## Summary for Andrew

- **What changed:** Live Trivia grading now has a ladder. An answer the rules match plainly (exact, accepted answer,
  known alias, saved spelling) scores as before. An answer the rules don't match, or match only by guessing (a typo
  distance, or one word of the answer such as "Pablo" for Pablo Picasso), first looks for a ruling saved earlier. If
  there is none and the AI judge is on, the AI rules within about a second, and its ruling is saved so it is never
  asked about that answer again.
- **It is off.** Nothing changes for players until Batch D ships *and* the switch `LIVE_TRIVIA_AI_JUDGE_ENABLED` is
  turned on (Ship-D). While it is off, grading is exactly as today.
- **Database:** two new tables, the saved rulings and the daily $1 spending cap. They are applied to production and
  empty; the website can't read them, only the server can. Undo below.
- **Fix phases added for the questions Phase 11 flagged:** 11.2 checks every picture question by sight (166 of the
  193 "unsure" were picture questions the AI never saw). 11.3 fact-checks the rest with a web search and writes one
  numbered fix list for you (reword, new answer, add a second answer, or retire). 11.4 applies what you approve.
  Cost: about $1.30 and $12, one time.
- **Needs you:** nothing now. After 11.3 you approve the fix list (§8 Q7 in the plan asks how you'd like to).

## For the next agent (Phase 11.2: picture questions checked by sight)

### 1. Next phase and scope

Plan `docs/admin-simplification-plan.md` §6 "Phase 11.2". Add picture input to `callJson`
(`lib/openai/responses.cjs`) without changing any request that has no picture, then run a blind check of every Live
picture question (327, `imageUrl` → file under `public/`) and report. **Out of scope:** changing any JSON key or
question (11.4, after Andrew approves), and web search (11.3). Order after that: 11.3 → Andrew → 11.4 → 13 → CR-D.

### 2. Starting state

- Branch `feat/admin-grading-gate`, nothing pushed. Unpushed commits, oldest first: Phase 10, 10.1, the Crowd Survey
  fix `ea2b24be`, 11.1 `b61d38f3`, Phase 11 `f91f7205`, plan Phases 11.2–11.4 `91f08613`, and the Phase 12 commit
  that holds this note.
- **Migration `20261212153607_live_trivia_answer_verdicts.sql` is applied to production** (2026-12-12, `supabase db
  push`; the dry run listed only it). It also exists only on this branch until Batch D merges, as does `20261212145846`;
  other branches will see both as remote-only. Don't repair them.
- Checked on production afterwards, read-only: both tables readable by the service role (0 rows); the anon key is
  refused on both tables and on `live_trivia_judge_claim` (42501).
- **Undo** (only if Batch D is abandoned): a new migration that drops
  `live_trivia_judge_settle(date, bigint, jsonb, text, jsonb)`, `live_trivia_judge_claim(bigint, bigint)`,
  `live_trivia_judge_days`, `live_trivia_answer_verdicts`. Nothing else references them.
- `LIVE_TRIVIA_AI_JUDGE_ENABLED` is not set anywhere (off). `OPENAI_API_KEY` already exists in Vercel (the Crowd
  Sourced judge uses it).

### 3. Decisions (don't re-ask)

- D13/D18: the judge is OpenAI `gpt-6.1-sol` (Phase 10 gate). D15: past answers are not re-scored. D16: $1/day cap.
- Andrew 2026-12-12: "Fix both now" (F-D2/F-D3, 11.1), and word-subset-only matches go to the judge ("George" for
  George Washington).
- Andrew 2026-12-12: "We need to address those bad questions/answers" → Phases 11.2–11.4. Every change to a question
  still needs his OK (D12); §8 Q7 asks whether one reply for the whole list is fine (default yes).
- My departures from the plan text, both safer: (1) the verdict key adds `key_hash` = sha256 of the question text and
  the normalized official answer (first 32 hex), so a reworded or re-keyed question (11.4) never reuses an old ruling;
  accepted answers are left out of the hash, so Phase 13 folds don't throw rulings away. (2) The spending cap has its
  own day table, not Crowd Sourced's, so each game keeps its own $1.

### 4. Files

- `supabase/migrations/20261212153607_live_trivia_answer_verdicts.sql`: `live_trivia_answer_verdicts` (PK slug,
  key_hash, normalized_answer, prompt_version; verdict correct/incorrect; source ai/admin/fold; answer 1–200 chars),
  `live_trivia_judge_days`, `live_trivia_judge_claim`, `live_trivia_judge_settle` (writes the llm_usage_logs row,
  feature `live_trivia_answer_judge`, one a day, and the verdict). Copied from Crowd Sourced's
  `20261130145805_crowd_sourced_verdicts.sql`.
- `lib/liveTriviaGradingLadder.ts` (pure): `gradeLiveAnswer(input, deps)` → `{ isCorrect, source: rules | saved | ai |
  rules_fallback }`; `liveVerdictKeyHash`; types `LiveJudgeDeps`, `LiveJudgeMemory`, `LiveJudgeSettlement`.
- `lib/liveTriviaJudging.ts` (server-only): `isLiveTriviaAiJudgeEnabled` (the flag's only reader), `liveJudgeMemory`
  (table read + the two RPCs), `liveJudgeDeps`, `gradeLiveShowdownSubmission` (rules via
  `explainWriteInAnswerMatchWithVariants`, then the ladder).
- `lib/liveShowdownSubmission.ts`: selects `question` too, and calls `gradeLiveShowdownSubmission` instead of
  `gradeWriteInAnswerWithVariants` (closest-guess questions still skip grading).
- `lib/liveShowdownGrading.ts`: `isWeakMatchRule`, `isWeakOnlyMatch`; `explainWriteInAnswerMatchWithVariants` now
  returns a strong match on any key answer before a weak one, and looks up stored variants before returning a weak
  match. Its boolean result is unchanged in every case (weak still counts as matched).
- `lib/llmCostTracker.ts`: feature `live_trivia_answer_judge`.
- Tests: new `tests/lib.live-trivia-grading-ladder.test.ts` (22: ladder order, saved verdict skips the AI, timeout and
  failures fall back, cap reached, forfeit/blank/closest-guess/over-80 never sent, judge gets question and key only,
  key hash, weak-only matches are judged, contracts: one flag reader, `askLiveAiJudge(` only in
  `lib/liveTriviaJudging.ts` and the gate script, answering-phase check before grading, claim before ask, no player
  columns in the SQL). `tests/lib.live-showdown-submission.test.ts` mocks the new function.

### 5. Traps

- `callJson` (11.2/11.3 change it) is also the live judge's transport. A request without pictures or tools must stay
  byte-for-byte the same; pin that in a test before changing anything.
- Surnames alone ("Picasso" for Pablo Picasso) are `word_subset` matches, so with the flag on they go to the judge too.
  The judge's instructions accept a well-known surname. Expected calls stay ~40 a month (§5): each distinct answer per
  question is asked once.
- With the flag **off** there is one extra read of `live_trivia_answer_verdicts` per answer the rules don't match
  strongly (~40 a month). A read error is logged (`[live-trivia][judge] verdict-unread`) and the rules' result stands.
- A timeout keeps its money set aside (it may be billed) and saves no ruling; the rules' result stands. With a weak
  match that means it still pays, as today.
- The `question` text comes from `trivia_questions.question`. A row without text is never judged (`liveJudgeable`).
- Production's safeupdate applies inside functions: every UPDATE in the new SQL has a WHERE
  (`tests/migration-update-where-contract.test.ts` checks it).
- A temporary copy of the old grader was used to show the two new grader tests fail on the old code; it was deleted.
  zsh: `grep --include=*.ts` unquoted fails with "no matches found"; quote it or use `setopt nonomatch`.

### 6. How to build, run and test

- `npm run test` (9,773 passed, 13 skipped), `npm run lint` clean, `npx tsc --noEmit` clean, 2026-12-12.
- Ladder only: `npx vitest run tests/lib.live-trivia-grading-ladder.test.ts tests/lib.live-showdown-submission.test.ts`.
- **Unverified:** the two RPCs have not run end-to-end on production (that writes a day row and a ruling). They copy
  the Crowd Sourced functions, which are live. Ship-D turns the flag on and watches the first game's rulings
  (`select * from live_trivia_answer_verdicts order by created_at desc`, read-only) and `llm_usage_logs` feature
  `live_trivia_answer_judge`.

### 7. Open questions for Andrew

- §8 Q2 (near-duplicates: retire one of each pair?), Q6 (five borderline answers), Q7 (approve the 11.3 fix list in
  one reply?). None blocks 11.2.

### 8. First steps for Phase 11.2 (Opus 5.5 / medium)

1. Read plan §6 "Phase 11.2" and `lib/openai/responses.cjs`.
2. Write the test that a `callJson` request without `images` has exactly today's body, then add `images`.
3. Probe one map picture on `gpt-6.1-sol` (< $0.01), then build `scripts/live-trivia-picture-audit.cjs` on the Phase 11
   script's pattern (`scripts/live-trivia-answer-audit.cjs`: dry run, ledger, resume, cap).
