# Funny selfie filters: Phase F2 handoff (2026-12-30)

## For Andrew

The five filters now work inside the real selfie camera: live, on the saved photo, on a photo picked from the phone, for one to four people, at
Story and Post size, and in the Animated Story.

- **Nothing is live yet.** It is all on one branch on this Mac. Players see it after F4 switches it on.
- **Camera zoom:** fixed on the branch. A phone held upright is asked for a wide picture, which it should turn upright itself. If the first picture
  still comes back sideways, it asks another way. This changes the camera for every game. **Not proved on a real iPhone.**
- **Crown comes first for the winner**, and the camera opens on it. I took "winners" to mean 1st place; 2nd and 3rd still open on Brainiac.
- **If a phone can't manage it** (too old, too slow, files not here in 8 seconds), the player gets today's three looks and no error.
- I made Dunce a little smaller and higher: "LIVE TRIVIA" was covering "I'm with stupid".

**Your phone test, 2026-12-30 (F1 page, older drawings):** smooth once running, "it works pretty well"; slow the first time it opens. The first wait is now a
step in F4 (plan, §7 F4, step 2). No speed numbers were reported, and the F2.1 drawings and the camera zoom fix haven't been tried on a phone.

**Your changes, same day (F2.1):**
- **Brainiac:** no scowl and no squeezed jaw. It is the player's own face now, and a little bigger.
- **Nerd:** a much bigger mouth and teeth, with big silver braces in pink and blue. They show only when the mouth is open.
- **Empty Head:** a natural face, and a bigger sign with "NEVER BEEN USED" across its full width.
- **Groups:** I moved people apart in these three, so all four faces show.

---

## For the next agent

### 0. F2.1, on top of F2 (read first; it overrides anything older below)
- Andrew's decisions are G25 to G27 in the plan. **No filter but Nerd may bend the face.**
- `lib/faceFilters/headShape.ts`: `EVIL` and the `evil` option are gone. `frontFace(..., pulls, mouth)`: `BIG_MOUTH` (1.65) swells the mouth and teeth; `VACANT` is only a small lift of the inner eyebrows; `chin` is now measured after the changes.
- `facePainter.ts`: braces are six even brackets sized by the mouth (`BRACKETS`). `shaders.ts`: hair colour is read at the real eyebrows (`browA` to `browC`), since they are no longer always raised.
- `evil.js`, `props.js`: the drawn head's jaw taper went from 0.30 to 0.06 and the live face now reaches almost to its own edge. That narrow jaw was most of the "squeezed" look. `heads.js` `signArt`: the new sign.
- `filters.ts` `SEATS`: new places for groups of three and four (Brainiac, Nerd, Empty Head), so no head covers another face.
- The art in `public/face/v1/art` was baked again **in the same folder**: v1 has never been on the live site, so no player has an old copy. After F-Ship, changed art needs `/face/v2/`. A phone that opened the F1 preview has old copies for that address only.
- Checked: contact sheet for one to four people, Story and Post; `funny-selfie.mjs` in Chrome and Safari's engine; results in §6. Not checked: a real phone, dim light, beards, a wide-open mouth at a steep angle.

