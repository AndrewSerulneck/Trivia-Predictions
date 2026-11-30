# Crowd Sourced: Phase 5.1 handoff (answer judge passes its gate; 2026-11-30)

## For Andrew

**Done**
- Answer grading **passes** its test, two runs in a row: 98.3% and 98.0% right (needs 97%), no trick answer got
  through, and 95 of 100 answers came back in under 0.9 s (needs 2 s). One call of 522 got no reply.
- You chose OpenAI's **Fast tier**: about **$0.004 a game instead of $0.002**. At 100 games a day, about $12 a month
  instead of $6 (estimate; checks per game get measured at the playtest).
- Crude words spelled with digits ("d1ck") are now blocked.
- Claude no longer asks permission before applying a database change. Resetting the database still asks.
- Spent about **$0.20** of the $1.

**Worth knowing**
- One mark has little room: only 1 wrongly counted answer in 107 is allowed, and one test answer ("they bring their
  ex" for "Talking about an ex") is counted every time. Any second slip fails a run. One of four Fast-tier runs did before the
  last fix (a setting that makes grading more consistent); none of the two after it.
- The $2-a-day AI spending limit now covers about 500 ten-player games a day instead of about 1,000. Past it, answers
  are matched without AI until midnight UTC.
- Slang can still be missed ("za" for pizza, "my homie").

**Live?** No. Committed on this machine only; not pushed or deployed. The game is off.

**Needs you:** nothing for this phase.

## For the next agent

### 1. Next
- **Phase 7, game screens (Opus 5.5 / high)** is being built by **another session** in
  `.claude/worktrees/crowd-sourced-screens`, branch `feat/crowd-sourced-screens`, cut from `b37fbd51`. It had
  uncommitted work on 2026-11-30. Don't start it again. It merges with `feat/crowd-sourced` at its end; that merge has
  `f46f6018` and Phase 5.1's commit to take in. 5.1 touched no file that was modified there on 2026-11-30
  (it changed `lib/crowdSourced/aiJudge.ts`, `lib/crowdSourced/content/contentLine.ts`, `lib/openai/responses.*`, the
  gate script, two tests and one test helper, the plan, `.claude/settings.json`). Expect a conflict in the plan if that
  session edited its status line.
- Then Phase 8 (Opus 5.5 / high), which needs 7. Phases 9–11 also need 7.
- Out of scope for later phases: loosening a gate mark without Andrew, tuning the prompt to the gate's pairs.

### 2. Starting state
- `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Not pushed, no PR (Batch A pushes once, after CR1).
  `origin/main` has PR #72 (basketball labels), which this branch lacks.
- No migration, data change, env var, flag or deploy in 5.1. The three Crowd Sourced migrations were applied earlier
  (see the Phase 5 handoff). The grading gate uses no database.
- **Uncommitted in the main checkout** (branch `feat/fire-tv-vega`, not part of this phase's commit):
  `.claude/settings.json` (same permission change as here, so it applies to sessions opened there), plus `CLAUDE.md` and
  `AGENTS.md` from earlier. Also an untracked, **out-of-date** `docs/crowd-sourced-plan.md` there (2026-11-29 text) and
  `data/crowd-sourced/`. The current plan is this branch's.

### 3. Decisions
Plan §2, D41–D43. Andrew on 2026-11-30: yes to spending up to $1 on grading; **use the Fast tier** (asked with the cost:
about $6 → $12 a month at 100 games a day, $59 a month more at 1,000; the alternatives were tuning the Decisions API or
staying on standard); yes to removing the permission prompt for database changes.

### 4. What changed
- `lib/crowdSourced/aiJudge.ts`: `AI_JUDGE.fast: true`; `askAiJudge` sends `fast` and `temperature: 0` for the game's
  model only (a `--model` trial runs on standard); `aiHoldMicros` sets aside at the Fast price. `promptVersion` is
  still 1 (prompt unchanged).
- `lib/openai/responses.cjs` (+ `.d.cts`): `FAST_RATES` (only `gpt-6-luna`); `rateFor`/`priceOf` take `fast`;
  `claimFor` and `callJson` take `fast`; `callJson` takes `temperature`. `fast` sends `service_tier: "priority"` and
  prices the reply as Fast unless OpenAI says it served `"default"`. Other callers are unaffected.
- `lib/crowdSourced/content/contentLine.ts`: `unmasked` reads 0 1 3 4 5 7 as letters (1 as i and as l) in words with
  two or more letters, for the **blocked** list only. The content pipeline uses the same function.
- `scripts/crowd-sourced-judge-gate.cjs`: records every attempt (status, time, `openai-processing-ms`, tier served);
  default `--max-dollars` is 0.25 (the Fast-tier ceiling is $0.197). Scoring and pass marks unchanged.
- Tests: `tests/lib.crowdSourced.judge.test.ts`, `tests/lib.openai-transport.test.ts`, `tests/helpers/openaiReply.ts`
  (`tier`). Each new test was seen failing first.
- `.claude/settings.json`: `Bash(supabase db push *)` moved from `ask` to `allow`; `supabase db reset` still asks.

### 5. Facts and traps
- Every run and its numbers: plan §11 Phase 5.1.
- One run costs about $0.0255 on the Fast tier. The script's `Spent` line is now at the served price.
- A pass is not guaranteed on a re-run (see "Worth knowing"). If a later change fails the gate on false accepts only,
  read which pair slipped before assuming the change caused it. Don't re-run until it passes and report only that.
- A timeout is never retried and keeps its money set aside.
- The Decisions API experiment is not in the repo. What was learned: `POST https://api.openai.com/v1/decisions`, body
  `{ model: "gpt-6-luna", input, questions }` (types `choice`, `predicate`, `score`), reply
  `{ answers, usage }`, input-only billing, median 0.19 s, ~580 input tokens a check; 93.7% agreement, 7 false accepts.
- The AI is live as soon as the code ships and the game is on: production has `OPENAI_API_KEY`.
  `CROWD_SOURCED_AI_JUDGE_OFF=true` stops paid calls (redeploy needed).
- `.claude/hooks` blocks a shell command whose text looks like a redirect onto the env file.

### 6. Run and verify
- Gate, from this worktree: `node --env-file=../../../.env.local --import tsx scripts/crowd-sourced-judge-gate.cjs --run`
  (without `--run` it is free and sends nothing).
- Verified 2026-11-30: `npm run test` 631 files, 8,440 passed, 13 skipped; `npm run lint`; `npx tsc --noEmit`; gate
  runs 10 and 11 on the committed code.
- **Not verified:** a production build; a verdict stored or a cost row written on production (the game isn't deployed);
  real phones. No browser check: 5.1 has no screen. The 300 test labels are the agent's judgment (D33).

### 7. Open questions
None new. Plan §10: game nights, counsel; later, scoring and questions.

### 8. First steps
Nothing remains in 5.1. When Phase 7 is finished, merge the two branches, run `npm run test`, `npm run lint`,
`npx tsc --noEmit`, and update the plan's status line.
