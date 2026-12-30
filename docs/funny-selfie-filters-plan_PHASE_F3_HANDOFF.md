# Funny selfie filters: Phase F3 handoff (2026-12-30)

## For Andrew

All six filters are now drawn and work in the selfie camera. **Nothing is live.** It is all on one branch on this Mac.

**Please look at Mad Genius:** [private page](https://claude.ai/artifact/5uFkdV75dxung5HD8f4fQS). You haven't seen it before. It is the player's own
photo and face, with wild white hair, a bushy moustache and chalk equations. F4 can start before you answer.

- **Faces set things off.** Eyebrows up: the brain swells, or Mad Genius's hair stands on end. Mouth open: Empty Head's lid flips and a moth gets out.
- **The dunce's chalkboard** shows one of three lines, picked at random when the selfie screen opens.
- **In a group,** the closest person gets the biggest brain, and nobody's hat hides a friend's face.
- **Dark bars:** the older drawings could turn a face almost black in a dim room. I fixed that. Dark skin in good light is not changed.
- **Post size:** the crown's tips are no longer cut off.

**Still needed from you:** a try on your phone once F4 can show it, and the Illinois question (Q2) before we ship. All of this ran on a Mac, so speed
and heat on a phone aren't known.

---

## For the next agent

### 1. Next phase: F4, the player's side (Opus 5.6 / high)
Scope is `docs/funny-selfie-filters-plan.md` §7 "F4": who gets which filter, loading sooner, the swipe tray, the on/off switch, the Illinois check, the
`selfie_filter` usage column, the privacy page and the store privacy answers. **Out of scope:** new art (unless Andrew asks for a Mad Genius change),
the moving clip (V1), and shipping (F-Ship).

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`, on `origin/main` `509073bf` (not moved on 2026-12-30).
- **Local only, not pushed.** 13 commits (`git log --oneline origin/main..HEAD`): the plan and F1 (8), camera shape, F2, F2.1, a docs note, F3.
- No database, env var, migration, deploy or production change.
- `preview/funny-selfies-f1` (the F1 test page, local and remote) is never merged. Andrew has tried it, so it can go once F4 has something newer for his phone.

### 3. Decisions
Andrew's are in the plan, §3. These are F3's; the first four are plan G28 to G31.

| Decision | Why |
|---|---|
| Mad Genius is an on-the-photo filter, like Crown | Andrew likes Crown best because the face stays theirs (G25) |
| Drawn in the real engine, with no mockup first | The hair is made on the phone, so a mockup would have been the same work twice. The F2 note asked for a mockup |
| A dark photo is brightened, up to 3.4 times, before drawing | Turned faces in dim light came out nearly black, which reads as blackface. **Don't remove or weaken it** |
| Somebody over a fifth out of the picture is left out of a whole scene | Their half-seen face came out smeared |
| Funny on-the-photo filters crop a Post higher (`focusY` 0.25) | The crown's tips were cut off. House Lights stays 0.35 |
| Eyebrows count as up from 29.5 and are fully up at 36; mouth from 12 to 38 (head units, eyes 100 apart) | The example faces rest at 22 to 28. **Tuned on a simulated photo, not on a real raised eyebrow** |

### 4. What changed, and how it fits together
| File | What |
|---|---|
| `lib/faceFilters/wildHair.ts` (new) | `wildHair(count)`: the wig, the same for everybody. `faceHair(points, pose)`: moustache and eyebrows from the player's own points. Nothing to download |
| `lib/faceFilters/facePainter.ts` | `geniuses`, `chalk`, `spaceBeside` (hair gets shorter towards a neighbor), `lookAround` and `lightSpots` (the dark-room fix), `ownPhoto`; the brain swell, lid and moth. `createFacePainter(files, luck)`: `luck` picks the chalkboard line |
| `lib/faceFilters/shaders.ts` | Hair, its shadow, `ROOM` (hair takes the photo's light), `brighten()` |
| `lib/faceFilters/filters.ts` | Id `genius`, name "Mad Genius"; `SEATS` redone for groups; `isWholeScene` is false for `crown` and `genius` |
| `lib/faceFilters/headShape.ts` | `eyebrowsUp`, `mouthWide`; points off the picture borrow the other half of the face |
| `lib/faceFilters/faceGeometry.ts` | `wholeFaces(faces, w, h)` |
| `lib/socialShare/selfieFiltersFor.ts` | 1st: Crown, Brainiac, Nerd, Mad Genius. 2nd and 3rd: the last three. **Still called by nothing in the app** |
| `lib/socialShare/shareDesigns.ts` | The Post crop |
| `scripts/face-filters/bake-art.mjs` | New `genius` job; the board and its words are now separate pictures |
| `public/face/v1/art/` | New `genius-chalk.webp`, `dunce-lines.webp`; `dunce-bg.webp` and `art.json` baked again |
| `scripts/face-filters/contact-sheet.mjs` | More test photos: one friend alone, three friends, dim, tilted, far, eyebrows up |

### 5. Traps
- **Art can change in `/face/v1/` only until F-Ship.** `/face/*` is cached for a year, so after that a change needs `/face/v2/` and `FACE_FILES`.
- The art folder may hold at most 1,300,000 bytes (a test pins it). It holds about 1,199,000 now.
- The same photo and filter must give the same file: `STILL_MOMENT` fixes the moment, and `luck` is picked once per opening. Opening the sheet again can change the chalkboard line.
- The wig is 9,000 strands in a saved photo; the live view and groups use 60% each. If a phone is slow, lower `WIG_HAIRS` first.
- One painter serves the live view and the photo: keep no state between paints.
- `lib/faceFilters` may not contain `console`, web addresses, storage words or canvas `filter` (tests check).
- `@napi-rs/canvas` isn't in the shared `node_modules`: two `tsc` errors and `tests/promo-server-picture.test.ts` fail for that reason only.
- Other sessions test on the same Mac. Check `uptime` before trusting a speed or a timeout. In the browser test, measure one engine at a time.
- The `/verify` skill covers venue game pages. For this feature, `funny-selfie.mjs` is the equivalent.

### 6. Checks
```
npx vitest run tests/funny-selfie-sheet.test.ts tests/funny-selfie-drawing.test.ts tests/face-filters.test.ts
ENGINE=chrome node tests/browser/funny-selfie.mjs      # then ENGINE=safari; needs a real GPU, under a minute for both
node scripts/face-filters/contact-sheet.mjs out.jpg [filters] [sizes] [photos] [width]     # about 5 s; look at it
node tests/browser/face-tracker-privacy.mjs            # about 70 s, never skipped
node tests/browser/victory-selfie.mjs                  # today's three looks
for i in 1 2 3; do npx vitest run --shard=$i/3 --maxWorkers=3 & done; wait     # full suite
```
**Results, 2026-12-30, on a Mac:**
- Full suite: 11,942 pass, 13 skipped, one file can't run (`@napi-rs/canvas`). It started just before the last changes to the group seats and the chalk; the six test files that cover those passed afterwards (105 tests).
- `npm run lint`: clean. `tsc`: only the two `@napi-rs/canvas` errors.
- `funny-selfie.mjs`: passes in both. Live pictures a second: Chrome 30 for Crown, Brainiac, Nerd and Mad Genius; Safari's engine 27, 28, 26 and 25.
- `face-tracker-privacy.mjs`: only our own site was contacted. `victory-selfie.mjs`: passes.
- Looked at by eye: all six filters, one, three and four people, Story and Post; dark and light skin, glasses, stubble; dim, tilted and far away.

**Not checked:** any real phone (speed, heat, the camera shape fix), Android, a real raised eyebrow, hats, bald heads, tall hair, full beards. The older
hair may show beside the wig on somebody with long or big hair; on the example woman it looks natural.

### 7. Waiting on Andrew
- His look at Mad Genius (page above). Doesn't block F4.
- Q2, Illinois: needed before F-Ship. Until he answers, F4 builds it as off there.
- A phone try of the new drawings and the camera zoom fix. He already tested the F1 page (smooth once running, slow to open), so don't ask for that again. The first good chance is F4's build on a preview, which needs `[preview]` in the commit message.

### 8. First steps for F4
1. `git fetch`; rebase if `origin/main` moved. The local branch `feat/live-trivia-phone-hierarchy` splits the Live Trivia page into screens (`components/live-trivia/FinalScreen.tsx`), where F4 connects. Neither is merged: keep F4's change there small, and expect a conflict for whichever ships second.
2. Read the plan's §7 F4, then `components/social-share/useFaceKit.ts` and `StoryCaptureModal.tsx` (its `filters` prop).
3. Build the switch and `selfieFiltersFor` hookup first, then the earlier loading, then the tray, then the migration and privacy page.
