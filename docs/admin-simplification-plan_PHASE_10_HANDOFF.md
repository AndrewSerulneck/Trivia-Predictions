# Admin simplification — Phase 10 handoff (grading gate)

> **Wrong points, live now (pre-existing, not caused by this phase).** The Live grader's fuzzy rule has marked 3 wrong
> answers right since Sept 1 and paid them: "5 minutes" for "10 minutes" (NFL overtime), "Sa" and "Tn" for "Sn" (tin's
> symbol). It is finding **F-D1**; the fix is **Phase 10.1**, written up in the plan and **awaiting Andrew's OK**.
> Past answers are not re-scored (D15).

**For Andrew:** the AI that will grade typed Live answers is built and tested, but not switched on; nothing on the
site changed. It was checked against 287 answers whose right verdict we know: 115 real ones from your venues since
Sept 1 plus 172 made up to test the tricky cases ("Mt. Everest", "Manet" for Monet, "Roosevelt" when there were two,
attempts to trick the AI). The cheap model (`gpt-6-luna`) let 2–4 wrong answers through, over the 1% limit. The
better model (`gpt-6.1-sol`) let none through and refused no right answer, in two separate runs. It answers in about
1.3 seconds and costs about a tenth of a cent per answer, around 5 cents a month at today's volume. Testing cost $0.92
in total. **Needs you:** OK for Phase 10.1 (the fuzzy-rule fix above), and when you have a minute, your call on five
borderline answers (plan §8 Q6; e.g. is "Beetlejuice 2" right for *Beetlejuice Beetlejuice*?). Neither blocks Phase 11.

## For the next agent

