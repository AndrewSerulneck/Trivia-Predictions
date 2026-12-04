# Crowd Sourced: Phase 0 handoff (done, 2026-11-30)

## For Andrew

Phase 0 is finished. The plan now matches your answers, the look is approved, and the tutorial and questions were redone
from your feedback. Nothing is live or pushed; no app code, database or store setting changed.

- Mockups: https://claude.ai/artifact/E9aj5Z7y5KjNPKUhwXWu8B (private to you). "Tutorial: play it" is the new tutorial.
- Questions: `docs/crowd-sourced-questions.md`. Sheet to fill: `data/crowd-sourced/starter-questions.csv` **in this
  worktree**. The copy in your main checkout is the old, rejected list; its `cs-001`–`cs-100` ids are retired.
- You haven't seen the new tutorial cards and questions yet. Changes to either are welcome at any time; nothing is
  built from the tutorial until Phase 9.

## For the next agent

### 1. Next: Phase 2, content pipeline (plan §11)
Goal: scripts that turn Andrew's sheet into playable boards, with tests. Out of scope: any database, migration or import
(moved to Phase 4), any UI, any questionnaire (Phase 1 is removed), and writing survey answers (D9, never).
Model / effort: Sonnet 5.5 / medium. Phase 3 (rules engine, Opus 5.5 / high) also needs nothing and can go first.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`, cut from `origin/main` at `92e57051`. One
  local commit (this phase). Not pushed, no PR. Batch A is 0–11 plus CR1; push once at its end.
- The main checkout (`feat/fire-tv-vega`) still has the first, untracked copies of `docs/crowd-sourced-plan.md` and
  `data/crowd-sourced/starter-questions.csv`. They're stale and were left alone. Checking out or merging this branch there
  will refuse to overwrite them: ask Andrew, check the sheet for typed answers, then remove them.
- The main checkout's Vega, `CLAUDE.md` and `AGENTS.md` changes belong to other work. Don't touch them.
- No data, env var, flag, migration or store listing was changed.

### 3. Decisions (full list: plan §2, D1–D23)
Andrew, 2026-11-29: roughly 15 minutes (D14); points only for now, but build the ability to create a prize (D7); players
pick teams (D15); Andrew collects the data and wants only a question list (D9); no minimum respondents (D16).
Andrew, 2026-11-30, quoted: "I like the look, but I don't think the questions are good or the tutorial cards are very
useful or understandable." / "Yes this works, but I anticipate the vast majority of games will just be played for points
and not for a prize." (points, D18) / "Yes, I think 18 and up for the phone app is ok." (D19).
Mine, made to carry those out: five rounds and timings (§5), game-night design (§9, open), building Phases 13–14 off,
40-board launch gate, question rules (§6), the six-card tutorial (Phase 9), "round" instead of "board" on screen.

### 4. Files
- `docs/crowd-sourced-plan.md`: amended throughout.
- `docs/crowd-sourced-questions.md`: readable list. `data/crowd-sourced/starter-questions.csv`: 100 rows, `cs-101`–`cs-200`,
  50 standard and 50 spicy, 14 topics, answers blank. Rows 1–35 are "ask first". The two must stay in step.
- `docs/crowd-sourced-mockups/project/`: canvas source (`canvas.json` and 43 `.dc.html`). Parts: `Crowd` (stage), `Score`,
  `Lobby`, `Game`, `Finish`, `Card` (one tutorial card; props `step` 1–6, `w`, `h`, `flow`). `Main` is the playable round,
  `Learn` the playable tutorial. All questions' answers, counts and names in it are invented samples: never copy them.
- `docs/crowd-sourced-mockups/tools/`: `shoot.cjs` (renders and checks), `play.cjs` (plays), `sim2.cjs` (length estimate).
  `shoot` and `play` expect `canvas/project`, `shots/` and the artifact's `artifact-type/dc-runtime.js` beside them, and
  use absolute Playwright paths.

### 5. Findings and traps
- **Shares, not people:** the stage shows shares of 100 while the true number asked may be 63. Copy says "29 in 100".
  The first mockups said "29 people", which was false.
- **Resize bug:** the mockup's `Crowd` canvas smeared when its height changed. Phase 8's engine must resize on height too.
- **Name** (USPTO search site, first 100 hits per query, 2026-11-29; App Store, Google Play, Steam): `CROWDSOURCED`
  97815879 (28, 41) abandoned 2024-03-01; 86227971 cancelled. Live, unrelated goods: 88626630, 85895836, 85543436; pending
  50143047. No app with the exact name. Same genre: "The Crowd: Feud, Trivia, Live", Crowdict, Crowd Theory, 94%. Probably
  usable, hard to own. Backups: Popular Crowd, Bar Poll, Ask Around (dead marks only). Avoid Majority (99606005) and Crowd
  Favorite (87863782). "Last Call" is out: LAST CALL TRIVIA 98553784 (42), LAST CALL 90020883 (28). Not legal advice.
  Not checked: Amazon Appstore (503), lastcalltrivia.com (403), Justia (403), common-law use, state marks.
- **Ratings:** Apple 12+ and Google Everyone today; Amazon not read. Expect Apple 16+ (18+ if alcohol references count as
  frequent) and Google Teen or Mature. Apple's definitions were read through a summary, and since September 2026 its social
  media question must be answered to submit (developer.apple.com/news/?id=tlur8uvi). Nothing was changed; Phase 12 does.
- The shell sometimes resets to the main checkout. Check `pwd` and the branch before any git command.

### 6. Verified / not verified
- Every one of the 43 files rendered in Chromium. Checks: text ≥ 12 px, nothing outside its frame or spilling its box,
  buttons ≥ 44 px, including 350×667, 289×568 and 289×340. Two harmless reports: `Lobby` alone logs an unfilled
  placeholder, and `Main`'s screen-reader label counts as clipped.
- Played: the round (right, repeat, misses, Swing, reveal, replay), Reduce Motion, picking a side, and the tutorial
  (all three answers on card 1, filling the box on card 3, all six cards).
- Not done: real phones, Safari, the published page after Version 4, anyone learning the game from the tutorial (Phase 9
  does), and whether the questions converge (only real answers show that). The 15-minute figure is a rough simulation.
- No app code changed. Full Vitest run: 8,089 passed, 13 skipped. `npm run lint` and `npx tsc --noEmit` pass.
- **Worktree trap:** it has no `node_modules` of its own (packages resolve from the main checkout), so tests failed on
  `server-only` until `node_modules/server-only` was linked to the main checkout's copy. The link is ignored by git and
  is still there; recreate it if it's gone. Run `npx next typegen` before `tsc` in a fresh worktree.

### 7. Open for Andrew
1. Anything to change in the new questions or tutorial. 2. Game nights, before prizes are ever turned on (§10). 3. Counsel
on the name before launch, if wanted.

### 8. First steps for Phase 2
Read `SYSTEM_CONTEXT.md`, the plan (§6 and §11 Phase 2) and the CSV. Build `scripts/crowd-sourced-build-boards.cjs` with
made-up fixtures under `tests/fixtures/crowd-sourced/`, never in the sheet. Prove with `npm run test`, `npm run lint`,
`npx tsc --noEmit`, and commit locally.
