# Crowd Sourced: see what you type

**Status (2026-12-28):** Phases 1–3 done; they go live together with the merge of `fix/crowd-sourced-typing`. Next: Phase 4, Andrew's check on his iPhone.
CR1.1 (cosmetic, from the review) is awaiting Andrew's OK.
Handoff: [crowd-sourced-typing-plan_PHASE_3_HANDOFF.md](crowd-sourced-typing-plan_PHASE_3_HANDOFF.md).
Branch `fix/crowd-sourced-typing`, worktree `.claude/worktrees/cs-typing`.

Owner plan: [crowd-sourced-plan.md](crowd-sourced-plan.md). Read its **Standing rules** before any phase. This plan follows
[crowd-sourced-phone-clarity-plan.md](crowd-sourced-phone-clarity-plan.md) and replaces its P12 and part of P2 while a player is typing (T1).

## For Andrew

**What's wrong.** On an iPhone, opening the keyboard hides the answer box completely, in every round. It happens in the app and in Safari.

**Why.** The website adds about 80 px of empty space under every page on phones. When the keyboard opens, the iPhone scrolls down
into that space, and the frame around the game cuts off the game's bottom 80 px. That strip is the answer box and "Lock it".

**Why the last plan missed it.** Its checks opened the game on a test page without that outer frame, and with a pretend keyboard. The
phone also reports the box as visible when it isn't, so only a picture of the screen shows the problem.

**What you'll get.** While typing: the question, the clock, and the answer right under the question. Teammates' ideas show when there are any.
Everything else comes back when the keyboard closes.

**How it's guaranteed.** Three things: the game is no longer inside the frame that cuts it; the answer moves to the top half
of the screen; and a new check types on a simulated iPhone and reads the words off the picture, as a person would. It has to fail on
today's game before the fix counts.

**Cost:** none. No database change and no app store release: the apps load the website.

## Decisions

| # | Decision | Source |
|---|---|---|
| T1 | While typing, the phone shows only the question, the clock, the answer box with its button, and teammates' ideas when there are any. Back stays | Andrew, 2026-12-28 |
| T2 | While typing, the answer box is right under the question | Andrew, 2026-12-28 |
| T3 | Everything ships together: one push, one PR, one production build | Andrew, 2026-12-28 |
| T4 | He saw it on an iPhone, in the app. Android is checked too, but he hasn't reported it there | Andrew, 2026-12-28 |
| T5 | Lines that say something went wrong still show under the box while typing: "Reconnecting", a refused answer, and why to try again ("Already said. Try another.") | Planner. Without them the player types into a game that isn't listening |
| T6 | The game is drawn directly on the page (a portal to `document.body`), not inside `GameLandingExperience`'s boxes | Planner. It removes the cause for every phone, where removing the 80 px only avoids it |

**Out of scope:** the screen with the keyboard down, scoring, clocks, the TV, the tutorial, other games, the 80 px itself (`app/globals.css`, used by every page).

## Phases

| Phase | What | Model / effort | Why | Needs |
|---|---|---|---|---|
| **1** ✓ | The iPhone check, failing on today's code; then the fix (T6) | Opus 5.6 / high | iPhone keyboard behaviour is subtle, and the change moves every Crowd Sourced screen, the "away from the bar" cover included | Nothing |
| **2** ✓ | The typing screen (T1, T2, T5) | Opus 5.6 / medium | One layout, fully specified, but it's the frame every round shares, and a small mistake closes the keyboard mid-word | Phase 1 |
| **3** ✓ | Android check, code review, ship | Opus 5.6 / medium | Last check on a live game; usual steps | Phase 2 |
| **4** | Andrew's check on his iPhone | Andrew | Only a real phone settles it | Phase 3 live |
| **CR1.1** | Leaving Crowd Sourced shrinks into its card again (F1) | Sonnet 5.6 / medium | Small and fully specified; one guarded line in a helper that every game's Back uses | **Awaiting Andrew's OK** |

Commit after each phase locally. Push once, in Phase 3 (T3). Each phase ends with a handoff: `docs/crowd-sourced-typing-plan_PHASE_<N>_HANDOFF.md`.

## What was found (2026-12-28, on `119da55e`)

Tested in the iOS 27 simulator with real taps and typing, in a web view set up like the app and in Safari. The game's dev states
were drawn inside the real `GameLandingExperience`.

| Screen | Today | With T6 |
|---|---|---|
| Tip-Off, your turn, Steal, Closing Time (app view) | Box and button invisible | Both visible, typed word readable |
| Teammate sending an idea (app view) | Box invisible | Visible |
| Safari: Tip-Off, your turn | Box invisible | Your turn: visible. Tip-Off not tried with T6 |
| The same states without the wrapper (what the last plan tested) | Visible | – |

