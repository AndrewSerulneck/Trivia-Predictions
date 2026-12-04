# Crowd Sourced: Phase 7 handoff (game screens, done 2026-11-30)

## For Andrew

The game can now be played from start to finish on phones: Tip-Off, turns with teammates' ideas, the Swing, halftime,
Closing Time and the finish with Rematch. It matches your approved mockups.

- **Checked:** full games with five browsers at once in Chrome's and Safari's engines, at 390, 350 and 289 px wide and with
  a keyboard-sized screen. Dropped connections, reopening mid-turn, two tabs and phones with wrong clocks all work.
- **Not live.** It's switched off, nothing links to it, and nothing is pushed.
- **Still pictures and silent.** Animation and sound are Phase 8.
- **Left out for now:** your points and best answer on the finish screen (Phase 10) and "How to play" (Phase 9).
- **Found and fixed:** a player who dropped out and came back still looked gone to everyone else.
- Nothing needs you for this phase. Phase 5.1's paid grading runs still wait for your OK.

## For the next agent

### 1. Next: Phase 8, crowd animation, transitions, sound, haptics (Opus 5.5 / high). Needs nothing
Goal and tests: plan §11 Phase 8. Out of scope: tutorial and rules (9), points and the finish screen's two lines (10),
Venue Home wiring (11), survey answers (never, D9), questions and scoring (D26, D27), the judge (5.1).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-screens`, branch `feat/crowd-sourced-screens`: one commit on top of
  `feat/crowd-sourced` at `f46f6018`. Not pushed; no PR (Batch A pushes once, after CR1).
- **Merge first.** Another session was building Phase 5.1 in `.claude/worktrees/crowd-sourced` (branch
  `feat/crowd-sourced`), with uncommitted judge changes when this note was written. Merge `feat/crowd-sourced-screens`
  into `feat/crowd-sourced` once that tree is committed. Overlap is likely only in the plan (status line, decision
  numbers: this phase took D41–D44). Phase 5.1 edits `tests/api.crowd-sourced.test.ts` and the judge; this phase doesn't.
- No migration, data, env var, flag or deploy. No paid API call. Production was not touched.

### 3. Decisions
Plan §2: D41–D44. Nothing new from Andrew.

### 4. Files
Client logic, pure, no React, never importing the server's half (pinned by the server contract):
- `lib/crowdSourced/seat.ts` (`seatNow`, `askKey`, `askedBy`, `dueAt`, `advanceStagger`, ideas), `clock.ts` (guess at the
  server's clock), `moments.ts` (`momentsIn`, `openMoments`, `hearMoments`), `words.ts` (everything the screens say, the
  stage's groups, lights and lean, the two-card results, the announcement), `rematch.ts`. `client.ts` gained `submit`,
  `suggest`, `newId`.

Screens, `components/crowd-sourced/`:
- `useCrowdSourcedGame.ts` (state, both channels, heartbeat, resync, sending), `useDeadline.ts` (asks to move on),
  `usePrivateChannel.ts` (the one place a phone listens), `useGameFrame.ts` (follows the visual viewport; true when short).
- `CrowdSourcedGame.tsx` picks the phase. `GameFrame.tsx` holds what stays put: scores, question, `CrowdStage`, pot line.
  `phases/`: Message, Secret (Tip-Off, Closing Time), Turn (turn, Swing), Duo, Halftime, Finish, Scores.
- Parts: `ScoreBar`, `Countdown`, `Headline`, `AnswerBox`, `Ideas`, `Duo`, `TeamMark`. `GameRoom.tsx` is lobby then game.

Changed outside: `engine.ts` (`join` asks the state before the event whether the player was away), `view.ts` (`shown.order`),
`components/ui/MobileAdhesionAd.tsx` (no banner on `/crowd-sourced`), `lib/themeTokens.ts`.

Tests: `tests/lib.crowdSourced.client.test.ts`, `tests/components.crowd-sourced-game.test.ts` (whole phones around the real
engine), `tests/crowd-sourced-game-flow.test.ts` (real routes and SQL), `tests/helpers/crowdSourcedPhones.ts` (in-memory
server and network). The lobby-flow test's route caller moved to `tests/helpers/crowdSourcedServer.ts` (`routeFetch`).

### 5. Facts and traps
**For Phase 8**
- `GameFrame` keeps one `CrowdStage` mounted from the first question to the finish; replace what's inside it. It's gone
  while `compact` (keyboard up), so the engine must resume from state, not history.
- `CrowdSourcedGame` gets `moments`: the keys the latest view brought, already once-only and never late. They stay in
  `data-moments` until the next change, so act on a new array, not on every render. The engine's keys, plus
  `board:N:answer:K` and `board:N:miss:K`. Answers nobody found come with the `:reveal` moment.
- `stageGroups(view)` is in joining order; `shown.by` says whose it was. `lightsOn`, `leaning`, `teamsUp` drive the rest.
- A phase lasts as little as 3 s (turn result). Deadlines never wait, and `useDeadline` mustn't be touched by animation.
- `CrowdStage` is also the start screen's picture (no groups). Its height changes between phases: resize on height.
- The SVG stage draws up to 100 figures twice (crowd and groups, one set hidden by CSS at 700 px tall).

**General**
- A channel message has no `me`; nothing may read `game.me` from a payload except inside the hook. `take` is for reads and
  answers, `show` for messages.
- `done` (this player is out) and `over` (finished game) are different: a finished game stays on screen and sends nothing.
- Phase 10 points: nothing here calls anything at `complete`. The phones stop reading, so a points result must come with
  the last message or a new read.
- A rejoining player who **left** is out of `lobbies.mine`; they come back only by typing the code.
- A skipped player (two timeouts) gets back in by sending an idea or by being asked again; the screen says so on their
  team's turns only.
- Second locks no test can reach alone: `open()` after the resend pause, `heartbeat` when over, `sending` in `AnswerBox`,
  the version check in the game channel's handler.

**Tooling**
- The shell jumps back to the main checkout. Start commands with `cd <worktree> &&`, and check the branch.
- Browser check with no Supabase: copy the tree without env files, `next dev` with the flag on, `lib/supabaseAdmin.ts`
  replaced by calls to a small server running the real SQL on PGlite, `lib/supabase.ts` by an EventSource stub. Reset
  `crowd_sourced_seats.rate_calls` while polling from a script, or seat 1 hits 120 a minute. Questions are drawn at
  random: a script must read the question before it answers.
- In a new worktree: link `node_modules/server-only` to the main checkout's and run `npx next typegen`.
- Local AI is off without a key, so an unmatched turn answer gives one free retry before it is a miss.

### 6. Verified / not verified
- 2026-11-30: `npm run test` 634 files, 8,498 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` clean, on top of `f46f6018`.
- Ten phones play a whole game by themselves with the server's clock 0, +30 and −30 s off theirs.
- Broken on purpose 61 ways. All caught, after adding tests and removing one needless line, except the second locks above.
- `/verify`, with the stand-in above instead of production: Chromium and WebKit, five pages, 25 kinds of screen at 390×844,
  350×667 and 289×568, and 289×340 for the keyboard. No page errors. No text under 12 px, nothing off screen, no
  scrolling, buttons 44 px or more. One known cut: "Order another drink" in Closing Time's reveal at 350 px and below.
- Also seen in Chromium: two phones 60 s apart showing the same clock, the location overlay on top with the words kept,
  the leave sheet, no ad request, the lean without animation under Reduce Motion, the game moving on by itself.
- A production build compiles. The browser files contain no engine or judge code.
- **Not verified:** the live channels with real Supabase from this hook (only the Phase 4 script has), a signed-in
  (`authenticated`) listener, real phones and their keyboards (iOS especially: the frame follows the visual viewport as
  Category Blitz's does, but only a resize was simulated), a screen reader, the native app, real answer times.
- **Cost:** plan §8 "Measured in Phase 7". Nothing new recurs beyond Phase 4's estimate.

### 7. Open questions
None for this phase. Plan §10 question 3 (Phase 5.1's paid runs) is Andrew's.

### 8. First steps
Merge (§2), run the three commands, read plan §11 Phase 8, §5 above, `CrowdStage.tsx`, `moments.ts`, the mockups `Crowd`,
`Main`, `Swing`, `Miss` and `Finish`, and `components/venue-screen/fx/`.
