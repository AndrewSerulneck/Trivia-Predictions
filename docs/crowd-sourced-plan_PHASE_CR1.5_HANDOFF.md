# Crowd Sourced — Phase CR1.5 handoff (2026-12-02)

## For Andrew

**What changed:** a team now loses for being absent only after the game has noticed it missing twice. Before, if the bar's
Wi-Fi dropped for about half a minute early in a question, the first phone back could be handed the win (about 1 game in
100 such drops, one player a side). Now that almost never happens: 2 of 12,600 simulated drops of 22–40 seconds (never more
than 1 in 600 in any row), down from 34. The price you OK'd: when a team really has walked out with its phones
shut, the other team waits a little longer for the win: 5 seconds on average, never more than 22.5 seconds.

**Is it live?** No. Committed locally on its own branch, not pushed. The game is still switched off. No database change.

**What's left / needs you:** nothing for CR1.5. CR1.3 is being done in another session.

## For the next agent

### 1. Next phase
CR1.3 (answer ids, word list; Sonnet 5.5 / high) is in progress in another session, on `feat/crowd-sourced`. After that,
batch A (Phases 0–11, 5.1, CR1, CR1.1–CR1.5) is ready for Phase 12, playtest and launch (Sonnet 5.5 / medium), which waits on
40 playable boards (Andrew's survey answers) and Andrew's playtest. Out of scope here: scoring (D27), questions, CR2.x.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-cr15`, branch `feat/crowd-sourced-cr15`, made from `bea1eae6` (CR1.2's code commit as
  carried to `feat/crowd-sourced` by the CR1.3 session), which holds CR1.4 (`42981830`). One commit on top: CR1.5 (code, tests,
  plan, this note). Not pushed, no PR.
- **To bring it into batch A:** in `.claude/worktrees/crowd-sourced` (branch `feat/crowd-sourced`), once CR1.3 is committed there,
  `git merge feat/crowd-sourced-cr15` (or cherry-pick the one commit). Code conflicts are unlikely: CR1.3 touches `engine.ts` near
  `deadline`'s `safe` map and `submit`, CR1.5 only `endIfDeserted` (around line 215). **`docs/crowd-sourced-plan.md` will
  conflict** (the CR1.2 docs commit `8ea1d483` and CR1.3 both edit the status line, the phase table and §10). Resolve by
  keeping both: CR1.5's row says "Done 2026-12-02", F13 says "fixed 2026-12-02", §11 "CR1.5" is "done", §10 item 0 no longer
  asks about CR1.5.
- `node_modules/server-only` in this worktree is a symlink to the main checkout's (ignored by git). `npx next typegen` was run.
- No migration, env var, flag, deploy, paid call or production row.

### 3. Decisions
- "Execute CR1.5" from Andrew, 2026-12-02, is the OK, including its cost (a real forfeit takes up to one question longer).
- Built exactly as plan §11 "CR1.5" step 1, no departures: `wasSeenMissing(d, team)` = every seat of that team in `d.before`
  is `left` or `away`. One team found gone forfeits only if that holds; both teams gone is abandoned at once as before.
- Not added: a minimum time between the two events. The plan's trial numbers were met without it (see §6).

### 4. Files
- `lib/crowdSourced/engine.ts`: new `wasSeenMissing`; `endIfDeserted` returns false for one gone team not yet seen missing.
  The first event that finds it gone still marks its seats `away` in `refreshPresence`, which sets `d.changed`, so that event
  commits and broadcasts; the phone of a player who is really there sees itself away and sends `return`.
- `tests/lib.crowdSourced.simulation.test.ts`: "rarely gives the game to the first phone back after a cut-off of 22–40 s" (600
  seeds × 7 cut-offs × 1–3 a side; at most 2 of 600 a row). Takes about 38 s; timeout 240 s.
- `tests/lib.crowdSourced.engine.test.ts`: two tests changed ("no time is given when the game was never left alone", second
  half; "a phase that may still be answered isn't unattended until that much later") now send a second event before
  expecting the forfeit. New block "a team loses by absence only when it was seen missing twice (CR1.5)": the F13 cut-off,
  still missing → loses on the next event, Leave → loses at once, both gone → abandoned at once, two phones (one away long
  ago, one just missing), and a phone shut for good at 60 moments of a game (extra wait ≤ 33 s).

### 5. Facts and traps
- **A rejected event saves nothing,** including newly noticed `away` seats (`reduce`: `if (reason) return reject(reason)`). So the
  "first sighting" is the first *committed* event that finds the team gone. Deadlines always commit, so this only delays; it
  never stops a forfeit.
- During a running game a plain heartbeat (`advance` when nothing is due) does **not** run the engine; it only touches
  `lastSeenMs` in the database. Away marks are made by deadlines, answers, returns, verdicts and `tidy`'s `presence`.
- `seat.away` turns true only when `now - lastSeenAt > awayAfterMs` (strictly), while `teamIsGone` uses `>=`. A test that waits
  exactly `forfeitAfterMs` with nobody heard sees nobody away. Wait `+ 1`.
- `tidy` (`closeIfDeserted`) with one team gone now needs two visits to close a game; with both gone, still one.
- `howToPlay.ts` ("A team with nobody here for 45 seconds loses") unchanged, as the plan says.

### 6. Verified
- **Must fail first:** with `endIfDeserted` reverted (patch applied in reverse), the new simulation test fails and 4 engine tests
  fail ("no time is given…", the F13 cut-off, two phones, phone shut for good).
- **Cut-off simulation, forfeits of 600** (`CROWD_SOURCED_SIM_REPORT=1`):

  | Cut-off | 22 s | 25 s | 28 s | 30 s | 33 s | 36 s | 40 s |
  |---|---|---|---|---|---|---|---|
  | 1v1 before | 0 | 5 | 8 | 8 | 4 | 0 | 0 |
  | 1v1 now | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
  | 2v2 before | 0 | 0 | 2 | 1 | 2 | 0 | 0 |
  | 2v2 now | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
  | 3v3 before | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
  | 3v3 now | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- **How much later a real walkout wins** (a team's phones shut at 80 moments of a game, 1v1 and 2v2, 160 games, old vs new
  engine; throwaway test, deleted): from the drop to the forfeit, before 38.5–68.5 s (mean 60.2 s), now 38.5–73.25 s (mean
  65.2 s). Extra per game: 0–22.5 s, mean 5.0 s. Within the plan's "one question, 33 s".
- `npm run test`: 640 files passed, 8,747 tests passed, 13 skipped. `npm run lint`: clean. `npx tsc --noEmit`: clean.
  The two flow tests and the API tests needed no change.
- **Not verified:** real phones and real network timing (Phase 12).

### 7. Open questions
None for CR1.5. Still open for Andrew (plan §10): OK for CR1.3 is given (in progress elsewhere); CR2.1–CR2.5 and their two
choices; one new player learning from the cards; survey answers.

### 8. First steps for whoever merges batch A
Merge `feat/crowd-sourced-cr15` into `feat/crowd-sourced` after CR1.3 commits (§2), resolve the plan's docs conflict, then run
`npm run test && npm run lint && npx tsc --noEmit`. Batch A's push/PR/CI/merge happens once, at the end of the batch
(CLAUDE.md §Batch pushes).

## Merged into batch A (2026-12-03)
`feat/crowd-sourced-cr15` was merged into `feat/crowd-sourced` on top of CR1.3 (`8d72e942`). `engine.ts` merged by itself. Only
`docs/crowd-sourced-plan.md` conflicted (the status line and §10 item 0). Both sides were kept: every CR1 fix is done, and §10 no
longer asks about CR1.2, CR1.3 or CR1.5. After the merge: `npm run test` 640 files, 8,841 tests passed, 13 skipped (Crowd Sourced
alone: 383 passed, including the 22–40 s cut-off simulation). `npm run lint` and `npx tsc --noEmit` are clean. Not pushed.
Batch A (Phases 0–11, 5.1, CR1, CR1.1–CR1.5) is complete. Its one push/PR/CI/merge comes at the end of the batch. Batch B
(`feat/crowd-sourced-prize`) goes in after it. **Next:** Phase 12, playtest and launch (Sonnet 5.5 / medium). It waits on 40
playable boards (Andrew's survey answers) and Andrew's playtest.
