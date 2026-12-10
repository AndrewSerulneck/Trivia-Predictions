# Crowd Sourced: CR1 handoff (cleanup of typed text, then code review of Phases 2–11; done 2026-11-30)

## For Andrew

**The review found three ways to get points that weren't earned.** The game is off, so nobody has been affected.

1. **Everyone leaves a game, and the next day whoever opens the page first wins it** (20 points). (F1)
2. **The bar's Wi-Fi drops for about a minute: the first phone back wins**, and the other team is out. (F2)
3. **Two friends can farm points all evening.** A pair is paid once a day, but if a third phone joins the lobby and leaves
   right after Start, they're paid again (up to the daily limit). (F5)

Also worth fixing before launch:

4. With ten people locking in at the last second, up to four answers sent in time are lost on a slow connection. (F3, F4)
5. Someone who knows how to fake a request can make the other team's answer score 0. (F7)
6. The list of forbidden words is easy to get around (`f@ggot`, letters with spaces). (F8)
7. Small: points that fail to save are never retried later (F6); leaving can be refused to a phone that sent too much (F9);
   "Reconnecting" can stay on screen too long (F10).

Nobody found a way to see hidden answers, fake messages, be paid twice, or talk the AI into a wrong answer.

**The cleanup you asked for is done.** An hourly job that already runs now erases what players typed a day after a game, at
every bar, even if nobody plays there again or the game is switched off. It adds 720 tiny database calls a month (no new
scheduled job). The privacy page says "within two days". Its database change is live and checked; the rest goes live when
this branch does. Nothing is pushed.

**Needs you:** say go for CR1.1–CR1.4. They include two choices; the recommendation is used unless you say otherwise: a game
nobody has touched for two minutes is called off and pays nobody, and a player counts as a new opponent only if they
answered at least once. Worth knowing: answers the AI checked are kept for good, with nothing linking them to a player. The
privacy page already says so.

## For the next agent

### 1. Next: CR1.1, timing (Opus 5.5 / high). Needs Andrew's OK
Plan §11 "CR1.1" is the whole specification. Out of scope: CR1.2–CR1.4's findings, scoring (D27), questions (D24, D26). While
waiting: Phase 13 (Opus 5.5 / high) needs only Phase 11, but build 13 and 14 together and don't merge 13 alone.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. On top of `c0196695` (Phase 11): `a4aea46e` (cleanup)
  and one docs commit (this review). Not pushed; no PR. Batch A pushes once, after CR1.1–CR1.4.
- `origin/main` has PR #72 (`0c435fc8`), which this branch lacks. The main checkout holds Andrew's uncommitted edits
  (`CLAUDE.md`, `AGENTS.md`, `.claude/settings.json`) and stale copies of this plan and the CSV: use the worktree's.
- **Applied to production 2026-11-30** (dry run listed only it): `20261130235000_crowd_sourced_cleanup.sql`. Checked by
  reading: `service_role` alone can execute it, `search_path` set, 0 games, nothing to close. Undo: a new migration dropping
  `crowd_sourced_cleanup()`; nothing else depends on it, and the code logs `migration-missing` and carries on.
- No production data written, no env var, flag, deploy or paid call.

### 3. Decisions
- D68 (Andrew, 2026-11-30): build the cleanup. It rides on `signup-sweep` because `vercel.json` is off-limits and a
  second cron would cost more. It is not behind the switch, because typed text must go even if the game is turned off.
- No CR1 finding was fixed, by CLAUDE.md's rule, except the stale comment F12.
- F11 gets no phase: freeing lobby seats would push out people whose phone locked while waiting.

### 4. Files
- `supabase/migrations/20261130235000_crowd_sourced_cleanup.sql`: `crowd_sourced_cleanup()` → `{closed, erased}`.
- `lib/crowdSourced/server/cleanup.ts`: `cleanUpGames()`, never throws.
- `app/api/cron/signup-sweep/route.ts`: calls it first; `?dryRun=1` skips it. `app/privacy/page.tsx`: one sentence.
- Tests: `scripts/test-crowd-sourced-sql.cjs`, `tests/api.cron.signup-sweep.test.ts`,
  `tests/crowd-sourced-server-contract.test.ts`, `tests/crowd-sourced-wiring-contract.test.ts`.
- Docs: the plan (§2 D68, §3, §7, §8, §10, §11, Standing rules), `SYSTEM_CONTEXT.md` §4,
  `docs/crowd-sourced-plan_CR1_PROBES.md` (the tests that proved the findings; delete after CR1.4).

### 5. Facts and traps
- `refreshPresence` runs before every event, so `endIfDeserted` decides before the event does. Both F1 and F2 live there.
- `GET /api/crowd-sourced/lobbies` never closes anything (only opening and joining call `tidy`), so a dead game is offered
  as "yours" until someone's `advance` reaches the engine.
- The API test world (`tests/helpers/crowdSourcedServer.ts`) runs the real SQL in PGlite with its own clock
  (`advanceClock`, `passTime`). Wrapping `fakeAdmin.rpc` with a delay gives network latency; real time, not the fake clock,
  decides how commits interleave.
- `crowd_sourced_create` still erases at its own bar; left alone.
- `pay_crowd_sourced_points` reads the summary, so a game can still be paid after its text is erased (CR1.2).
- A dev server in this worktree needs `npx next dev --webpack -p <port>` from the worktree's root: `node_modules` is found in
  the parent checkout, which Turbopack refuses. There is no `.env.local` here, on purpose.
- The SQL test deletes venue `v1` and some users before its end; the cleanup section uses venue `v9`, users 501–504.

### 6. Verified / not verified
- 2026-11-30: `npm run test && npm run lint && npx tsc --noEmit`, `npm run test:crowd-sourced-sql`,
  `npm run test:account-deletion-sql`: all pass (640 files, 8,691 passed, 13 skipped).
- The cleanup migration broken on purpose 13 ways: all caught, after adding a test for one.
- A dev server against a fake database: no secret → 401; `?dryRun=1` → cleanup not called; normal → called first, summary
  in the answer and the log; the privacy page shows the new sentence with the flag on.
- F1–F9 and F11 were made to happen; F10 was read, not run.
- **Not verified:** the hourly call on production (starts with the deploy), real network timing for F3 (measured with an
  artificial delay in one process), real phones.

### 7. Open questions
For Andrew: OK to do CR1.1–CR1.4? Still open from before, not blocking: one new player learning from the cards, survey answers.

### 8. First steps
`cd .claude/worktrees/crowd-sourced`, run the commands in §6, read the plan's §11 "CR1.1" and "Standing rules" and the probes
file. Write the must-fail tests first. Commit locally; don't push.
