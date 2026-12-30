# Funny selfie filters: Phase F-CR.2 handoff (2026-12-30)

## For Andrew

The last five things the review found are fixed, so all 11 are done. **Nothing is live, and the filters are still switched off.**

What changed for a player:
- **Swiping just as the funny filters load** moves one filter from where they were. It used to skip Crown or change the filter by itself.
- **After a flick of the filter row,** the old picture can't be sent under the new filter's name. While a picture is being shared, the row stays put.
- **In a group of three or four,** confetti, fireworks, hands and lasers stay off everybody's face, in the video too.
- **Closing the sheet** turns the camera off at once. It could stay on for up to 1.5 seconds.

The sharing and camera fixes help every game's selfies, not just Live Trivia's. I tested on a Mac, in Chrome and Safari's engine, not on a phone.

**Needed from you**
1. **F-Ship:** a real Live Trivia game at your own bar with your iPhone, and a second phone that finishes 4th or lower.
2. **Mad Genius:** a look at the [private page](https://claude.ai/artifact/5uFkdV75dxung5HD8f4fQS).
3. **Illinois (Q2),** before the filters go to every bar. Ask the lawyer about Texas and Washington too.

---

## For the next agent

### 1. Next phase: F-Ship (Opus 5.6 / medium)
Steps are in the plan, §7 "F-Ship": push the branch, one PR, CI once, merge with the switch on `own`, then Andrew's phone test, then `all`.
**Out of scope:** the moving clip (V1), new filters, and `all` before Q2 is answered.

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`, on `origin/main` `509073bf` (fetched 2026-12-30, not moved). This phase is the commit after `b12d19d8`. **Local only, not pushed.**
- No migration, data change, env var or deploy in this phase. Production has one unused column, `story_share_events.selfie_filter` (F4). `NEXT_PUBLIC_FUNNY_SELFIES` is set nowhere, which means off.
- `preview/funny-selfies-f1` still exists. Never merge it.

### 3. Decisions
Andrew asked for this phase on 2026-12-30, which was the OK it waited for. New in plan §3: G36 and G37. Also:

| Decision | Why |
|---|---|
| One kept-clear box per face, added to today's | One big box round everybody leaves no room for the effects |
| Only from three people on | For one or two, today's box already covers the faces, and their pictures must not change |
| The row is held for `busy`, not just `sharing` | In the app, Instagram Story goes through the plugin and never sets `sharing` |
| When filters go away under a finger, the swipe counts from House Lights | The same fault as R3 the other way round; not in the review |

### 4. Files
| File | What |
|---|---|
| `components/social-share/useFilterTray.ts` | `onHold` (R3); `touchedRef` tells a finger's scrolling from ours; `disabled` puts the row back (R6) |
| `components/social-share/StoryCaptureModal.tsx` | `passingBy` turns sharing off, in the panel too; `people` goes to both picture builders |
| `components/social-share/useShareDestinations.ts` | New `busy` |
| `lib/faceFilters/filters.ts` | `seatedFaces`: each face's box at its seat |
| `lib/socialShare/shareDesigns.ts` | `ShareDesignOptions.people` |
| `lib/socialShare/celebrationEffects.ts` | `CelebrationStage.faces` replaces `face` |
| `lib/socialShare/cameraSession.ts` | `isSideways` ends when the player leaves (R10) |
| `tests/funny-selfie-sheet.test.ts`, `selfie-first.test.ts`, `funny-selfie-drawing.test.ts`, `lib.socialShare.cameraSession.test.ts` | Unit tests |
| `tests/browser/funny-selfie.mjs` | `swiping`: R3, R6, R7, R10. New: `CASE=arriving,moving` runs single cases |
| `tests/browser/victory-selfie.mjs` | R6 with the usual three filters |
| `tests/browser/funny-selfie-review.mjs` | Deleted, as planned |

### 5. Traps
- The deleted script held the memory measurement (`CASE=memory`). If F-Ship finds the page reloading on his iPhone: `git show b12d19d8:tests/browser/funny-selfie-review.mjs`.
- `seatedFaces` uses 62 units above the eyes, 105 below and 62 each side. If a scene's face size changes, change it there. Caps, ears and hair may still have confetti on them.
- For Crown and Mad Genius (drawn on the player's own photo) effects still avoid only the middle of the picture, as with the usual filters. A friend near the edge can have confetti on them, as on `main` today.
- The graphics chip rounds a few faint points differently between two drawings of one group picture, so the group check allows a small difference.
- `victory-selfie.mjs` failed once on a layout check, with three browser runs at the same time; I didn't catch which check. The next 10 runs passed, six of them under the same load. If it fails in F-Ship, read the first line of the error.
- Don't run the whole unit suite beside lint and `tsc`: unrelated tests time out.
- The worktree's `node_modules` is a link to the main checkout's, which has no `@napi-rs/canvas`: `tests/promo-server-picture.test.ts` can't load and `tsc` gives two errors. Not from this branch; CI installs it.
- The traps in the F-CR.1, F-CR and F4 handoffs (§5) still hold.

### 6. Checks
```
npx vitest run tests/funny-selfie-sheet.test.ts tests/funny-selfie-drawing.test.ts tests/face-kit.test.ts tests/selfie-first.test.ts tests/lib.socialShare.cameraSession.test.ts tests/share-celebration-effects.test.ts tests/share-celebration-video.test.ts
node tests/browser/funny-selfie.mjs [folder]        # about 90 s; run it alone, it measures speed. ENGINE=chrome or safari, CASE=... for less
node tests/browser/victory-selfie.mjs [folder]
node tests/browser/face-tracker-privacy.mjs         # about 70 s, never skipped
npm run test; npm run lint; npx tsc --noEmit
```
**Results, 2026-12-30, on a Mac**
- **The new tests fail on the old code:** 14 unit tests, all four browser cases (run in Chrome), and the new step in `victory-selfie.mjs`. All pass now, in Chrome and Safari's engine.
- The three browser checks pass: 27 to 30 pictures a second, as before; only our own site was contacted.
- Full unit suite: 12,018 pass; one file can't load (`promo-server-picture`, §5). Lint clean. `tsc`: only the two errors in §5.
- Looked at: a Nerd group of four with Confetti, and with Fireworks and Clapping, as Story and Post. Every face is clear.

**Not run:** `npm run build`.
**Not checked:** any real phone, Android, a screen reader, a whole Live Trivia game with the switch on, and the row's feel under a real finger. The in-app Instagram path has only a unit test.

### 7. Waiting on Andrew
A time for the game at his own bar; his look at Mad Genius; Q2 before the switch goes to `all`.

### 8. First steps
1. `git fetch`; rebase if `origin/main` moved (`feat/live-trivia-phone-hierarchy` may land first), then run §6 and `npm run build` where `@napi-rs/canvas` is installed.
2. Tell Andrew that the row, the camera changes and the privacy wording reach every game at the merge; the switch covers only the funny filters.
3. `vercel env add NEXT_PUBLIC_FUNNY_SELFIES` for production with the value `own`, then push, PR, CI, merge.
4. On his iPhone, add to the plan's list: swipe while the filters load, flick the row then tap Instagram Story, and close the sheet as the camera opens.
