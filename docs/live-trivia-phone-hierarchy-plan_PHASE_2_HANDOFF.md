# Live Trivia on the phone: Phase 2 handoff

## For Andrew

Your changes are in the [mockup](https://claude.ai/artifact/DPPbg3JwaSmuwtvpQ82ADg). Nothing in the game changed and nothing is live. The next phase can start.

You approved everything else in the mockup as shown, and chose to change the game's rule so the closest guess wins on every number question. That is the new Phase 3.3. No questions are open.

## For the next agent

### 1. Next phase

**Phase 3.3** (Opus 5.6 / high; every number answer goes to the closest guess) is new and comes next. It's written out in the plan and touches the server only. Then **Phase 4** (Opus 5.6 / medium): top bar, question and answer screens, and the keyboard that opens by itself. Nothing blocks it. Out of scope: the break (5), joining and waiting (6), the final screen and share buttons (7), any TV file (H1).

### 2. State

Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Local commits only: nothing pushed or deployed. This phase changed the mockup, the plan and one made-up question in `scripts/lib/liveTriviaStates.cjs`. No product code, database or environment change.

### 3. Decisions

Andrew's changes are **H21–H30** in the plan. They win over older wording anywhere in it. Everything he didn't comment on is **approved as shown** (H34, his words of 2026-12-30): S1 in the top row, S2–S8, and H15's app and browser messages. Q1 is answered: H31–H33 and Phase 3.3.

### 4. Files

| File | What |
|---|---|
| `docs/live-trivia-phone-hierarchy-mockups/index.html` | The mockup. Screens are drawn at real phone size (393×793, 375×553) and shrunk with `zoom`, so its px values can be used as they are |
| `.../today/*.webp` | Today's screens, taken at `b5d8a87a` (before Phase 3). They still show the old wording of the $100 question |
| `.../texas.webp` | The picture question's map, from `public/maps/` |

Open `index.html` straight from disk. To republish: `publish_files` with slug `644df408-9c0a-4288-86c0-62308f4c815b`; only changed files need sending.

### 5. Sizes the mockup settles

- **Top bar:** Back, category 22 px (18 if long), "4 of 15". While typing the clock (42 px) takes the place of "4 of 15". In a break it says "Round 1 of 3 done", before a game "Live Trivia", at the end "Final results".
- **Question, typing (what a player sees first now):** 30 px down to what fits. With the warning line under the box, the $100 question gets 30 px on an iPhone 16 and 23 on an SE in the browser. The longest question: 22 and **17 px**.
- **Question, keyboard down:** 34 px down; clock 56 px.
- **Picture question, typing:** words 20 px down to 15, the picture takes the rest:

| Question length | iPhone 16 | iPhone SE, browser |
|---|---|---|
| 50 letters (the usual "Which U.S. state…") | 361×224, as large as with the keyboard down | 174×108 |
| 160 | 335×208 | 135×84 |
| 254 (the longest) | 294×182 | **77×48** |

  There are 326 picture questions, and 136 have more than 120 letters. That last column is why the keyboard stays closed at first on a picture question (H25).
- **"Your guess was the closest!"** 50 px, two lines (three on an SE). **"4th place"** 74 px, one line. "You won!" 66 px.
- **Break:** countdown 112 px (92 on a small phone), "Back by" 21, category 36 (29 if long), rows 40 px. All ten rows fit on an iPhone 16, about six on an SE; the rest scroll. "Up next: Round 2" 28 px over the category at 52.
- **Break order:** "Round 1 over" 2 s, "Up next: Round 2" 3 s, plain break 1 s, pop-up 6 s, then the ad.
- **Final:** fits an iPhone 16. On an SE it scrolls, which the yardstick allows.

### 6. The keyboard test

The cause and the fix are in Phase 4, step 9. It was run with a throwaway XCTest on three simulators (iPhone 17, 17e, Air; iOS 27.0), not kept in the repository. The focus was sent by an injected script, not by a change to the page. The test's web view isn't the store app itself. The app's own keyboard setting (Capacitor's
`setKeyboardShouldRequireUserInteraction(false)`) was copied into an earlier test page, where it made no difference on iOS 27.

### 7. Checks and traps

- Checked by script and by eye, in Chromium only, at both phone sizes: nothing cut off, nothing too wide. The published page itself wasn't opened.
- The mockup's list of choices still shows Q1 as a question. It's settled: ignore the list.
- `scripts/live-trivia-screens.cjs` still expects the old words where H21–H28 change them. Each phase updates its own states.
- The test suite, lint and typecheck weren't run: no product code changed.

### 8. First steps

Phase 3.3: read H31–H33 and its section in the plan, and start with its failing tests. Phase 4: read H21–H30, then its section. Start with `TopBar.tsx`, then step 9 with its failing test first.