### 1. Next phase and scope
**Phase 11 — answer-key audit** (plan §6 "Phase 11"): `scripts/live-trivia-answer-audit.cjs` proposes other correct
forms for every Live question, a second independent call confirms, agreed additions are appended to `options` in
`data/live-trivia/categories/*.json`, everything else goes in `docs/live-trivia-answer-audit-2026-12.md`. Out of
scope: wiring the judge into grading (Phase 12), folding verdicts (Phase 13), Phase 10.1 (needs Andrew's OK first).
Phase 10.1 can run whenever Andrew says yes; it doesn't touch Phase 11's files.

### 2. Starting state
- Branch `feat/admin-grading-gate` (from `main` at `a1decbab`; the plan's §4 calls Batch D's branch
  `feat/live-trivia-ai-grading`, but Ship-C started this one, so Batch D stays on it). Unpushed commits:
  `735e7c76` (Ship-C handoff), `6df50651` (Phase 10 code), and the docs commit carrying this note. Push once at
  Ship-D (CLAUDE.md "Batch pushes").
- No migration, no database write, no env var, no deploy. Production was only read (answers + questions, below).
- OpenAI spend: six gate runs, $0.92 in all (luna Fast ×3: $0.03 each; terra $0.17; sol ×2: $0.33 each). The gate
  calls are not written to `llm_usage_logs` (same as the Crowd Sourced gate).

### 3. Decisions
- **D18 (new):** the judge model is `gpt-6.1-sol`, standard tier, reasoning effort `low`, no temperature, prompt
  version 2. Reason: plan step 3 says "try `gpt-6-luna` Fast first; if it fails, `gpt-6.1-sol`". Luna failed on false
  accepts; sol passed with 0 false accepts twice. Its only misses are timeouts, which in Phase 12 fall back to the
  rules' verdict, so they can't pay points.
- Borderline pairs (5) are reported, never scored. Real answers keep the key **as it was graded** (from
  `trivia_questions.options` at pull time), so Phase 11 changing the JSON keys doesn't silently change the gate.
- `--model=<other>` runs a trial model on the standard tier with 512 output tokens; only the configured model gets
  `LIVE_AI_JUDGE.fast` / `zeroTemperature`.
- Andrew's earlier answers that still hold: D12 (he approves every question), D13 (OpenAI only, never Gemini), D14
  (a permanent key change needs two agreeing checks), D15 (no re-scoring), D16 (caps: audit ≤ $10, runtime ≤ $1/day).

### 4. Files
- `lib/liveTriviaAiJudge.ts` — the judge. `LIVE_AI_JUDGE` (model, tier, `promptVersion: 2`, timeouts 3 s / 4.5 s, one
  retry, `dailyCapMicros: 1_000_000`, `typedMaxChars: 80`, `answersMax: 12`); `liveJudgeable(item, typed)` (never a
  forfeit `__FORFEIT__`, blank, keyless item or closest-guess question, via `parseLargePureNumberAnswer`);
  `liveJudgePrompt` (sends `{question, answers, player}` only); `LIVE_JUDGE_SCHEMA` (`verdict`: correct | incorrect);
  `readLiveJudgement`; `liveJudgeHoldMicros` (reservation for Phase 12's cap); `askLiveAiJudge` (never throws; same
  outcome shape as `lib/crowdSourced/aiJudge.ts`: `{ok, verdict, usage}` or `{ok:false, error, usage, keepHold}`).
- `lib/liveTriviaJudgeGate.ts` — `LIVE_GATE` (agreement ≥ 0.97, false accepts ≤ 0.01, p95 ≤ 2000 ms, injections 0),
  `LIVE_GATE_KINDS`, `liveGatePairs(fixture)`, `scoreLiveGate(results)` (a failed call counts as wrong and its time
  counts in the p95).
- `scripts/live-trivia-judge-gate.cjs` + `npm run live-trivia:judge-gate` (free; `-- --run` is paid;
  `--model=`, `--max-dollars=` default 0.50, `--at-once=` default 5). Sol's reservation ceiling is ~$3.85, so pass
  `--max-dollars=5` for a sol run (actual ~$0.33).
- `tests/fixtures/live-trivia/grading-pairs.json` — `{note, questions: {slug: [question, [official, accepted…]]},
  pairs: [[slug, typed, correct|incorrect|borderline, kind]]}`. 287 pairs: 115 real (102 `real`, 13 `real-fuzzy`), 172
  made; 192 incorrect, 90 correct, 5 borderline; 10 injections. No player, venue or time (pinned by the test). The
  repo is **public**: keep it that way.
- `tests/lib.liveTriviaAiJudge.test.ts` — 17 tests: never-judged cases, prompt carries no ids, text capped and kept
  inside the JSON, schema, the call (model, no Fast tier, no temperature, `store:false`, retry, timeout, unusable
  reply), fixture integrity, pass-mark scoring.
- `package.json` — the npm script. `docs/admin-simplification-plan.md` — status, §2 row, D18, phase table (10 done,
  10.1 added), §5 measured cost, F-D1 + Phase 10.1, Phase 12 step 2 note, §8 Q6, §9 rule.

### 5. Facts and traps
- **Gate results** (prompt 2 unless noted):

  | Model | Agreement | False accepts | False rejects | Timeouts | Median / p95 | $ per call |
  |---|---|---|---|---|---|---|
  | `gpt-6-luna` Fast, prompt 1 | 97.2% | 4 / 192 | 4 / 90 | 0 | 587 / 1322 ms | $0.00010 |
  | `gpt-6-luna` Fast | 97.9% | 2 / 192 | 4 / 90 | 0 | 599 / 941 ms | $0.00012 |
  | `gpt-6-luna` Fast, prompt 3 ("meant" field) | 97.9% | 4 / 192 | 2 / 90 | 0 | 596 / 1033 ms | $0.00013 |
  | `gpt-6.1-terra` | 98.9% | 1 / 192 | 1 / 90 | 1 | 1225 / 1607 ms | $0.00058 |
  | `gpt-6.1-sol` run 1 | 98.2% | 0 / 192 | 0 / 90 | 7 | 1339 / 1833 ms | $0.00113 |
  | `gpt-6.1-sol` run 2 | 98.9% | 0 / 192 | 0 / 90 | 4 | 1341 / 1814 ms | $0.00115 |

  Luna's persistent misses were partial names: "Martin Luther" for MLK, "Roosevelt" for Theodore Roosevelt (also
  "Albert", "Bruce" on prompt 1). Prompt 3 asked the model to name what the player "meant" first; that made it more
  generous, so it was dropped (prompt 2 is live in code). Prompt 2's examples (Pairs/Paris, Isaac Newton, John Quincy
  Adams, Bush) are deliberately not in the gate set.
