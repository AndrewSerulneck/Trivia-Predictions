# Admin simplification — CR-D handoff (code review of Phases 10–13)

## For Andrew

**Possible wrong points, live today (not new, not seen to have happened):** Live Trivia's answer checker gives
credit for "South Korea" when the answer is "North Korea", and the other way round. Three live questions have one of
those answers, including the *Crash Landing on You* one, where "South Korea" is the likely wrong guess. No player has
been paid wrongly so far: only 5 real answers exist on those questions, all scored right. Fix: CR-D.2.

I reviewed Batch D (the AI answer judge, the answer-key fixes and the "learn and fold" step). Nothing is pushed or
live yet, and the judge is still off.

- **Must fix before the judge goes on (CR-D.1):** the judge's saved rulings are filed under a rewritten copy of the
  answer, not what the player typed. "Hamilton" is saved as "alexander hamilton", so a ruling that "Hamilton" is right
  for *Lewis Hamilton* could end up adding "Alexander Hamilton" to that question's answer key. No ruling has been
  saved yet, so no data needs fixing.
- **Answer checker (CR-D.2):** the North/South Korea problem above, and similar cases where an alias gets swapped
  inside a longer answer.
- **Tidy-ups (CR-D.3):** the Answers tab says "Saved." when nothing was saved, and it hides itself if it fails to
  load. The writer's key check can drop a very long accepted answer without listing it.
- **Needs you:** OK to run CR-D.1–CR-D.3. Ship-D (push, merge, turn the judge on) should wait for at least CR-D.1.

## For the next agent

### 1. Next phase
**CR-D.1** (Opus 5.5 / high), once Andrew OKs: plan §6 "CR-D.1". Then **CR-D.2** (Opus 5.5 / high) and **CR-D.3**
(Sonnet 5.5 / medium), then **Ship-D** (Opus 5.5 / medium): one push, one PR, CI once, merge, then the flag
(CLAUDE.md "Batch pushes"). Out of scope: re-scoring past answers (D15); anything outside Batch D.

### 2. Starting state
- Branch `feat/admin-grading-gate`, base `origin/main` `a1decbab`. 12 local commits, none pushed, `6df50651` … `86c3dd57`
  (Phase 13), then the CR-D docs commit (this file + plan). `git log --oneline origin/main..HEAD` lists them.
- CR-D changed no code. No migration, data change or env var. Production unchanged.
- Migrations already applied by earlier Batch D phases: `20261212145846`, `20261212153607`, `20261212191436`.
- `LIVE_TRIVIA_AI_JUDGE_ENABLED` is not set anywhere (judge off).
- Read-only production checks (2026-12-12): `live_trivia_answer_verdicts` has **0 rows**; `live_showdown_answers` on
  the Korea, Hamilton and Washington slugs has 5 non-forfeit rows, all scored right.

### 3. Decisions
- Review method: `/code-review high` over `origin/main...feat/admin-grading-gate`; every finding then checked by hand.
- F-D4 is fixed with a light, run-twice-safe form (`aliasForm`), used for the verdict key, the key hash's official
  answer, the fold and the Answers tab. `normalizeWriteInForStorage` stays as it is for `live_showdown_answers`. No
  migration, because the table is empty. Don't raise `promptVersion`: the judge's input doesn't change, and raising
  it needs a gate run (§9).
- F-D5 is pre-existing, so it gets its own phase after CR-D.1. It is reported at the top as possible wrong points.
- Five suggestions dismissed, with reasons, in plan §6 "CR-D" (submit latency vs standings, a verdict read with the
  flag off, a fold only with kept questions, the fold's file scope, function-declaration style).

### 4. Files
Changed: `docs/admin-simplification-plan.md` (status line; phase table rows CR-D.1–CR-D.3; §6 "CR-D" findings
F-D4–F-D8, dismissals, phase details) and this file. Code the fixes touch:
- CR-D.1: `lib/liveShowdownGrading.ts` (new `normalizeWriteInForVerdict`), `lib/liveTriviaGradingLadder.ts`
  (`liveVerdictKeyHash` ~line 84, key ~line 130), `lib/liveTriviaVerdictFold.ts` (~line 55), tests
  `tests/lib.live-trivia-grading-ladder.test.ts`, `tests/lib.liveTriviaVerdictFold.test.ts`.
- CR-D.2: `lib/liveShowdownGrading.ts` (`normalizeCountryNames` :132, `normalizePersonNames` :153),
  `tests/lib.live-showdown-acceptable-answers.test.ts`.
- CR-D.3: `app/api/admin/trivia/live-answers/route.ts`, `components/admin/sections/LiveAnswersList.tsx`,
  `components/admin/sections/TriviaPendingReviewSection.tsx`, `lib/liveTriviaKeyCheck.ts`, and their tests.

### 5. Facts and traps
- `lib/liveShowdownGrading.ts` imports `server-only`. To probe it outside Next, put the script inside the repo and run
  `NODE_OPTIONS="--conditions=react-server" npx tsx --tsconfig tsconfig.json ./script.ts`. Delete the script afterwards.
- Probe results (branch, 2026-12-12): `normalizeWriteInForStorage("Hamilton")` = "alexander hamilton", applied twice
  = "alexander alexander hamilton"; "North Korea" → "north south korea"; "Holland" and "Dutch" → "netherlands".
  `explainWriteInAnswerMatchWithVariants`: "South Korea" vs "North Korea" is `fuzzy_similarity` (weak); "Korea" vs
  "North Korea" is `word_subset` (weak); "Abraham Lincoln" vs "Lincoln" is `person_alias` (strong). With the judge
  off, weak matches pay (`rules_fallback`).
- `main` vs branch: Phase 11.1 already stopped "Alexander Hamilton" for "Lewis Hamilton" and "George Washington" for
  "Denzel Washington". The Korea cases score on both.
- Live keys at risk from F-D5: South Korea (`geography-map-south-korea`, `more-people-spain-vs-south-korea`,
  `squid-game-country-of-origin`) and North Korea (the *Crash Landing on You* slug in `television.json`).
- Stored answer variants are normalized on both sides when they are looked up, so CR-D.2 orphans none.
- Timing (dismissed): each answer phase is followed by a 15 s rest (`REST_WARNING_MS`); points are awarded inside the
  submit request; the winner and ranked sweeps run after the occurrence ends.
- `live_showdown_answers` columns: `submitted_answer`, `normalized_answer`, `answered_at` (not `answer`).

### 6. Build, run, test
`npm run test`, `npm run lint`, `npx tsc --noEmit` (never alongside a build). CR-D ran no paid calls. Read-only
production reads: `node --env-file=.env.local ./script.cjs` from the repo root (deleted after use).
Unverified: the real latency of judged answers in a live game. Ship-D's first-game watch measures it.

### 7. Open questions for Andrew
- OK to run CR-D.1–CR-D.3?
- Still open from earlier (none blocks): §8 Q1 (re-award ~6 answers; default no), Q2 (near-duplicates; default keep
  both), Q6 (borderline answers; default the judge's call).

### 8. Recommended first steps (CR-D.1)
1. Re-check read-only that `live_trivia_answer_verdicts` has 0 rows.
2. Write the failing tests in plan §6 "CR-D.1" step 1, run them, and see them fail.
3. Add `normalizeWriteInForVerdict`, switch the three call sites, then run tests, lint and typecheck. Commit locally.
