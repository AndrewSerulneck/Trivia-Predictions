# Crowd Sourced: Phase 5 handoff (answer judge built 2026-11-30; migration not applied, gate not run)

## For Andrew

**Done today**
- The two database changes you approved are live, and every live channel check passed: players can only listen, they
  can't send, and the other team can't hear your team's ideas. The new tables are closed to browsers and empty.
- The answer judge is built. It tries the board's own words, then past verdicts, then obvious typos, and only then asks
  OpenAI. It can't spend more than $2 a day, and the AI can be switched off. Players see nothing yet: the game is off,
  and none of this code is pushed or deployed.
- The privacy page text now names OpenAI (goes live when the game's code does).

**Needs you**
1. **OK to add Phase 5's database change?** Two new tables and three functions; it also adds one cost line a day to the
   existing AI cost log.
2. **OK to run the grading test?** 262 real OpenAI calls, about $0.02, never over $0.10. The judge must pass it before
   launch.
3. **Is this fair?** A more specific answer counts ("cheeseburger" for "A burger"). A vaguer one doesn't ("food" for
   "The fries"), and neither does guessing two things at once.
4. The privacy page says Anthropic judges Category Blitz answers. I only found Anthropic screening usernames. I left it;
   say if you want it corrected.

## For the next agent

### 1. Next: Phase 7, game screens (Opus 5.5 / high)
Plan §11 Phase 7, Phase 6 handoff §5 and Phase 4 handoff §5. Needs nothing from Andrew; the migration and gate can wait.
Out of scope: animation and sound (8), tutorial and rules (9), points (10), Venue Home wiring (11), survey answers
(never, D9), questions and scoring (D26, D27). The gate must pass before Phase 12.

### 2. Starting state
- Work from `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`: Phase 5 (`b2c245a3` and this note) is
  merged into it by fast-forward on top of Phase 6's `61ceec5b`, so the Phase 6 handoff's merge step is done. Phase 5
  was built in the second worktree `.claude/worktrees/crowd-sourced-judge` (branch `feat/crowd-sourced-judge`), which is
  no longer needed. Not pushed; no PR (Batch A pushes once, after CR1). `origin/main` has PR #72 (basketball labels),
  which this branch lacks.
- **Applied to production 2026-11-30, with Andrew's OK:** `20261130132017_crowd_sourced_games.sql` and
  `20261130132019_crowd_sourced_realtime.sql` (`supabase db push`; those two were the only pending ones).
  `scripts/test-crowd-sourced-channels.cjs`: all 10 checks passed. A read-only check: the browser (`anon`) key gets
  `42501` on the three tables and on two functions; the three tables have 0 rows.
- **Not applied:** `20261130145805_crowd_sourced_verdicts.sql`. Nothing else was written: no data, env var, flag or
  deploy.
- The Supabase CLI is signed in. The Phase 5 worktree is linked (`supabase link`); other worktrees may not be.
- No paid OpenAI call has been made.

### 3. Decisions
Plan §2: D33–D38. Andrew answered one thing: yes to the two Phase 4 migrations. He has not approved Phase 5's migration
or the paid gate run.

### 4. Files
- `lib/crowdSourced/judge.ts`: `judgeSubmissions(board, judging, deps)` (word list → exact → stored → typo → AI → no),
  `localVerdict` / `localVerdicts` (crash fallback, no I/O), `boardHash`, the `JudgeDeps` and `JudgeMemory` interfaces.
- `lib/crowdSourced/aiJudge.ts`: `AI_JUDGE` (model, timeouts, cap, `promptVersion`), prompt, schema, `askAiJudge`.
- `lib/crowdSourced/server/judging.ts`: `judgeDeps()`, the only place the database, the key and the switch meet the
  judge. `server/store.ts`: `judgeMemory`. `server/service.ts` passes `judgeDeps()`. `flags.ts`:
  `isCrowdSourcedAiJudgeOff`.
- `lib/crowdSourced/judgeGate.ts` (pass marks and scoring), `scripts/crowd-sourced-judge-gate.cjs`,
  `tests/fixtures/crowd-sourced/judge-pairs.json` (300 pairs, 20 injections, on 15 invented boards; never publish them).
- `supabase/migrations/20261130145805_crowd_sourced_verdicts.sql`: tables `crowd_sourced_verdicts` and
  `crowd_sourced_ai_days`; functions `crowd_sourced_verdicts_find`, `crowd_sourced_ai_claim`,
  `crowd_sourced_ai_settle`.