- **The chain:** `.tp-app-shell { padding-bottom: 5.75rem !important }` at 430 px wide and under (`app/globals.css:1293`) makes the page about 80 px taller than
  the screen. The keyboard scrolls the page to its end (`scrollY` 450, page 893 px, screen 812 px). `.tp-game-page` and
  `[data-venue-game-scroll]` in `components/venue/GameLandingExperience.tsx` are one screen high and clip, and the iPhone applies that clip to the
  `position: fixed` game inside them. What is past 812 px isn't painted.
- **Tried one at a time:** the portal fixes it; so does removing the padding. Changing only one of the clipping boxes, or
  `-webkit-overflow-scrolling`, doesn't.
- **`getBoundingClientRect` is wrong here:** it gave the invisible box as 384–436 of 443 px. **Never prove this fix with DOM measurements, jsdom or Playwright.**
- **Not affected:** Snatchphrase, seen in the same wrapper. It focuses with `preventScroll`.
- **Not tested:** Android; "Name your team" in the lobby; a real phone; phones wider than 430 px (no padding there, so probably fine).

## Phase details

### Phase 1 — The check, then the fix

1. **Finish `scripts/ios-typing-check/`** (saved from this investigation; it works, but is a draft). `Host/App.swift` is a web view like the app's, and
   `UITests/T.swift` taps the box, types "singing" and saves a picture. Add `scripts/crowd-sourced-iphone.cjs` and
   `npm run crowd-sourced:iphone`, which:
   - starts its own `next dev` on a free port, as `scripts/crowd-sourced-screens.cjs` does (never :3000, never with a `.env.local`), and passes the port to the test, where 4310 is written in now;
   - boots two simulators and splits the states between them. Four states on each took about 50 s. Shut down only the ones it booted;
   - **reads each picture with Vision text recognition** and fails unless the typed word, the question and an `m:ss` clock are all there above the keyboard;
   - covers Tip-Off, your turn, your turn with ideas, teammate, Steal and Closing Time in the app view, and Tip-Off and your turn in Safari.
2. **Test what players get.** In `components/crowd-sourced/CrowdSourced.tsx`, draw `DevMoments` inside the same wrapper as the real game, so
   `/crowd-sourced?moments&state=…` and `npm run crowd-sourced:screens` stop testing a page nobody sees. `initialPlaying` skips the tutorial.
3. **Run it and see it fail** on every state. Keep the output for the handoff. If it passes, the check is wrong: stop and fix the check.
4. **The fix.** A small `GameLayer` component in `components/crowd-sourced/`, in place of the `fixed inset-0 overflow-hidden bg-slate-950 text-[1rem]` div in
   `CrowdSourced.tsx`: the same div through `createPortal` to `document.body`. Lobby, games and game nights all sit inside it.
5. **Traps:**
   - **The "away from the bar" cover must still win.** `VenueAccessOverlay` is `z-[140]`, but inside the wrapper's own `z-[70]` layer, so a body-level layer above 70 hides it,
     and one below 70 is hidden by the wrapper. Put `GameLayer` above 70, and while `useVenuePresence().isInteractionBlocked` is true make it `invisible` and `inert`. Test it.
   - Keep it below `GlobalTransitionOverlay` (`z-[6500]`) and `AppUpdateRequired`.
   - Styles under `.tp-game-page` and `.tp-page-main` no longer reach the game. Compare every yardstick picture before and after (`-- --shots <dir>`).
   - The first render has no `document`; `CrowdSourced` already waits for storage before drawing the game.
6. **"Name your team":** open it in the iPhone check with a mocked lobby. If the box can't be seen, fix it here.
7. **Tests:** the game is not inside `[data-venue-game-surface]`; the cover hides the game and makes it inert, and the game comes back with its typed text.

**Done when:** the iPhone check failed before the fix and passes after; `npm run crowd-sourced:screens`, tests, lint and typecheck pass.

### Phase 2 — The typing screen

```
<                      (0:43)
What does everybody think they're
good at after three drinks?
[ singing_          ] [Lock it]
Already said. Try another.        <- only when something is wrong (T5)
Karaoke · Casey                   <- only when there are ideas
```

1. **When:** the keyboard is up **and** this player has a box. `useFrameMode` also says `typing` for any screen under 430 px, so give the keyboard its own
   answer. A short screen with no keyboard, and a player with no box, keep today's rows.