### 1. Next phase: F3, Mad Genius and final art (Opus 5.6 / high)
Scope is the plan's §7 F3. **Out of scope:** the swipe tray, the switch, connecting it to Live Trivia, the privacy page, the usage column (F4), the clip (V1).

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`, **local only, not pushed**, on `origin/main` `509073bf` (which hadn't moved).
  F2 is two commits: the camera shape, then the filters with this note.
- No database, env var, migration, deploy or production change. `public/face/v1/` is unchanged.
- `preview/funny-selfies-f1` still holds the F1 test page and the old painter. Never merge it. Keep it until Andrew has sent his speed test, then delete it, local and remote.

### 3. Decisions
| Decision | Why |
|---|---|
| Crown opens first for 1st place (plan G24) | Andrew, 2026-12-30 |
| F2 went ahead without his phone numbers | He told us to start it. So the camera checks its own picture, and the live view measures its own speed |
| A funny look is House Lights' words and photo colors around the drawn face | One layout to keep right, and without a face it already is House Lights |
| A whole scene replaces the photo and its colors; Crown replaces only the photo, and the colors go over both | No jump in color when a face is lost for a moment |
| A slow live view keeps the frame and its faces together; if a search takes over 56 ms it draws every frame and guesses ahead | F1's design, unchanged |
| Too slow = under 12 pictures a second while the camera gives over a quarter more, **or under 5 searches a second**, for 3 s | The second half is mine: without it a phone could draw smoothly with the filter far behind |
| After 8 s the player is moved to House Lights. Loading goes on, the funny filters come back to the list, and nobody is switched back | A late tracker must not override a choice |
| Tracker or graphics lost: opened again once, then the usual three | Phones take the graphics chip back when another app needs it |
| A Post uses the Story's seats at 0.72 size (`POST` in `filters.ts`) | Mine; Andrew hasn't seen it |

### 4. How it fits together
| File | What |
|---|---|
| `lib/socialShare/cameraSession.ts` | `requestCameraSession(facing, signal)`: `UPRIGHT_PHONE` ways of asking, `isSideways` looks at the first picture |
| `lib/faceFilters/faceKit.ts` | `openFaceKit()` → `prepare`, `live`, `find(photo)`, `stillArtist(faces)`, `close`. One tracker and one painter a sheet |
| `lib/faceFilters/liveFaces.ts` | Follows the camera; `createPace` / `isTooSlow` judge the speed |
| `lib/faceFilters/faceTracker.ts` | New `detectStill(photo)`: middle, then higher, then lower. `setMaxFaces` is gone (unused) |
| `lib/faceFilters/facePainter.ts` | `paintOnto(context, input)`. Its own words and swipe wipe are gone: the shared renderer draws words, and F4's wipe must cover words too, so it belongs there |
| `lib/faceFilters/filters.ts` | `SEATS`, `stageOf(scene, people, height)`, `isWholeScene`, `STILL_MOMENT` |
| `lib/socialShare/storyCanvas.ts` | `spec.faceArt` + `faceArtist` in `prepareStoryPainter.paintBase`; `shownPart` is the crop everybody uses |
| `lib/socialShare/selfieFiltersFor.ts` | Who gets what, in order. **Nothing in the app calls it yet** |
| `components/social-share/useFaceKit.ts` | `useFaceKit` (loading, late, trouble) and `usePhotoFaces` |
| `StoryCaptureModal`, `StoryShareLauncher` | New optional `filters` prop. Absent = today's three, and nothing of the tracker is downloaded |

Face points live only on the photo object (`SelfieSource.faces`) and go when it goes.

### 5. Traps
- **Adding Mad Genius:** `FunnyFilterId`, `FUNNY_FILTER_NAMES`, `PIECES` and `paintOne` in the painter, `SEATS` if it is a scene, `isWholeScene` if it isn't, `selfieFiltersFor`, and the tests that list names.
- New or changed art needs a new folder (`/face/v2/`, `FACE_FILES`): `/face/*` is cached for a year.
- One painter serves the live view and the photo, so each paint must upload its own frame. Don't keep state between paints.
- `STILL_MOMENT` fixes the moment a photo shows, so the same photo and filter is the same file.
- The filter buttons wrap to two rows when there are six. F4's tray replaces them.
- The Mac was heavily loaded by another session. Timeouts under load are not failures: check `uptime`, then rerun.
- `@napi-rs/canvas` isn't in the shared `node_modules`: two `tsc` errors and `tests/promo-server-picture.test.ts` fail for that reason only.

**Seen, left for F3:** the logo sits on the back-right head or lid in a group (the hidden back row was fixed in F2.1); in a Post, the Crown's tips can be cut off when the player is near the top.

### 6. Checks
```
npx vitest run tests/funny-selfie-sheet.test.ts tests/funny-selfie-drawing.test.ts tests/face-filters.test.ts tests/lib.socialShare.cameraSession.test.ts
ENGINE=chrome node tests/browser/funny-selfie.mjs [folder for pictures]    # and ENGINE=safari; needs a real GPU
node scripts/face-filters/contact-sheet.mjs out.jpg [filters] [sizes]      # every filter on one sheet, about 10 s
node tests/browser/face-tracker-privacy.mjs                                # about 70 s
node tests/browser/victory-selfie.mjs                                      # today's three looks
```
**Results, 2026-12-30, on a Mac:**
- Full suite in two halves: 11,910 pass, 26 skipped. Ten listed failures: the missing `@napi-rs/canvas` file, and seven files that timed out while the Mac was overloaded; those seven pass when rerun together (273 tests).
- `tsc`: only the two `@napi-rs/canvas` errors. ESLint: clean on the touched files (not run on the whole repo).
- `funny-selfie.mjs`: Chrome and Safari's engine both pass: Crown first and drawn, saved photo, Story, Post, chosen photo, "No face found.", the usual three when the tracker can't load, nothing loaded for another game. The Animated Story was checked in Chrome only (the test Safari can't make video). Live speed: Chrome 30 a second; Safari's engine 21–28.
- `victory-selfie.mjs` and `face-tracker-privacy.mjs` pass; only our own site was contacted.
- Contact sheet looked at by eye: one face, and four faces, in every filter and both sizes.

- **After F2.1, same day:** full suite 11,935 pass, 13 skipped, one file can't run (the missing `@napi-rs/canvas`). `tsc` and ESLint as above. `funny-selfie.mjs` passes in Chrome (30 a second) and Safari's engine (24 to 26); `victory-selfie.mjs` passes. `face-tracker-privacy.mjs` was not rerun: the tracker's files didn't change.

**Not checked:** any real phone (the camera shape, speed, heat, lag), Android, inside the app, dim light, glasses or hats, the back camera on a real phone.

### 7. Waiting on Andrew
- The speed test from his phone. If camera 1 comes back sideways and camera 2 upright, the fix still works but opens the camera twice: swap the first two in `UPRIGHT_PHONE`.
- Q2, Illinois: needed before F-Ship. Q3 and Q4 have defaults in the plan, §4.

### 8. First steps for F3
1. `git fetch`; rebase if `origin/main` moved. Run the contact sheet to see where the art is.
2. Read the plan's §7 F3 and `docs/funny-selfie-filters-plan-mockups/README.md`.
3. Draw Mad Genius as a mockup and show Andrew before baking it.
