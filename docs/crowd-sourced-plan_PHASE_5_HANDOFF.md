# Crowd Sourced: Phase 5 handoff (judge built, migration applied, gate failed; updated 2026-11-30)

## For Andrew

**Done**
- All of Crowd Sourced's database changes are live. Checked without writing anything: the server can use Phase 5's two
  tables and three functions, browsers are refused, and the tables are empty.
- The grading test ran **twice and failed both times**. No trick answer got through. The main problem is speed: some
  answers got no reply from OpenAI within 3 seconds (22 of 262, then 7).
- A few answers were graded wrong each run, mostly slang ("za" for pizza). One crude word spelled with a digit was
  counted as a normal answer on one run.
- Spent: $0.024 reported, at most about $0.04 if every unanswered call was billed.
- Privacy page: the untrue line about Anthropic is gone; one short OpenAI line stays. Goes live with the game's code.
- Database changes your requests need are now applied without asking (`CLAUDE.md` and `AGENTS.md`).

**Live?** The database changes are. No code is pushed or deployed, and the game is off.

**Needs you**
1. **OK to spend up to $1 fixing the grading (Phase 5.1)?** It doesn't block Phase 7; it must pass before launch.
2. Optional: your Claude settings still ask for permission on `supabase db push`. Say if you want that prompt removed.

## For the next agent

### 1. Next
- Phase 7, game screens (Opus 5.5 / high): **another session is building it** in
  `.claude/worktrees/crowd-sourced-screens`, branch `feat/crowd-sourced-screens`, cut from `b37fbd51`. Don't start it
  again. It merges with `feat/crowd-sourced` at its end.
- Phase 5.1 (Sonnet 5.5 / high): plan §11. Waits for Andrew's OK to spend. Out of scope: loosening a pass mark without
  him, tuning the prompt to the test pairs, anything in Phases 7–11.

### 2. Starting state
- `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Not pushed; no PR (Batch A pushes once, after CR1).
  `origin/main` has PR #72 (basketball labels), which this branch lacks. `.claude/worktrees/crowd-sourced-judge` is spare.
- **Applied to production 2026-11-30:** `20261130132017`, `20261130132019` (Phase 4, with Andrew's OK) and
  `20261130145805_crowd_sourced_verdicts.sql` (Phase 5, his yes the same day). `supabase db push` listed only that one.
  To undo it, write a new migration dropping the three functions and two tables; nothing existing was changed.
- This worktree is now linked (`supabase link`).
- No data, env var, flag or deploy changed.

### 3. Decisions
Plan §2, D33–D40. Andrew on 2026-11-30: apply Phase 5's migration; run the grading test (about $0.02, never over $0.10);
the grading rule is fair, tweaks later (D39); "Do we need to say that at all?" about the privacy page (D40); and apply
needed database changes automatically when there are no adverse consequences (now `CLAUDE.md` §Database changes).

### 4. Files changed in this step
- `scripts/crowd-sourced-judge-gate.cjs`: now also prints reply times (median, p90, p95, slowest) and which calls got
  no reply. Pass marks and scoring unchanged.
- `app/privacy/page.tsx`: the paragraph above. `lib/usernameModerator.ts`: comment only.
- `CLAUDE.md`, `AGENTS.md`: the database rule. The same text was also added, **uncommitted**, to those two files in the
  main checkout (branch `feat/fire-tv-vega`), which already held an uncommitted "name the next phase" section.
- The plan: status, D39–D40, row and details for 5.1, §10.

### 5. Gate results
Table and the wrong pairs are in plan §11 Phase 5.1. Both runs: `gpt-6-luna`, 5 at once, 0 injections accepted, false
accepts 1 of 107. The first run's 22 failures were all `openai-network-or-timeout`.

### 6. Facts and traps
- The Phase 5 build's notes still hold: AI off, no key, cap reached, failure or a crashed judge give
  `{ kind: "none", degraded: true }`; `CROWD_SOURCED_AI_JUDGE_OFF=true` stops paid calls (redeploy needed); raise
  `AI_JUDGE.promptVersion` with any prompt change; the first stored verdict wins; a timeout keeps its money set aside;
  the typo rule compares folded words, never `normalizeAnswer` keys.
- The migration is applied and production has `OPENAI_API_KEY`: once the code ships and the game is on, calls are paid.
- The gate prints `at most $0.0990` for luna. For another model that ceiling scales (about 5x for `gpt-5-mini`) and the
  script refuses above `--max-dollars` (default 0.10).
- A scratch copy for `next dev` must exclude `/native` with a leading slash, or `components/native` is lost too.
- `npm run test:account-deletion-sql` fails (its script line points at a missing `../tmp/…` folder); run
  `node scripts/test-player-account-deletion.cjs`. Not this game's.
- `.claude/hooks` blocks a shell command whose text looks like a redirect onto the env file. Listing env setting names
  from a worktree was denied this session; it wasn't needed.

### 7. Run and verify
- Gate, from this worktree: `node --env-file=../../../.env.local --import tsx scripts/crowd-sourced-judge-gate.cjs --run`
  (without `--run` it is free and sends nothing).
- Verified 2026-11-30: `npm run test` 631 files, 8,420 passed, 13 skipped; `npm run lint`; `npx tsc --noEmit`;
  `npm run test:crowd-sourced-sql`; production objects through the REST API (server 200/204, the no-amount claim refused
  with `22023`, browser `42501` everywhere); `/privacy` on a scratch `next dev` with no env file.
- **Not verified:** a verdict stored or a cost row written on production (the game isn't deployed), a production build,
  real phones. The 300 test labels are the agent's judgment under D33.

### 8. Waiting on Andrew
The two items under "Needs you". With a yes to 1, start at plan §11 Phase 5.1 step 1.