2. **What goes while typing:** scores, whose turn, pot, found answers. Clock moves beside Back. The question stays 18 px, or 16 px when long.
3. **Never remount the box.** Moving `<AnswerBox>` to another place in the React tree makes a new input, which closes the keyboard and may lose the word. Keep the tree
   as it is and move rows with Tailwind `order-*` in the frame's flex column. Test that the `<input>` is the same element before and after.
4. **Banners** cover `[data-area]`, which now lies below the box. "Your turn!" and the others must never cover the question, clock or box. With no room, leave the banner out; the sound and buzz stay.
5. `useSqueeze`: what gives way while typing is now only ideas, then the question's size. Remove steps nothing uses.
6. Screen readers still get `announcement()`.
7. **Update what pins the old rows:** the typing states in `scripts/crowd-sourced-screens.cjs`, `tests/components.crowd-sourced-layout.test.ts`,
   `tests/components.crowd-sourced-game.test.ts` ("the keyboard"), and "The phone screen" in the owner plan's Standing rules. Add there: any change to a Crowd Sourced typing screen or its
   wrapper needs `npm run crowd-sourced:iphone`.
8. In the iPhone check, add: the word is above the middle of the visible area; scores and pot are not in the picture; dragging the screen while typing doesn't hide the box;
   the box still works after an answer is sent and the next turn comes.

**Done when:** both checks pass for every state, with the 120-character question too; tests, lint and typecheck pass. Look at the pictures yourself.

### Phase 3 — Android, review, ship

1. **Android:** the `hightop_api36` emulator on this Mac. Same states, on-screen keyboard, in Chrome and in the app's web view if it can load a local page. Android shrinks the page
   instead of scrolling it, so it may never have had this bug. Say in the handoff what was seen.
2. **Code review** of the branch. Findings become remedial phases here, per `CLAUDE.md`.
3. Merge `main`, run everything, push, one PR, CI once, merge. No native release.
4. After the deploy, open the live page once and confirm that it loads. Update both plans' status lines.

### Phase 4 — Andrew's check

One game on his iPhone, in the app. In the Tip-Off, on a turn, when sending an idea, in a Steal and in Closing Time: can he read each letter as he types it?

### Phase CR1.1 — The exit animation (awaiting Andrew's OK)

Review of `119da55e..27761886`, 2026-12-28. One finding:

| # | Finding | Where | Kind | Severity | What happens | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | The exit animation moves the empty wrapper, behind the game | `lib/venueGameTransition.ts:586`, `components/crowd-sourced/GameLayer.tsx:20` | Introduced by Phase 1 (T6) | Cosmetic | Back from Crowd Sourced's first screen, after opening it from its card on Venue Home: the game stands still for 0.56 s, then Venue Home appears. It used to shrink into its card | Animate the game's layer | CR1.1 |

Measured in Chromium at 390 px after tapping Back: the wrapper went 390 → 137 px in 507 ms while the game stayed at 390.

1. **Test first**, in `tests/components.crowd-sourced-layer.test.ts` or a new test of `runVenueGameReturnTransition`: with a wrapper and a layer on the page and a saved
   card position (`sessionStorage`, `tp:venue:card-viewport:v1`), the element that is animated is the layer. It must fail before the fix. A page with no layer still animates `[data-venue-game-surface]`.
2. **Fix:** in `runVenueGameReturnTransition`, look for `[data-crowd-sourced-layer]` first, then `[data-venue-game-surface]`. The wrapper is solid and would show behind the shrinking
   game, so make it invisible for as long as the animation runs, and put it back in the same `finally` that restores the other styles.
3. Look at it in a browser at 0, 150, 300 and 500 ms. Check another game's Back too. Run `npm run crowd-sourced:iphone`, since this touches the layer.

## For the next agent

- **Start:** this worktree, branched from `origin/main` `119da55e`. It has no `node_modules`: make an APFS copy (`cp -cR`) from `.claude/worktrees/instagram-signup`, whose
  `package-lock.json` matched on 2026-12-28. It has no `.env.local` and must not get one.
- **Simulator:** build once with `xcodebuild build-for-testing`, then `test-without-building` per device. The first keyboard shows a "Continue" tip that must be tapped away. Values
  reach the test as `TEST_RUNNER_<NAME>`. macOS has no `timeout` command.
- **Hide Next's dev badge** (`nextjs-portal { display: none }`): it sits on the answer box.
- `next dev` warns that it can't resolve `./lib/textSizeFloor` from `tailwind.config.ts`. Styles still load.
- No more than two simulators at once on this Mac, and not while the full test suite runs.
- **First step:** Phase 1, step 1.
