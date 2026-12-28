# Crowd Sourced typing, Phase 1 handoff (2026-12-28)

## For Andrew

- **Fixed, not live yet.** On simulated iPhones you can now read what you type in every round, in the app and in Safari.
- **The new check works.** It types on a simulated iPhone and reads the words off the picture. It failed on 8 of 8 game screens before the fix
  and passes on all of them after.
- **A bonus.** The same frame was also changing the game's look: a sideways phone stretched it edge to edge, and one long idea hid the others.
  It now looks the way the last plan designed it.
- "Name your team" was never affected.
- **Nothing needed from you.** Next is Phase 2, the simpler typing screen. Everything goes live together in Phase 3.

## For the next agent

### 1. Phase 2: goal and scope
Build the typing screen in the plan's "Phase 2" (T1, T2, T5): while the keyboard is up and this player has a box, show only the question, the clock beside
Back, the box right under the question, problem lines, and ideas. Out of scope: the screen with the keyboard down, scoring, clocks, the TV, the
tutorial, other games, `app/globals.css`, pushing (T3: one push, in Phase 3).

### 2. Starting state
- Worktree `.claude/worktrees/cs-typing`, branch `fix/crowd-sourced-typing`, from `origin/main` `119da55e`. Local commits only: the plan (`90ed47e1`) and
  this phase's. Nothing pushed or deployed. No database, env var or native change.
- `node_modules` is there now (an APFS copy). No `.env.local`, and it must not get one.

### 3. Decisions
- T1–T6 in the plan stand. T6 is built.
- The check types **"juggling"**, not the draft's "singing": "Singing" is a found answer in the made-up games, so the picture would hold it with the box hidden.
- The app is started again for every screen. Loading the next page in the same app is quicker but **hides the bug**: its keyboard is still up, so
  the page never scrolls, and a box that a player couldn't see shows. Tried, and unfixed screens passed. Don't speed it up that way.

### 4. Files
| File | What |
|---|---|
| `components/crowd-sourced/GameLayer.tsx` | New. The fix: a portal to `document.body`, `fixed inset-0 z-[80]`. While `useVenuePresence().isInteractionBlocked`, it is `invisible` and `inert`, so the "away from the bar" cover (inside the wrapper, z 70) shows. The game stays mounted |
| `components/crowd-sourced/CrowdSourced.tsx` | Uses `GameLayer`. `?moments` is now drawn inside the real `GameLandingExperience` (`initialPlaying`) |
| `components/crowd-sourced/fx/DevMoments.tsx` | New state `lobby-naming`: the real lobby with "Name your team", on a stand-in server |
| `scripts/crowd-sourced-iphone.cjs`, `npm run crowd-sourced:iphone` | The check. `judge()` decides pass or fail; `APP` and `SAFARI` list the states |
| `scripts/ios-typing-check/` | `Host/App.swift` (web view like the app's), `UITests/T.swift` (taps, types, saves pictures), `Read/main.swift` (Vision text recognition, runs on the Mac) |
| `tests/components.crowd-sourced-layer.test.ts` | Game outside the wrapper; the cover wins; typed words survive. Both fail without the fix |

### 5. Facts and traps
- **Build products can't be under `~/Documents`:** macOS tags files there and code signing fails. The script uses the system temp folder.
- The check's phones go through a small proxy in the script. It signs the player in, answers `/api` with `{}`, blocks other sites and hides Next's badge.
- Only one `next dev` can run per checkout. To run both checks at once, start one server and pass `--url http://localhost:<port>` to each.
- `.tp-page-main` styles (`max-width: 100%` and others) used to override the game's own widths. Inside the wrapper, 69 of 1,290 yardstick checks failed ("clock over
  misses") on the old code. The portal cleared them all. Players will see small layout changes with the keyboard down; that is the reviewed design.
- `GameLayer` needs `document`. `CrowdSourced` draws nothing until storage is read, so the server never reaches it. Keep that.
- In zsh, quote any URL with `?` in it.

### 6. Run and verify
```
npm run crowd-sourced:iphone                            # about 2 min; needs Xcode and two idle simulators
npm run crowd-sourced:iphone -- --only turn-answering --shots <dir>
npm run crowd-sourced:screens                           # 1,290 checks
npm run test; npm run lint; npx tsc --noEmit
```
Before the fix (same check, same states, `GameLayer` absent):
```
FAIL app    turn-answering         can't see the typed word
FAIL app    turn-answering-ideas   can't see the typed word
FAIL app    turn-teammate          can't see the typed word
FAIL app    steal-answering        can't see the typed word
FAIL app    tipoff-answering       can't see the typed word
FAIL app    closing-answering      can't see the typed word
ok   app    lobby-naming
FAIL safari turn-answering         can't see the typed word
FAIL safari tipoff-answering       can't see the typed word
9 screens: 1 readable while typing, 8 not.
```
After: 9 of 9 readable; yardstick 1,290 of 1,290; 11,832 tests pass (13 skipped); lint and typecheck clean. All nine iPhone pictures looked at by eye. The 1,290
yardstick pictures were compared by pixel with the old unwrapped page: 728 identical, 33 differ by more than 400 pixels, most of them banners frozen mid-landing. The
ones opened differed only by an animation frame or a clock second. In Chromium, with `/api` mocked: the real
cover over the game, and the real page from the tutorial through picking a side, the lobby and a sent answer to the Leave sheet.

**Not checked:** a real iPhone, Android (Phase 3), a production build, a real two-phone game, phones wider than 430 px beyond the yardstick's sizes.

### 7. Open questions for Andrew
None.

### 8. First steps for Phase 2 (Opus 5.6 / medium)
1. Read the plan's Phase 2, then `GameFrame.tsx`, `useGameFrame.ts`, `useSqueeze.ts`, `AnswerBox.tsx` and `CrowdSourcedGame.tsx`.
2. Give the keyboard its own answer in `useGameFrame.ts`, then move rows with `order-*`. Never remount `<AnswerBox>`.
3. Extend `judge()` with Phase 2's step 8 (word above the middle; no scores or pot), and see it fail before building the layout.
