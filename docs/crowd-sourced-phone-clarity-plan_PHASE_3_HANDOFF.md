# Crowd Sourced phone clarity: Phase 3 handoff (2026-12-25)

## For Andrew

- **The new layout is built.** The crowd is a thin strip with the clock on it, "Misses" with three dots on its left and the pot on its right. The
  answers found so far are listed below it, and the message takes the large middle of the screen.
- **Every screen now fits every phone checked, with nothing cut and nothing to scroll**, including your iPhone 16, a phone on its side, and the longest
  question and answer.
- **Your pick is recorded:** the Huge banner, and everything else in the mockup as shown.
- **Not live yet.** The banners themselves are Phase 5. It all ships together, as you asked. Nothing is needed from you now.

## For the next agent

### 1. Next phase

**Phase 5: the banner system and the Steal (S1–S3)**, Opus 5.6 / high. Read "Phase 5" in the plan, then the Phase 2 handoff §3 (what the mockup adds; P14 approves
it) and the Phase 4 handoff (the times). Out of scope: S4–S12 (Phase 6), the TV, scoring, answer clocks, tutorial cards, the lobby.

### 2. Starting state

- Branch `feat/crowd-sourced-phone-clarity`, worktree `.claude/worktrees/cs-phone-clarity`. On top of `origin/main` 0af4aa4e: Phase 1 `8db42c4a`, Phase 2 `53a8dde3`,
  Phase 4 `22d9a837`, and Phase 3 (the commit this note is in). **Not pushed, no PR. Don't push until Phase 8 (P11).**
- No migration, data change, env var or native change. No new requests: running cost is unchanged. The worktree has no `.env.local`, and must not get one.

### 3. Decisions

P13–P16 in the plan. P13 and P14 are Andrew's words: "I pick huge!" and "I approve your default choices."

### 4. What changed (all in `components/crowd-sourced/` unless a path is given)

- `GameFrame.tsx`: the whole screen, as fixed rows. Header, question, then **`[data-area]`** (strip, found answers or the two cards, status), then `children` (hint, ideas,
  box). **`[data-area]` is what the Huge banner covers:** it is `relative`, so an `absolute inset-0` child fills rows 3–5 and can't reach the question or the box, keyboard up or down.
- `useSqueeze.ts` (new): measures the rows before each paint and writes what must give way to `data-give` on the rows. Words: `small`, then `chips strip name question status list`
  (typing: `found question ideas`; halftime and finish: `stage title`). A row reacts with a class such as `group-data-[give~=strip]/frame:h-[56px]`. To make something new give way, add
  a class, not a media query.
- `FoundAnswers.tsx` and `MissCount.tsx` (new). `ClockRing` takes `size="strip" | "typing"`. `Headline.tsx`: size by number of characters.
- `CrowdStage.tsx`: `fit` is `strip`, `card` (tutorial) or `full` (start screen, halftime, finish). `fx/layout.ts` `inStrip()` stands people in four close rows, parted around whatever has
  `data-clock`; `fx/stage.ts` makes them walk when that changes.
- `phases/MessagePhase.tsx` and `DuoPhase.tsx` are deleted: the frame shows the words and the cards itself. `PHASES` in `CrowdSourcedGame.tsx` only holds the four that have a box.
- `fx/plays.ts`: cues that aimed at nothing are gone (pot line in the intros, answer labels at the Tip-Off result).
- `lib/crowdSourced/words.ts`: `StageGroup.found` (false for answers nobody gave, at the round's end); `lightsOn` deleted. `lib/themeTokens.ts`: `miss`, `found`.
- `fx/devGames.ts`, `fx/DevMoments.tsx` (`&offline`), `scripts/crowd-sourced-screens.cjs`: more states, sizes and checks.

### 5. Facts and traps

- **`useSqueeze` uses `offsetTop` / `offsetHeight` of the rows' direct children, on purpose:** `scrollHeight` counts elements in mid-animation. Anything over the screen that isn't a row
  must go outside the rows (as the pot chip does) or inside `[data-area]`, or it is counted as a row.
- The strip is not `aria-hidden`: the clock, misses and pot in it are read out. Keep the banner itself `aria-hidden` (plan step 4).
- The frame can't scroll while there's a question, except in `tight` (under 270 px high, a sideways phone with its keyboard up).
- At the Tip-Off result there is no found list, only the two cards, so `label-*` and `count-*` don't exist then. `tests/components.crowd-sourced-fx.test.ts`, "where the plays aim", fails
  if a cue has no target. Add the banner's cue there.
- The pot chip flies over the question for about half a second when points are paid. Nobody is answering then. The banner will cover the pot it starts from: decide the order.
- The dark status area is plain. The mockup's team-colour panels are S2 (Phase 5) and S5 (Phase 6), so they weren't built here.
- "joins the stage" and "Pot 46 ×2" beside "steal your 92 points" are old words, left alone; Phase 5–6 replace the first.
- `matchMedia`-based sizes are gone from this screen. The light theme doesn't reach this game (`lib/theme.ts`).
- Phases 3 and 4 were built at the same time in this worktree. If that happens again, commit by path.

### 6. Checks

- `npm run crowd-sourced:screens`: **690 of 690 fit** (before this phase 98 of 408 failed). Starts its own server; or `-- --url http://localhost:<port>`.
- `npm run test`: 10,718 passed, 13 skipped, in two shards, with Phase 4's code in place. `npx tsc --noEmit` passes. ESLint passes on every file changed.
- New: `tests/components.crowd-sourced-layout.test.ts` (what gives way and in which order, the rows of each state).
- In Chromium: frames of the third miss, a right answer, a won Steal, the Tip-Off, the reveal and Closing Time while they played. In Chromium and WebKit: typing goes on, with focus and words kept,
  as the keyboard takes its room and gives it back.
- **Not checked:** a real phone or the iOS simulator, a real game night (its tests pass, and it draws this same screen), how smooth it is on a cheap Android.

### 7. Open questions for Andrew

None.

### 8. First steps

1. Open `docs/crowd-sourced-mockups/phone-clarity/index.html`, choose Huge, and watch "Third miss", "The Steal" and "Closing Time". `slam()` holds the motion.
2. Write `lib/crowdSourced/callouts.ts` and its test from the table in Phase 5, then `Callout.tsx` inside `[data-area]`.
3. Add the banner states to `devStates()` and the yardstick before polishing: mid-pop, the question must be fully visible.