- `lib/text/answerMatching.ts`: number words and edit distance, moved unchanged out of `lib/liveShowdownGrading.ts`.
- `lib/crowdSourced/content/normalize.ts`: new `foldAnswer`; `normalizeAnswer` behaves as before.
- Also changed: `lib/llmCostTracker.ts` (feature `crowd_sourced_judge`), `app/privacy/page.tsx`, `lib/legalInfo.ts`
  (date), `package.json` (`crowd-sourced:judge-gate`), `scripts/test-crowd-sourced-sql.cjs`, the API test and both
  contract tests; new `tests/lib.crowdSourced.judge.test.ts`.

### 5. Facts and traps
- A "no" the AI didn't check is `{ kind: "none", degraded: true }`: AI off, no key, cap reached, failure, missing
  migration, or a crashed judge. In a turn or the Swing that gives one retry (`view.board.retry === "unavailable"`).
  Phase 7 shows it.
- **Until the migration is applied, nothing is sent to OpenAI** (no cap, so no call): every unmatched answer is
  degraded, and the logs say `migration-missing`.
- Production already has `OPENAI_API_KEY` (Vercel, Production and Preview), so once the migration is applied and the game
  is on, calls are paid. `CROWD_SOURCED_AI_JUDGE_OFF=true` stops them (redeploy needed).
- The typo rule compares folded words, never `normalizeAnswer` keys: singularizing turns "diary" into "diarie", long
  enough to swap into "dairy". A test caught it.
- Raise `AI_JUDGE.promptVersion` with any prompt change, or old stored verdicts are reused. The model is in the hash too.
- The first stored verdict wins. To correct one, update its row (a stored verdict beats the typo rule, not an exact
  match). There is no admin screen yet; Phase 12 expects a verdict list.
- A timeout keeps its money set aside (it may have been billed), so an OpenAI outage uses up the cap faster than the
  cost log shows.
- `llm_usage_logs` gets one row a day per model with `metadata.calls`; the admin cost page already counts it.
- `npm run test:account-deletion-sql` fails: its script line in `package.json` points at a missing `../tmp/…` folder.
  Run `node scripts/test-player-account-deletion.cjs`. Not fixed here (not this game's).
- The verify skill's dev-server steps write to the shared production database. Use a local stand-in instead.
- `.claude/hooks` blocks a shell command whose text looks like a redirect onto the env file, even inside a heredoc. Write
  such documents with the file tool.
- The shell can reset to the main checkout (another branch). Check `pwd` first.

### 6. Verified / not verified
- 2026-11-30: `npm run test` 631 files, 8,420 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` clean;
  `npm run test:crowd-sourced-sql` and the account deletion script passed.
- Broken on purpose 27 ways (matching, cap, cost log, grants, gate scoring). All caught, after adding two cases.
- Real HTTP: `next dev` in a scratch copy with no env file, the real SQL on PGlite, and a stand-in for OpenAI. Seen:
  exact, typo, AI match, miss, unsafe (hidden from the rival), a stored verdict reused, one cost row, the privacy text.
  That server logged `Can't resolve './lib/textSizeFloor'` from `tailwind.config.ts` although the file was there; pages
  still answered, and nothing in this phase touches it. Not investigated.
- Dry run of the gate: 38 of 300 pairs settle without AI, none wrongly; cost ceiling $0.099.
- **Not verified:** any real OpenAI reply (accuracy, speed, cost, and that it accepts this schema), the new migration on
  production, Supabase answering these three calls, a production build, real phones.
- The 300 labels are the agent's own judgment under D33. Read any disagreement before blaming the model.

### 7. Waiting on Andrew
The migration, then the gate (plan §10 question 3). With his OK, from a linked checkout:
1. `supabase migration list` (only `20261130145805` should be pending), then `supabase db push`.
2. From the worktree: `node --env-file=../../../.env.local --import tsx scripts/crowd-sourced-judge-gate.cjs --run`.
3. If it fails, read each wrong pair. Then either fix the prompt (raise `promptVersion`) or test `--model=gpt-5-mini`
   and report the cost difference before switching (plan §11 Phase 5 step 6). The gate gives another model 512 output
   tokens; a switch must raise `maxOutputTokens` in `AI_JUDGE` to match.

### 8. First steps
Phase 7: run the three commands, then follow the Phase 6 handoff §8 (its merge is already done).
