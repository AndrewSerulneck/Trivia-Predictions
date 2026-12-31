# Live Trivia on the phone: Phase 7 handoff

## For Andrew

**The last screen now says your place first, like the mockup.**

- **"4th place"** (or **"You won!"**) and your points, then the top 3, the share buttons, your rounds, Invite and Back to venue.
- Someone who didn't play sees who won and the standings. Opening the game after the last question no longer promises another round.
- If the phone slept through the results, it says "Game over" instead of guessing a place from what it saw.
- **Share buttons, in every game:** won (1st to 3rd) "Take a victory selfie" and "Design a victory post"; otherwise "Take a selfie" and "Design a post".
- Loading shows the Hightop loader. If the game can't load: "Live Trivia is unavailable." and "Try again".
- Gone, as in the mockup: the rank gained, correct rate and best streak boxes.

Not live yet: it ships with everything else in Phase 9. Nothing needs you now.

## For the next agent

### 1. Next phase

**Phase 8, CR1** (Opus 5.6 / high): `/code-review` at high effort on the branch; findings become `CR1.x` in the plan. The plan's Phase 8 section lists what to look hard at. Out of scope: shipping (Phase 9).

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 7 is one local commit on top of `bff215a9`. **Nothing is pushed or deployed.**
- No migration, data change, environment variable, new endpoint or extra request. No added cost.

### 3. Decisions made here (the planner's; Andrew's are H1–H34)

- Mockup over plan text on the stats line (none).
- Results are saved only from `isFinalResultsWindow`. Before, a break's standings were saved too.
- Won = `viewerRank === 1` and points > 0 (before: first on the board, alphabetically among ties).
- The share launcher is styled from the final screen with `[&>button]` classes; its own look is unchanged elsewhere.

### 4. Files

| File | What |
|---|---|
| `components/live-trivia/FinalScreen.tsx` | Rewritten: played, didn't play, "Game over" |
| `lib/liveTriviaFinal.ts` | New, pure: `liveTriviaResult` (place words, points, won) |
| `lib/liveTriviaPhoneScreen.ts` | Final results show to everyone while the game is on (fault 1) |
| `app/trivia/live/page.tsx` | `FinalResults` replaces the phone's own count; loader; unavailable screen; error line at the top; no warning under a forfeit |
| `lib/socialShare/copyPresets.ts`, `components/social-share/StoryShareLauncher.tsx`, `SelfieCamera.tsx`, `StoryCaptureModal.tsx` | `SHARE_DESIGN_LABEL`, `SHARE_VICTORY_DESIGN_LABEL` replace "Use a design" |
| `scripts/live-trivia-screens.cjs` | New states `final-winner`, `unavailable`; waits on `aria-busy` |
| Tests | New `tests/lib.live-trivia-final.test.ts`; final-screen rows in `components.live-trivia-arriving`; labels in `selfie-first`, `share-pictures-stability`; one launcher in `share-win-button` |

### 5. Facts and traps

- `feat/funny-selfie-filters` also edits `StoryShareLauncher.tsx`: expect a small merge.
- `tests/browser/victory-selfie.mjs` had its labels updated but **was not run**.
- The server sends `viewerRank: null` to someone with no answer rows. A test game must too.
- `HightopLoader` with a `label` needs `showLabel` (`tests/owner-loader-contract.test.ts`).

### 6. Testing

| Check, 2026-12-30 | Result |
|---|---|
| `npm run live-trivia:screens` | 537 of 537; after the loader's label, 73 of 73 on the states re-run |
| `npm run live-trivia:iphone` | 14 of 14 |
| `npx vitest run --shard=N/4` | One failure (the loader label), fixed and its file re-run; all else passes |
| `npm run lint`, `npx tsc --noEmit` | Pass |
| TV files against `origin/main` | None changed |

**Not checked:** a real phone, the Android app's web view, a production build, a real game, the loader's picture (no yardstick state).

### 7. Waiting on Andrew

Nothing.

### 8. First steps

Read the plan's Phase 8. Diff with `git diff origin/main...HEAD`.
