# Live Trivia on the phone: Phase 4 handoff

## For Andrew

**The question and answer screens now look like the mockup.**

- **Question:** the category is in the top bar, and the question is the biggest thing on the screen. The clock turns amber at 10 seconds and red at 5, like the TV.
- **The keyboard opens by itself** on each question, except picture questions, so the picture is seen large first. The question, clock, box and button always fit above it.
- **Once you answer:** "Locked in", and the first time each game, "You can leave until the next question."
- **Answer:** "Right" or "Wrong", the points, the correct answer, then "Next question 0:11". The stamp over it lasts 2 seconds instead of 5½.
- **Closest guess:** "Your guess was the closest!"

Two things you might notice: the small ad banner is hidden while a question is on, because it could cover the answer box. It comes back on the answer screen. And as before, the keyboard's Enter key doesn't send an answer; only Submit does.

Not live yet: it ships with everything else in Phase 9. Nothing needs you. Next is Phase 5, the round break.

## For the next agent

### 1. Next phase

**Phase 5** (Opus 5.6 / medium): round break, pop-up, buzz, stay awake, sponsor ad. Steps and tests are in the plan. Out of scope: joining and waiting (6), the final screen (7), any TV file (H1), who is paid.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 4 is one local commit on top of `06922cfb`. **Nothing is pushed or deployed.**
- No migration, data change, environment variable or new request.

### 3. Decisions made here (the planner's; Andrew's are H1–H34)

- **The banner ad (`MobileAdhesionAd`) is hidden, still mounted, while `<html>` has `data-live-question`.** It sits at z-index 1600, over the box. Its requests don't change.
- The warning (H23) is left out while typing on a picture question, so the picture keeps its room. It shows there with the keyboard down.
- The picture's credit line is left out while typing, for the same reason.
- `compact` (the typing layout) is on when the keyboard is up or the visible height is under 430 px.
- "First answer of the game" is remembered in the phone's memory with the presence record (`lib/liveTriviaPresence.ts`).
- The bar still says "Live Trivia", "Round 1 of 3 done" or "Final results" on the other screens. Phases 5–7 may change those.

### 4. Files

| File | What |
|---|---|
| `components/live-trivia/TopBar.tsx` | New. Back, title, `right` slot. 56 px high; used by all six screens |
| `components/live-trivia/Clock.tsx` | New. `ClockNumber`, `ClockBar`; amber at 10 s, red at 5 s |
| `components/live-trivia/useQuestionFit.ts` | New. Finds the largest question size that fits, and shares the room with a picture. Sets `--lt-question` |
| `components/live-trivia/QuestionScreen.tsx` | Rewritten. One tree for both layouts, so the `<input>` is never remounted. Focuses the box when it mounts |
| `components/live-trivia/AnswerScreen.tsx` | Rewritten. Verdict, points, answer, next question, Report |
| `components/live-trivia/formatCountdown.ts` | `formatShortCountdown` ("0:11") |
| `app/trivia/live/page.tsx` | `barTitle`, `compact`, `firstAnswer`, the hints. The old focus and scroll effects are gone |
| `lib/liveTriviaPresence.ts`, `lib/liveTriviaVerdict.ts` | `LEAVE_WARNING`, `MAY_LEAVE`, `CLOSEST_TITLE` |
| `components/animations/LiveTrivia{Correct,Wrong,Closest}Animation.tsx` | 2 s; Correct and Wrong now fit a narrow phone |
| `components/animations/AnimatedQuestionText.tsx` | Long words can break |
| `components/trivia/QuestionImage.tsx` | Optional `fill`; Speed Trivia passes nothing and is unchanged |
| Deleted | `LiveTriviaCountdownTimer.tsx`, `RevealedAnswerBanner.tsx`, and the unused `tp-answer-shimmer` CSS |
| `scripts/live-trivia-screens.cjs`, `scripts/live-trivia-iphone.cjs`, `scripts/lib/liveTriviaStates.cjs`, `scripts/ios-typing-check/UITests/T.swift` | New states, and "untapped" ones where nobody touches the box |
| `tests/components.live-trivia-question.test.ts` | New, 11 tests |

### 5. Facts and traps

- Font sizes under `.tp-game-page` are inflated to 160%. Use px values in square brackets.
- Bare buttons and inputs are styled by global CSS, and `tp-clean-button` has an `!important` border. `!` utilities are needed.
- Tailwind reads comments and docs. Never write a made-up class in square brackets in either.
- Two pixels of overhang counts as "off screen" in the check. Descenders are why the question has a little padding.
- Editing app files while the iPhone check runs reloads its page and spoils it.
- `nextQuestion` in `live-trivia-iphone.cjs` starts again after 8 s without a request. Before that, Safari joined at the second question, and its result proved less than it said.
- The iPhone simulators push the Mac's load very high. Don't run the full test suite beside them.
- Android emulator: `emulator -avd hightop_api36 -read-only -no-snapshot-save -no-window -gpu host`, then `settings put secure show_ime_with_hard_keyboard 1`, or no keyboard is drawn.
  Chrome's "Install" offer covers the top of a page for a few seconds after it first opens, and can take a tap meant for the game.

### 6. Testing

```
npm run live-trivia:screens
npm run live-trivia:iphone
npx vitest run --shard=1/4 --maxWorkers=2      # and 2, 3, 4
npm run lint ; npx tsc --noEmit
```

| Check, 2026-12-30 | Result |
|---|---|
| Yardstick, 18 question and answer states | All pass at every size, keyboard up and down |
| Yardstick, everything | 241 of 384 pass, none fail while typing. The 143 left are joining, waiting, arriving late, the break and the final screen: Phases 5–7 |
| iPhone simulator, iOS 27, app web view and Safari | 14 of 14, including four where nobody taps the box. The last sizing edits (hint text with the keyboard down, stamp width) came after; only the two "next question" states were run again after the hint edit |
| Android 16 emulator, Chrome | Opens by itself on joining and on the next question; closed on a picture; nothing covered |
| Two questions played through in Chromium with a made-up server | Each answer sent once, word for word; the hints show once; no errors |
| Tests, lint, typecheck | Pass: 12,128 tests, 13 skipped |
| TV files against `origin/main` | None changed |

**Not checked:** a real phone, the Android app's own web view, iOS older than 27, a production build, a real game.

### 7. Waiting on Andrew

Nothing.

### 8. First steps

Read Phase 5 and "Traps" in the plan, and H5, H18 and H28. Start with `components/live-trivia/` for the break, and tick the countdown on the phone (step 2) before laying it out. Reuse `TopBar` and `formatShortCountdown`.
