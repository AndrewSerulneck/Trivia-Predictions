# Funny selfie filters: Phase F-CR.1 handoff (2026-12-30)

## For Andrew

Six of the 11 things the review found are fixed. **Nothing is live, and the filters are still switched off.**

What a player gets now when something goes wrong:
- **You're outside the picture** (a wide photo, standing to one side): it says "No face found." instead of quietly giving a plain picture.
- **You share to Instagram and come back:** the crown is still there, however many times you do it.
- **The face tracker stops:** it starts again by itself. Share comes back, after about 6 seconds in my test. If it can't start again, you get the normal picture after about 20 seconds.
- **One filter won't download on weak Wi-Fi:** only that one is missing. The others keep working, and tapping it tries again.
- **The phone's graphics chip can't run the tracker:** it uses the ordinary processor, so the filters still work.
- **A slow start:** the crown no longer drifts for the rest of the session.

I broke each of these on purpose, on a Mac, in Chrome and in Safari's engine. How often real iPhones do them isn't known; your phone test at your own bar covers that.

**Needed from you**
1. **A yes to F-CR.2,** the last five fixes: swiping onto the wrong filter, sending the old picture, confetti over faces in groups, the camera staying on for a moment, and one tidy-up.
2. **Mad Genius:** a look at the [private page](https://claude.ai/artifact/5uFkdV75dxung5HD8f4fQS).
3. **Illinois (Q2),** before the filters go to every bar. Ask the lawyer about Texas and Washington too.

---

## For the next agent

### 1. Next phase: F-CR.2 (Opus 5.6 / medium), only after Andrew's OK
Swiping, effects and camera: R3, R6, R7, R10, R11. Steps and tests are in the plan, §7 "F-CR.2"; findings in §10. R6 and R10 reach every game's selfies.
**Out of scope:** pushing, switching anything on (F-Ship), and the failure handling below unless one of your tests breaks it.

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`, on `origin/main` `509073bf` (fetched 2026-12-30, not moved). This phase is the commit after `73b3bb3f`. **Local only, not pushed.**
- No migration, data change, env var or deploy in this phase. Production still has one unused column, `story_share_events.selfie_filter` (F4). `NEXT_PUBLIC_FUNNY_SELFIES` is set nowhere, which means off.
- `preview/funny-selfies-f1` still exists. Never merge it.

### 3. Decisions
Plan §3, G34 and G35 are new. Also:

| Decision | Why |
|---|---|
| Drawings have a time limit too (8 s) | Not in the plan. A download that hangs left the player with Share off, the same as R4 |
| No message when a drawing doesn't come | G13. The ring and the picture already say it |
| When the engine is lost, Share goes off until the picture is drawn again | The old picture may have lost its filter. An animated Story is made again too |
| A tracker failure doesn't switch to the plain processor if the drawing engine went at the same time | Then the phone took everything back, which says nothing about the graphics chip |
| Once on the plain processor, it stays there until the sheet closes | Trying the chip again would fail again |

### 4. Files
| File | What |
|---|---|
| `lib/faceFilters/patience.ts` (new) | `within(ms, work)`: a time limit that starts again when the player returns to the page. `pageInFront()` |
| `lib/faceFilters/faceTracker.ts` | Searches: 5 s, first one 15 s. After one runs out the tracker is `silent` and turns down every later search at once |
| `lib/faceFilters/facePainter.ts` | `lost`: settles when the phone takes the engine; never for our own `dispose()` |
| `lib/faceFilters/faceKit.ts` | `openFaceKit(first, delegate)`, `lost`, `isLost`. `stillArtist` throws when it can't draw; false only means nobody is in the picture |
| `lib/faceFilters/faceGeometry.ts` | `facesDrawn(filter, faces, photo, crop, picture)`: the people a filter is drawn on in one picture |
| `lib/faceFilters/liveFaces.ts` | Trouble is `"slow"`, `"tracker"` or `"painter"`. The first two searches don't count towards the pace |
| `components/social-share/useFaceKit.ts` | `useFaceKit` reopens the kit (G35). `usePhotoFaces` returns `{ faceArtist, people }` or null |
| `components/social-share/useSelfiePicture.ts` | `SelfieSource.search` replaces `faces`: a finished search outlives its kit, an unfinished one doesn't |
| `components/social-share/StoryCaptureModal.tsx` | `onUndrawable`: the filter that gives way (G34) |
| `components/social-share/useFilterTray.ts` | Returns `moving`; the row follows a choice made elsewhere even while it slides to another place |
| `tests/face-kit.test.ts` (new), `tests/funny-selfie-sheet.test.ts`, `tests/funny-selfie-drawing.test.ts` | Unit tests for all six |
| `tests/browser/funny-selfie.mjs` | `failures`: R1, R2, R4, R5 and R8 in real browsers |

**For R7:** `photoFaces?.people` in `StoryCaptureModal.tsx` is the count you need. It already follows the four-person limit and the whole-scene rule (G30), and changes between Story and Post.

### 5. Traps
- **R3 and R6 touch `useFilterTray.ts`,** where `moving` was added. `StoryCaptureModal.tsx` waits for `!moving` before it replaces an undrawable filter; replacing it under a finger only gets it chosen again.
- One lost engine is said twice (by the browser's event and by the next live frame). `inUseRef` makes it count once. Don't call `setFailed` elsewhere.
- Worst case, a tracker that never answers even after reopening: 5 s, a reopen, then 15 s. Measured from the shutter to a shareable House Lights picture: 20 s in both engines, with nothing on screen saying why. The limits are the plan's; shorten them only with real phone numbers from F-Ship, since the first search on a slow phone is slow. Choosing House Lights works at once meanwhile.
- `funny-selfie-review.mjs` cases f1, f2, f4, f5 and f8 now show fixed behavior; f4 now measures that 20 s wait (`CASE=f4`). f3 and f6 still show R3 and R6.
- **Don't run the whole unit suite beside lint and `tsc`:** the computer overloads and unrelated tests (Crowd Sourced, Snatchphrase, Speed Trivia) time out. They pass when run alone.
- The worktree's `node_modules` is a link to the main checkout's, which has no `@napi-rs/canvas`. So `tests/promo-server-picture.test.ts` can't load and `tsc` gives two errors (that test and `lib/promo/server/renderPromoJpeg.ts`). Not from this branch; CI installs it.
- The traps in the F-CR and F4 handoffs (§5) still hold.

### 6. Checks
```
npx vitest run tests/face-kit.test.ts tests/funny-selfie-drawing.test.ts tests/funny-selfie-sheet.test.ts tests/selfie-first.test.ts tests/lib.socialShare.livePicture.test.ts tests/api.funny-selfies.test.ts tests/face-filters.test.ts tests/selfie-filters.test.ts tests/lib.socialShare.cameraSession.test.ts
node tests/browser/funny-selfie.mjs [folder]        # about 80 s; run it alone, it measures speed. ENGINE=chrome or safari for one
node tests/browser/victory-selfie.mjs [folder]
node tests/browser/face-tracker-privacy.mjs         # about 70 s, never skipped
CASE=f3,f6 node tests/browser/funny-selfie-review.mjs [folder]
npm run test; npm run lint; npx tsc --noEmit        # one after another
```
**Results, 2026-12-30, on a Mac**
- **The new tests fail on the old code:** 21 unit tests, and all five browser cases (run in Chrome). All pass now, in Chrome and Safari's engine.
- The three browser checks pass: 28 to 30 pictures a second, as before; only our own site was contacted.
- Full unit suite: every file passes except `promo-server-picture` (§5). Nine unrelated files timed out while everything ran at once, and passed when run again on their own.
- Lint clean. `tsc`: only the two errors in §5.

**Not run:** `npm run build`.
**Not checked:** any real phone, Android, a screen reader, a whole Live Trivia game with the switch on. The losses were made on purpose, so how iPhones really behave is still open (F-Ship: share to Instagram and come back twice).

### 7. Waiting on Andrew
His OK for F-CR.2; his look at Mad Genius; Q2 before the switch goes to `all`.

### 8. First steps
1. Make sure Andrew has said yes. `git fetch`; rebase if `origin/main` moved.
2. Read the plan's §7 "F-CR.2" and §10.
3. Run `CASE=f3,f6` to see two of the problems, then start with R3: write the failing test first.
