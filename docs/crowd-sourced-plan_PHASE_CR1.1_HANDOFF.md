# Crowd Sourced: CR1.1 handoff (abandoned games, Wi-Fi drops, last-second answers; done 2026-12-01)

## For Andrew

Fixed. The game is still off, and nothing is pushed or live.

1. **Everyone walks away:** after two minutes of nobody, the game is called off and pays nobody, whoever comes back first.
2. **The bar's Wi-Fi drops:** when the first phone is back, everyone missing gets 20 seconds to return before they count as
   gone. A team that pressed Leave still loses.
3. **Last-second answers:** ten people locking in at the buzzer all count. The wait after the buzzer is up to 1.75 s longer,
   only when somebody didn't answer.
4. A slow save no longer shortens the time the answer check has.

**One rare case is left (F13).** If the Wi-Fi drops for about 25–35 seconds right at the start of a question, the first
phone back can still win: about 1 in 100 such drops with one player a side, fewer with more. CR1.5 fixes it, at a cost: when
a team really has shut its phones, the others wait up to one question longer for the win.

**Needs you:** OK for CR1.2–CR1.5. CR1.2 is the last of the three ways to get unearned points.

## For the next agent

### 1. Next: CR1.2, points (Opus 5.5 / high). Needs Andrew's OK
Plan §11 "CR1.2" is the specification (F5, F6). It adds a migration. Andrew's OK so far covers **CR1.1 only**. Out of scope:
CR1.3–CR1.5, scoring (D27), questions (D24, D26).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`, one commit on top of `6b9f2bc1` (CR1). Nothing pushed, no
  PR. Batch A pushes once, after the CR1 fixes.
- No migration, production data, env var, flag, deploy or paid call in this phase. All seven migrations were already applied.
- `origin/main` is ahead by two commits (PR #72). The main checkout has Andrew's uncommitted edits and stale copies of the plan.
- **Another session is building Phase 14** in `.claude/worktrees/crowd-sourced-prize` (`feat/crowd-sourced-prize`, from `6b9f2bc1`). It said
  it won't edit `engine.ts`, `rules.ts`, `seat.ts` or `server/service.ts`. It has questions for whoever does Phase 13 (table and
  flag names); nobody has answered them.

### 3. Decisions (plan D69)
- Andrew OK'd CR1.1, including "nobody for two minutes: called off, pays nobody".
- **Departures from the CR1.1 specification:** (a) `unattendedAfterMs` is 5 s, counted after the phase's own grace, not 15 s: 15 s left
  up to 5% of 25–40 s drops wrong. (b) A level Tip-Off is decided by `receivedAt`; it was decided by which commit landed first.
  (c) A retry's clock runs from when the answer arrived, so slow saving doesn't cost the player time (that is how it worked before).
- A lone phone slower than 5 s to ask gives the missing side the 20 s again each time. Harmless: it only delays a forfeit.

### 4. Files
- `lib/crowdSourced/rules.ts`: four new numbers, and `endGraceMs(phase)`, the one home for "how long after the buzzer may a
  phase end" (engine and phones both use it).
- `lib/crowdSourced/engine.ts`: `reduce` (called off when 120 s overdue, before anything else), `welcomeBack` (the 20 s),
  `overdueMs`, `heardAt`, `submit` (`receivedAtMs`), `askJudge`, `finishTipOff`, `deadline`.
- `lib/crowdSourced/seat.ts` `dueAt`; `types.ts` (`receivedAtMs` on submit).
- `lib/crowdSourced/server/service.ts`: `apply` and `suggest` retry for `CAS_LIMIT_MS` (4 s) rather than 16 tries, `casExhausted` logs
  one line; `apply` always passes the engine the fresh clock; `act` adds `receivedAtMs` after the player's own fields.
- Tests: `tests/api.crowd-sourced.test.ts` ("nobody wins…", "the buzzer"), `tests/lib.crowdSourced.engine.test.ts` ("a game
  nobody was there to move on", clock section), `…client.test.ts`, `…simulation.test.ts`, the two flow tests, the
  originality contract (pins the numbers). Helpers: `world.latencyMs` (one way, real time), `Game.playOn(ms)` (time passes with
  somebody there, unlike `wait`), `playThroughCutOff(seed, teamSize, ms)`.

### 5. Facts and traps
- **Tests that jump the clock:** `advanceClock(20_000)` in a running game now means "nobody was there", which gives the
  missing 20 s. Move to `dueAt(view)` instead, as the changed tests do. Over 120 s past the deadline the game is called off.
- A loop that ends phases at `deadlineAt + submitGraceMs` hangs: Tip-Off and Closing Time end at `+ collectGraceMs`. Use `endGraceMs`.
- During a bar-wide drop, somebody on mobile data who opens or joins another lobby at the bar closes the game (`tidy` sees
  nobody back). Nobody is paid. Left as it is.
- Shell in a worktree session refuses commands that `cd` elsewhere or use long heredocs: put scripts in the scratchpad.
- `_PROBES.md`: A, B, G and `burst.test.ts` are real tests now. Delete the file after CR1.4, as planned.

### 6. Verified / not verified
Before: 10 of the new API tests failed on the old code. Run: `npm run test && npm run lint && npx tsc --noEmit`,
`npm run test:crowd-sourced-sql`, `npm run test:account-deletion-sql`: all pass (640 files, 8,727
passed, 13 skipped). The first of two full runs had one failure, a 5 s timeout in `tests/scripts.speed-trivia-approved-only.test.ts`
(unrelated; the machine was busy): it passes alone and in the second run.

Bar-wide drop, 400 simulated games a row (five-second spread of phones coming back), games wrongly forfeited:

| Drop | 1v1 before | 1v1 now | 3v3 before | 3v3 now |
|---|---|---|---|---|
| 25 s | 31 | 2 | 0 | 0 |
| 30 s | 123 | 8 | 9 | 0 |
| 40 s | 319 | 0 | 200 | 0 |
| 45, 50, 60, 90 s | 400 | 0 | 400 | 0 |

Ten phones at the buzzer, five runs each (round trip to the database, when they sent):

| Round trip | Sent | Counted before | Counted now | Commits before → now | Tenth saved, after the buzzer |
|---|---|---|---|---|---|
| 40 ms | 300 ms before / at 0 | 9–10 / 9–10 | 10 / 10 | 35–39 → 40–48 | 0.4–0.9 s |
| 80 ms | 300 ms before / at 0 | 6–10 / 6–9 | 10 / 10 | 36–44 → 45–56 | 1.3–2.1 s |
| 160 ms | 300 ms before / at 0 | not rerun (CR1: 6) | 8–10 / 9–10 | – → 56–59 | 3.2–3.8 s |

- **Cost:** about 10 more load-and-commit pairs at a ten-phone buzzer, at most four a game; nothing extra in smaller games or when
  answers are spread out. No new poll, request or job.
- **At 160 ms one or two answers can still be lost.** Vercel and the database should be far closer than that; Phase 12 measures
  it. If not, the fix is an append-only answers table (a migration), not a longer wait.
- Mutation check: the new code broken on purpose 31 ways. 28 caught at first; three tests were added for the rest, and
  those three are now caught.
- Simulated games: median 13.8 minutes (p10 12.3, p90 15.5), 2,000 messy games all end.
- **In a browser** (`next dev --webpack`, Chromium, 390 px, the real routes over HTTP, PGlite behind a fake Supabase URL, no production
  data; Realtime was not there, so the phones polled): a 50 s cut-off of both phones → still playing after the first came
  back and after the second; a game left for 20 h → "That game is over.", abandoned, no ledger row; ten answers 200 ms before
  Closing Time's buzzer → ten judged in 0.5 s; a made-up `receivedAtMs` ignored.
- **Not verified:** real phones, real network timing, a production log.

### 7. Open questions
For Andrew: OK for CR1.2–CR1.5 (plan §10, item 0)? Still open, not blocking: one new player learning from the cards, survey answers.

### 8. First steps
In the worktree, run the commands in §6, read the plan's §11 "CR1.2", "Standing rules" and the probes file (`api2.test.ts` J and K,
`api.test.ts` D). Write the must-fail tests first. Commit locally; don't push. CR1.5 can go before or after CR1.2.