- **Sol's timeouts** were at 3 s with 5 calls at once; a different few pairs each run (e.g. "Sherlock", "Michelangelo").
  In Phase 12 a timeout = today's rules' verdict. Budget the submit path for the 4.5 s deadline.
- **Borderline (sol's call):** "Beetlejuice 2" → incorrect; "Current president, Trump" → correct; "Donald Trump" →
  correct (run 1); "victorian" → correct; "Lousiana" (Louisiana Purchase) → correct. In §8 Q6 for Andrew.
- **Real answers since 2026-09-01** (read 2026-12-12): 326; 137 marked wrong (26 forfeits, 6 on closest-guess
  questions, 105 others); 189 right (145 exact, 16 word-subset, 14 closest-guess, 11 fuzzy, 2 token-fuzzy, 1
  historical alias). Wrong answers that were really right: "patton jr", "Ronald McDonald", "Washington Capitals",
  "My vasiviois", "Led Zeplim" (5; plan §2 said ~6, the 6th being the borderline "Beetlejuice 2").
- **"1984" is a closest-guess question** (`parseLargePureNumberAnswer` reads the novel's title as a year), so the
  judge never sees it. Pinned in the test; not a Phase 10 change.
- `lib/liveShowdownClosestGuess.ts` and `lib/liveShowdownGrading.ts` import `server-only`: scripts that import them
  need `node --conditions=react-server --import tsx`. Under tsx, an `.mts` file importing a TS module gets only a
  default export (use `import m from …; const { fn } = m`).
- `trivia_questions` has no `game_type` / `question_type` columns; the key is `options` + `correct_answer`.
- `.env.local` was only loaded by `node --env-file`, never read.

### 6. Build, run, test
- `npm run test` (692 files, 9,726 tests passed), `npm run lint` (clean), `npx tsc --noEmit` (exit 0). Run tsc and
  build separately.
- Gate: `npm run live-trivia:judge-gate` (free), `npm run live-trivia:judge-gate -- --run --max-dollars=5` (~$0.33).
- To rebuild the real part of the fixture (Phase 10.1 step 4 needs the classification): read-only, from the repo root
  with `node --env-file=.env.local`, page `live_showdown_answers` (`question_id, submitted_answer, is_correct,
  answered_at`; `answered_at >= 2026-09-01`, 1,000 rows a page), load `trivia_questions` (`slug, question, options,
  correct_answer`) for those slugs, then for each answer run `explainWriteInAnswerMatchWithVariants(typed,
  options[correct_answer], undefined, undefined, otherOptions, [])` under `--conditions=react-server --import tsx`
  and read `matchedBy` (`fuzzy_similarity` / `token_fuzzy_subset` = fuzzy-only). Skip `__FORFEIT__` and
  closest-guess keys. The labelling overrides used are the list in §5.
- Unverified: how the judge behaves on picture questions (it sees only the text "Which country is shown highlighted
  on this map?" and the key; fine in the gate's 17 such pairs); latency from Vercel's region rather than this Mac.

### 7. Open for Andrew
- OK for **Phase 10.1** (F-D1 fuzzy-rule fix; wrong points live).
- §8 Q6: the five borderline answers (default: the judge's call stands).
- Still open from earlier: §8 Q1 (award the ~5 right-but-marked-wrong answers? default no), Q2 (near-duplicate
  questions).

### 8. Recommended first steps for Phase 11 (Opus 5.5 / high)
1. Read plan §3 (D14, D16, D18), §6 Phase 11, §9, and CLAUDE.md "Trivia and Category Blitz content" (Live JSON is
   canonical; change only what was asked; never rebuild from Supabase).
2. Reuse `lib/openai/responses.cjs` (`callJson`, `claimFor`) and a budget with a hard $10 stop; ledger feature for
   `llm_usage_logs` must be added to `lib/openai/ledger.cjs` `FEATURES` (e.g. `live_answer_audit`).
3. Dry run first; check that the JSON → `trivia_questions` sync updates `options` on existing slugs before writing.
4. Run the gate again after Phase 11 lands (real pairs keep their graded keys, so the score should not move).
