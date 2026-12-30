# Live Trivia on the phone: Phase 2 handoff

## For Andrew

The mockup is ready to look at: [Live Trivia phone mockup](https://claude.ai/artifact/DPPbg3JwaSmuwtvpQ82ADg) (private to you). Every phone screen is shown as it is today and as it could be, and you can play the
round break with its real timing. Nothing in the game changed and nothing is live.

**It needs you:** at the bottom, keep or drop each suggestion, pick the forfeit message, press "Copy my choices" and paste them into the chat. Phases 4 to 7 wait for that.

## For the next agent

### 1. Next step

**Phase 2 isn't closed until Andrew approves.** When his choices arrive, write them into the plan's Decisions table (next free H numbers, S1–S8 marked kept or dropped), fix the mockup if he asked for changes, then mark
Phase 2 done. Then Phase 4 (Opus 5.6 / medium), which also needs Phase 3. Don't build Phases 4–7 screens before his answer. TV files stay untouched (H1).

### 2. State

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. One local commit, not pushed. No product code, database, environment or deploy change.
- **Phase 3 was being done in this same worktree at the same time, by another session.** Commit by path, never `git add -A`.

### 3. Files

| File | What |
|---|---|
| `docs/live-trivia-phone-hierarchy-mockups/index.html` | The mockup. Screens are drawn at real phone size (393×793, 375×553) and shrunk with `zoom`, so its px values can be used as they are |
| `.../today/*.webp` | Today's screens, taken at `b5d8a87a` (before Phase 3), by `npm run live-trivia:screens -- --shots <dir>` |
| `.../texas.webp` | The picture question's map, from `public/maps/` |

Open `index.html` straight from disk. To republish: `publish_files` with slug `644df408-9c0a-4288-86c0-62308f4c815b`, and send `public/fonts/nunito-latin-v1.woff2` as `nunito.woff2`. His choices live only in his browser until he pastes them.

### 4. What the mockup settles, unless Andrew changes it

- **Top bar:** Back, category 22 px (18 if long), "4 of 15". While typing the clock (42 px) takes the place of "4 of 15". In a break it says "Round 1 of 3 done", before a game "Live Trivia", at the end "Final results".
  S1's second strength puts the category at 32 px under the bar, and back in the bar while typing.
- **Question:** 34 px down to what fits, in the middle; clock 56 px, box and button at the bottom. Typing: 30 px down. The longest question gets 22 px on an iPhone 16 and **17 px** on an iPhone SE in the browser. All of it fits.
  The H10 warning isn't shown while typing: no room.
- **Break:** countdown 112 px (92 on a small phone), "Back by" 21, category 36 (29 if long), rows 40 px. All ten rows fit on an iPhone 16, about six on an SE; the rest scroll.
- **Final:** fits an iPhone 16. On an SE it scrolls by about 100 px, which the yardstick allows.
- **Break order (step 7 of Phase 5):** "Round 1 over" 2 s, category 3 s, plain break 1 s, pop-up 6 s, then the ad.
- New words not in the plan: "Next question 0:57" under a forfeit, "Winner" on the late-arrival final, "You said 1,450".

### 5. Checks and traps

- Checked by script and by eye, in Chromium only: both phone sizes, both S1 strengths, a 390 px page, dark theme, the break's timing, saving and copying choices. Not opened in Safari. The published page itself wasn't opened.
- The yardstick's words still match the mockup, so `scripts/live-trivia-screens.cjs` needs no change yet. Its wants "Friday · 8:00 PM" as one line.
- Today's pictures use made-up data: a stand-in picture, and "1,500" as a closest-guess answer.
- The mockup can't affect a build: `tailwind.config.ts` scans only `app/`, `components/` and `lib/`. The Phase 1 handoff says Tailwind also reads docs; it doesn't.

### 6. Tests

The test suite, lint and typecheck weren't run: no code changed, and Phase 3's half-done edits were in the tree.

### 7. Waiting on Andrew

S1–S8, the forfeit message (H15; his own wording says "between questions", but H14 lets players leave then), and the words for How to play, No game scheduled and the pop-up.
