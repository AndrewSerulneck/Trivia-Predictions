# Live Trivia on the phone: Phase 1 handoff

## For Andrew

Players won't see anything new yet, and nothing is live. This phase did three things:

- **The iPhone keyboard is fixed for the answer box.** On a real iPhone keyboard (in Apple's simulator), typing pushed the page up and hid the top of the question. On the longest question in the game, the
  answer box was cut in half and the Submit button was gone. Now the box, the button and the clock stay above the keyboard on every question tried. The longest questions still don't fit *whole* above the
  keyboard: that needs the new layout, in Phase 4.
- **There's a check that says whether each screen is right.** It draws 35 moments of a game on many phone sizes and fails if something is cut off or the wrong thing is biggest. Today's screens fail
  almost all of it, as they should. Phases 4 to 7 make them pass.
- **The code is split into one file per screen**, so the next phases are safer. With the keyboard down, every picture before and after is identical, dot for dot.

Nothing is needed from you now. Next is a mockup for you to look at (Phase 2). The rule fixes (Phase 3) can be done without waiting for it.

## For the next agent

### 1. Next phase

Two can start, in either order:

- **Phase 2, the mockup.** Opus 5.6 / medium. One HTML page in `docs/live-trivia-phone-hierarchy-mockups/`, published as a private artifact. No product code.
- **Phase 3, the rule fixes.** Opus 5.6 / high. Forfeits, closest guess, joke lines, the name. No new look: out of scope is anything in Phases 4–7 (layout, sizes, colours, top bar).

Neither may touch TV files (H1): `components/venue-screen/`, `app/venue/[venueId]/screen/`, `app/tv*`, `native-tv/`.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`, cut from `origin/main` at `509073bf`. Phase 1 is one local commit on top of the plan's two. **Nothing is pushed**; the
  plan ships once, in Phase 9.
- No database change, environment variable, or deploy.

### 3. Decisions

- Andrew's answers are H1–H20 in the plan. S1–S8 and the forfeit wording (H15) are still his to confirm, in the mockup.
- **The clock may be bigger than the question in the check**, though the question is "1st" in the plan's table: the clock is two characters and the question fills the screen.
- **The iPhone check has two levels.** `--box` is what a fixed frame can give (typed word, button, clock). Without it, the whole question must be readable too, and still after dragging the page. That is
  Phase 4's target. Today's layout is taller than the space above the keyboard, so it scrolls inside the frame.
- The page didn't need Crowd Sourced's portal (`GameLayer.tsx`): nothing clips the fixed frame, and with no z-index the "you've left the venue" cover (`VenueAccessOverlay`) still wins.

### 4. Files

| File | What it is |
|---|---|
| `app/trivia/live/page.tsx` | 2,084 lines before, 1,171 now. State, refreshing, `submit` (678), forfeits (746–803), animation events (`nextCommentEvent`, 822), overlays, sponsor ad (1128), report sheet state |
| `components/live-trivia/*Screen.tsx` | The six screens, moved word for word. `types.ts` has the payload types, `formatCountdown.ts` the clock text |
| `lib/liveTriviaPhoneScreen.ts` | Which screen shows. Phase 6 adds the waiting screen here; Phase 7 changes the "final results, hasn't played" row |
| `lib/useVisibleFrame.ts` | Follows the visible part of the screen and sets two CSS variables. Shared: `components/crowd-sourced/useGameFrame.ts` is now a thin wrapper over it |
| `scripts/live-trivia-screens.cjs` | The yardstick |
| `scripts/live-trivia-iphone.cjs` | The iPhone check |
| `scripts/lib/liveTriviaStates.cjs` | Made-up game states for both. Already sends `viewerResult.closestGuess` in Phase 3's shape: keep them the same |
| `scripts/lib/phoneCheck.cjs`, `iphoneTyping.cjs` | Phone sizes, dev server and simulator runner, shared with the Crowd Sourced checks |
| `tests/lib.live-trivia-phone-screen.test.ts`, `tests/components.live-trivia-frame.test.ts` | A test per row; the frame shrinks and the `<input>` stays the same element |

The spectating screen and its state are gone (dead code). `tests/share-win-button.test.ts` and `tests/native-share-haptics-contract.test.ts` now read `FinalScreen.tsx`.

**For Phase 3, "Showdown" as a player sees it:** page 963 and 1039, `JoinScreen.tsx:46`, `FinalScreen.tsx:45` and `205`, `components/venue/VenueGamesPanel.tsx:206`.

### 5. Traps

- **Tailwind reads comments, scripts and docs.** A made-up class with a placeholder in square brackets, even in a comment, becomes broken CSS and fails the build. If it happens, fix the text and delete
  this worktree's `.next/dev/cache`.
- **Join, Lobby and Final have no `key`** inside `AnimatePresence`; Question, Answer and Break do. That's how it was. A key on Final would close an open share sheet.
- When typing starts, the page scrolls the end of the question section (box and button) into view (508). Phase 4's layout should make that unnecessary; remove it then.
- The forfeit code was left exactly as it was. Phase 3 rewrites it on purpose.
- The sponsor ad's "Close" button is half hidden behind the ad picture, and the break ad can open over Join before the player has joined. Both are for Phase 5.
- The bottom banner ad has a high z-index and could cover the answer box. Not seen, not tested. Look at it in Phase 4.
- The yardstick's expected words follow the plan ("No game scheduled", "You join in 0:32"). **If the mockup changes the words, change the yardstick.**
- If typecheck can't find `@napi-rs/canvas`, the worktree's `node_modules` copy is incomplete; copy the two `@napi-rs` canvas folders from another worktree. Done here once.
- This Mac manages two simulators at once. Run the two iPhone checks one after the other.
- Don't run the test suite as two shards at once: it already uses every core, and slow tests time out.
- zsh doesn't split a variable: write `--url http://localhost:4377` out in full.

### 6. Running and testing

```
npm run live-trivia:screens
npm run live-trivia:iphone -- --box --shots <dir>
npm run test ; npm run lint ; npx tsc --noEmit
```

No `.env.local` in this worktree, and never add one: both checks refuse to start with it.

| Check | Result, 2026-12-30 |
|---|---|
| iPhone, before any change | `--box`: 5 of 6; the longest question in the app fails (no button). Full: 1 of 6. The page slid about 80 px too far and hid the top of the question |
| iPhone, after | `--box`: 6 of 6, in the app's web view and in Safari. Full: 0 of 6, because every screen still scrolls when dragged. Phase 4 |
| Yardstick | 7 of 347 pass, no state at every size. Before: 0 of 338. Expected until Phases 4–7 |
| Pictures, old page against new | All keyboard-down pictures identical (288, plus the final screen without standings). The 50 typing pictures differ, as intended. The split alone changed none of 338 |
| Crowd Sourced, whose code was shared out | iPhone check 13 of 13, screens check 1,290 of 1,290 |
| Tests, lint, typecheck | Pass (809 test files, 1 skipped). A last run as two halves at once had 4 files time out; all 4 pass alone |

**Not checked:** a production build (Phase 9), a real iPhone, Android, and typing in the "report a question" sheet with the new frame.

### 7. Open questions for Andrew

None for this phase. S1–S8 and H15's wording go to him in the mockup.

### 8. First steps

- **Phase 2:** take pictures of today with `npm run live-trivia:screens -- --shots <dir>`; they are the "today" half of the mockup.
- **Phase 3:** read plan sections "Why faults 6–9 happen" and "Phase 3", then write the interleaved closest-guess test and see it fail before changing `lib/liveShowdownEngine.ts`.
