# Crowd Sourced: Phase 3 handoff (done, 2026-11-30)

## For Andrew

The game's rules now exist as code and play correctly in 10,300 simulated games. Nothing is live or pushed. No page,
database or setting changed, and it costs nothing to run.

Two things need you:
1. **Questions.** The old Family Feud questions weren't used: they're the show's own content, and the game would be a copy
   of it. There are 40 new, plainer ones in `docs/crowd-sourced-question-candidates.md`. Say which to keep and which of
   the current `cs-` ones to drop.
2. **Scoring.** Games are too often settled before Closing Time. Proposal in §5 below; say yes or no. Nothing changed.

## For the next agent

### 1. Next: Phase 2, then Phase 4
Phase 2 (content pipeline, Sonnet 5.5 / medium) was skipped, not done; plan §11 is still right. Phase 4 (database, live
sync, API; Opus 5.5 / high) needs both 2 and 3. Out of scope for Phase 2: database, UI, survey answers (never, D9).
Build `Board` objects to `lib/crowdSourced/types.ts` and accept a board only if `isPlayableBoard` would. `sources` is
extra; the engine ignores it.

### 2. Starting state
Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`: Phase 0 commit `3b4be6e6`, then this phase's
commit. Neither pushed; no PR (Batch A pushes once, after CR1). No migration, env var, flag, deploy or data change.
The main checkout holds stale, untracked copies of the plan and CSV (Phase 0 handoff §2). Leave them.

### 3. Decisions
Plan §2: D24 (questions) and D25 (the details §5 didn't settle). The Family Feud request was declined in this session:
don't import, reword or "temporarily" use that show's questions or answers. Tests use made-up content only.

### 4. Files (all new)
- `lib/crowdSourced/rules.ts`: every number. `types.ts`: `Board`, `GameState`, `GameEvent`, `Effect`, `RejectReason`.
- `engine.ts`: `createGame`, `reduce(state, event, nowMs)`, `phaseKey`, `turnKey`, `cleanAnswerText`, `isOver`.
- `scoring.ts`: `boardAnswers` (top seven, ordered), `boardPoints`, `isPlayableBoard`. `selectBoards.ts`: `selectBoards`.
- `suggestions.ts`: `addSuggestion`, `suggestionsFor`; a log stored beside the game. `random.ts`: seeded generator.
- `view.ts`: `publicView` (same for everyone, safe to broadcast) and `seatView` (one player only). The only builders.
- Tests: `tests/lib.crowdSourced.{engine,boards,simulation}.test.ts`, `tests/crowd-sourced-originality-contract.test.ts`,
  `tests/helpers/crowdSourcedSim.ts`.
- `docs/crowd-sourced-question-candidates.md`. The CSV and `crowd-sourced-questions.md` are unchanged.

### 5. Findings
**Simulation** (8,000 ordinary games, 1–5 a side, guessed hit rates and pace): median 14.4 minutes (10th–90th percentile
12.8–16.1). Closing Time decided 6.5%. Comebacks 6.5%. Blowouts (winner has at least double) 41%. Ties under 0.1%. The plan
says to propose new multipliers below 10%. Tried, 3,000 games each, with players of mixed skill:

| Boards | Closing Time | Decided | Blowouts | Within 20% |
|---|---|---|---|---|
| 1 1 2 2 3 | ×2 (now) | 6.2% | 42.7% | 19.5% |
| 1 1 2 2 3 | ×4 | 12.0% | 33.7% | 23.4% |
| **1 1 1 2 2** | **×3 (proposed)** | 12.0% | 33.0% | 25.3% |
| 1 1 1 2 2 | ×4 | 15.3% | 29.2% | 26.8% |

With equal skill the proposal gives 12.7% and 30.1%. These come from guesses, so Phase 12 must re-measure. If Andrew says
yes: change `rules.ts`, the numbers test in the originality contract, the score expectations in the engine test, §5, and
tutorial card 6 ("doubled" becomes "tripled"). Reprint the numbers with
`CROWD_SOURCED_SIM_REPORT=1 npx vitest run tests/lib.crowdSourced.simulation.test.ts`.

**For Phase 4 (contract with the engine)**
- Pass `seen` (latest heartbeat per seat) on **every** event. Heartbeats alone return `no_change` and aren't kept in the
  state, so without `seen` people go "away" after 45 s.
- When `reduce` returns a `reason`, commit nothing. Otherwise `version` is exactly one higher: compare-and-swap on it.
- `submit` and `deadline` must echo `phaseKey(state)`; suggestions must echo `turnKey`. On a lost compare-and-swap,
  reload and call `reduce` again with the same event; the keys make that safe.
- `deadline` is `not_due` until 750 ms after `deadlineAt` in the answering phases. Phones should ask then, not at zero.
- A `judge` effect means: after the commit, judge every submission and send ONE `verdict` event with all of them.
- After 6 s in `judging`, send `deadline` with `fallback` (local matches). Anything missing counts as a degraded "no".
- `verdict.kind: "none"` takes `degraded: true` when the AI was capped or down.
- `start` takes the result of `selectBoards`. Build `lastSeenAt` from every seat's history; count the tiebreaker as seen
  only if `closing.index` reached it. `selectBoards` returns null under eight playable boards.
- The state holds hidden answers, the seed and typed text: never send it. Wrap suggestions in the blocklist (Phase 5)
  before `addSuggestion`.
- Seats hold no name, user or venue. Keep those in the seats table, keyed by seat id. Seat ids reach every phone, so they
  must not be user ids. Leaving in the lobby removes the seat; leaving mid-game keeps it, and `join` with the same id
  returns to it (the server must check it's the same person).
- The `presence` event is also the stale sweep: it abandons a game nobody is in, and a lobby untouched for 10 minutes
  (our number; §5 didn't give one). `presence` with `acted` un-skips a player who suggested.

**Traps**
- `payPot`'s `if (b.paid) return` can't be reached twice by any path; it's a second lock. Keep it.
- A forfeit mid-board pays no pot and reveals nothing. `boardsFinished` is there for D18's "at least one board" rule.
- There is no per-player "ready" event: in the approved mockups "ready" only means the host can start.
- The originality contract scans only Crowd Sourced folders. Add each new folder to `OURS`. It bans "steal" and "strike"
  even in comments, and digits 3 and up in `engine.ts`, `view.ts` and `suggestions.ts`.
- The worktree has no `node_modules` of its own; see Phase 0 handoff §6 for the `server-only` link it needs.

### 6. Verified / not verified
- `npm run test`: 624 files, 8,219 passed, 13 skipped. `npm run lint` and `npx tsc --noEmit` pass. One test file then
  got a type-only fix, after which the four Crowd Sourced files passed again (130 tests, about 6 s) and `tsc` was clean.
- Simulation: 8,000 ordinary games, 2,000 with people leaving and dropping, crashed judges and repeated events, and 300
  with every seat's view checked after every event. In the first two sets the public view is checked every
  25th event, and every seat's view at the end.
- Mutation check: the engine, scoring, selection, view and suggestions were broken on purpose about 55 ways. Survivors led
  to two new tests and the removal of redundant code; what's left uncaught is the second lock above.
- Driven from a separate process, saving and reloading the state as JSON between every event: a full game, no rejections.
- Not done: no browser check (`/verify` needs a page; Phase 7 has the first). Real pace and hit rates are unknown. Boards
  of every size were simulated, but no real board exists yet.

### 7. Open for Andrew
Plan §10: game nights, counsel (optional), scoring (3), questions (4).

### 8. First steps for Phase 2
Read `SYSTEM_CONTEXT.md`, plan §6 and §11 Phase 2, and this note. If Andrew has picked questions, append them to the CSV and
`docs/crowd-sourced-questions.md` from `cs-201`; never renumber. Then build `scripts/crowd-sourced-build-boards.cjs`.
