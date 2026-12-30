# Funny selfie filters: Phase F1 handoff (2026-12-30)

## For Andrew

**Update, 2026-12-30:** you found the picture zoomed in far too much on your phone, but not on your laptop. The likely cause is how iPhones answer our
camera request. The test page now asks differently, and a **Camera** button compares three ways. Please try again and paste the speed test results.

The test page is built. It shows your five filters (Brainiac, Crown, Nerd, Dunce, Empty Head) live on the camera, with the swipe tray.
It is on a private preview address, not on the live site. Nothing players see has changed.

- **On my Mac it runs at 27 to 30 frames a second** with one face, and 23 to 28 with four. The target on your phone is 20.
- **It has not run on a real phone.** That is what you are checking.
- The face tracker reports to nobody. Two separate blocks stop it, and a test proves both work.

**What to do on your phone**
1. Open the link, tap **Open camera**, and allow the camera.
2. Swipe through all five. Move and tilt your head. Does the filter stay on, or trail behind?
3. Tap **Speed test** and hold the phone on your face for about a minute. Tap **Copy results** and paste them back.
4. Say whether the phone got hot, and which filters made you laugh.
5. If you can, try it once on cell data, once with a friend in the picture, and once in dim light.

Not possible yet: trying it inside the Hightop app. The app only opens our real website, so that waits until the filters are live.

---

## For the next agent

### 1. Next phase: F2, tracking inside the real selfie camera
**Do not start until Andrew has reported his F1 phone result.** The go rule is in the plan, §7 F1: at least 20 drawn frames a second on his iPhone,
no visible lag, ready within 5 s on cell data, not hot after a minute.
- **Passes:** do F2 as the plan's §7 F2 describes. Opus 5.6 / high.
- **Slow:** first turn the search down (see §4, "If the phone is slow"), push to the same preview branch, and ask him to try again.
- **Still bad:** draw on the captured photo only. Ask Andrew first.

F2 in short: an optional `faceArt` on `StoryRenderSpec`, painted by `storyCanvas.ts` after the photo, the same code for live, saved and video;
fallbacks (G13); load only when a funny filter is about to show.
**Out of scope for F2:** Mad Genius and final art (F3), who gets which filter, the tray in the real sheet, privacy page, switch (F4), the clip (V1).

**Camera shape (added after Andrew's first try).** Read T11 in the plan's §6 and step 0 of F2. The speed test report lists the size each request gives
on his phone: camera 1 = 1920×1080, camera 2 = 1080×1920 (what the real app asks for), camera 3 = 1440×1080. The page starts on 1 on a phone and moves on
by itself if the picture is sideways. Camera 2 sideways and camera 1 upright confirms T11. If all three are upright and it still looks zoomed, T11 is wrong: look
at the lens the phone picked. **Nothing in `lib/` was changed**; that waits for his result. Checked with made-up cameras in Safari's engine only.
With a face up to about 90% of the picture's width, only Crown changes with distance; the other four scenes stay right.

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`: **local only, not pushed**, based on `origin/main` `509073bf`.
  F1's code is commit `15c82df9`; this note and the plan update are the commit after it.
- Branch `preview/funny-selfies-f1`: pushed. It is the feature branch at `15c82df9` plus two commits, `00fdfc03` (the test page) and `9c3c8e56` (camera choices).
  **Never merge it and never open a PR from it.** Delete it, local and remote, once F1 is decided.
- The page's files, `scripts/face-filters/test-page/` and `public/face-test/`, exist **only** there. `tests/face-filters.test.ts` fails if `public/face-test` reaches the feature branch,
  so that one test fails on the preview branch by design.
- Preview address: `https://hightop-challenge-oytkwjid9-andrewserulnecks-projects.vercel.app/face-test/index.html`. It needs a Vercel login or a share link. Share links last 23 hours;
  make a new one with the Vercel tool `get_access_to_vercel_url` and give it to Andrew directly. **Don't write one in this public repo.**
- No database, env var, migration or production change.

### 3. Decisions made in F1
| Decision | Why |
|---|---|
| The 3D heads are **baked into pictures** on the Mac; the phone only adds them up | The lights and heads never change, so re-computing them every frame was waste. The plan's step 4 allowed this |
| Baked as separate layers: fixed light, × skin colour, × live face, × hair colour | Keeps any skin tone and the live face correct with no ray work on the phone |
| The Crown is a real 3D shape, not a picture | It has to turn with the head. One eighth is stored and drawn 8 times |
| **"In step"**: the frame shown is the one that was searched, so there is no lag. It switches to "glide" (draw every frame, predict up to 70 ms ahead) when a search takes over 56 ms, and back under 36 ms | Lag behind the head was the main go/no-go risk |
| The tracker runs in a module worker, `public/face/v1/tracker-worker.js`, plain JS | One static file gets its own security header; no bundler involved |
| Two outside-request blocks: the worker removes its own network functions before it loads the library, and `/face/*` is served with `connect-src 'self'` | G11. Each works alone |
| The page is a static file at `/face-test/index.html` | An address with a dot is already public in `proxy.ts`, so `proxy.ts` was not touched |
| Positions for 2, 3 and 4 people, in `filters.ts` `SEATS` | Mine; Andrew has not approved the 2 and 4 person ones |

Andrew's decisions G1 to G23 are in the plan, §3. Brain Loading stays dropped.

### 4. Files
| File | What |
|---|---|
| `lib/faceFilters/faceTracker.ts` | `canTrackFaces()`, `createFaceTracker({ delegate, maxFaces, timeoutMs })` → `detect(draw, w, h, time)`, `setMaxFaces`, `close()` (returns how many requests were blocked) |
| `lib/faceFilters/faceGeometry.ts` | Pure maths: `searchSquare` (middle square, moves up or down after a miss), `facesInPicture`, `withoutRepeats`, `createFaceFollower` (smoothing and prediction) |
| `lib/faceFilters/headShape.ts` | Head pose, turning the face to the front, expression pulls, mesh |
| `lib/faceFilters/filters.ts` | Filter ids, names, seats, `MAX_FUNNY_FACES` = 4 |
| `lib/faceFilters/facePainter.ts`, `shaders.ts` | WebGL2 painter: `createFacePainter(canvas)` → `prepare`, `keepFrame`, `showFrame`, `setWords`, `paint({ filter, faces, crop, time, mirrored, wipe })`, `dispose` |
| `public/face/v1/` | Google's tracker files, licence, worker and the baked art. The README there says where each came from |
| `scripts/face-filters/bake-art.mjs`, `bake-crown.mjs` | Remake the art from the approved mockup code. About 5 s |
| `next.config.ts` | `/face/:path*`: cached a year, plus the security header |
| `tests/face-filters.test.ts`, `tests/fixtures/face-examples.json` | 17 tests of the maths, files and policy |
| `tests/browser/face-tracker-privacy.mjs` | The outside-request test |

How a frame flows: camera → `keepFrame` uploads it → `detect` sends a 512 px square to the worker → follower smooths → `paint`.
`page.ts` on the preview branch is a working example of the whole loop.

**If the phone is slow:** in order, search every 2nd or 3rd frame and glide; `setMaxFaces(1)` until a second face is needed; a smaller search picture than 512 px; draw at 540 px wide.

### 5. Facts and traps
- **`/face/*` is cached for a year**, the worker and art included. Changing a file in `v1` won't reach a phone that has already opened it. Before release,
  use a new folder name; while testing on the preview, clear the phone's website data or open the new deployment's own address (each has its own cache).
- The app's `allowNavigation` covers only our own domains, so a preview address can't open inside it.
- Drawn faces need a real GPU: headless Chrome needs `--use-angle=metal --enable-gpu`, or everything looks ten times slower.
- Run `bake-art.mjs` as one process. Two at once overwrite each other's `art.json`.
- `next dev` with Turbopack rejects this worktree's linked `node_modules`. Use `npx next dev --webpack -p <free port>`. Port 3000 is Andrew's.
- Tests may not read files in `docs/` (`tests/build-skip-contract.test.ts`), which is why the face examples are in `tests/fixtures/`.
- Playwright's Safari engine needs a fake camera defined on `MediaDevices.prototype`.
- `/face/*` must stay in the immutable list in `tests/brand-logo-assets-contract.test.ts`.
- No fallback for phones without WebGL2: those can't run the tracker either, so they get today's looks (G13, built in F2).

**Left for F3's final art:** the baked pictures are about 2 pixels per unit, a little soft in a saved 1080 px picture; Dunce's shirts in a group stop above the
bottom edge (the words mostly hide it); with four people, Brainiac's back two faces are partly hidden; moths and dust are simpler than the mockup.
S1 is partly in: Empty Head's lid lifts when the mouth opens.

### 6. Checks
```
npx vitest run tests/face-filters.test.ts
node tests/browser/face-tracker-privacy.mjs      # about 70 s, both browser engines
npx tsc --noEmit && npx eslint .
node scripts/face-filters/bake-art.mjs           # only to remake the art
```
On the preview branch only: `node scripts/face-filters/test-page/build.mjs` rebuilds the page.

| Checked | Result |
|---|---|
| Art against the approved looks: solo, mirrored, 2 to 4 people, dark skin | Looked at every sheet; close match, same in Chrome's and Safari's engines |
| Speed on an M2 Max, one face, through the real Next server | Chrome 30/s (search 14 ms); Safari's engine 27 to 28/s (search 20 ms) |
| Speed, four faces | Safari's engine 23 to 28/s (search about 40 ms) |
| Outside requests | None with both blocks or either one. With both removed the tracker tried 3 in each engine, so the test can catch a leak |
| Deployed preview | Opens with no redirect; right security header, year-long cache, compressed. Chrome 29 to 31/s (search 15 to 19 ms), Safari's engine 27 to 28/s (search 14 to 20 ms), ready in 0.6 s on Wi-Fi, no outside requests |
| First download, measured on the preview | About **8.1 MB**: tracker 3.65 MB, face model 3.33 MB, art about 1 MB, the rest 0.14 MB. Within 5 s needs roughly 13 Mbps, so slow cell data will miss the target the first time |
| Unit tests | 233 pass in the files rerun after the last change. `tests/promo-server-picture.test.ts` fails because `@napi-rs/canvas` isn't installed in the shared `node_modules`; not from this work, and the cause of the only two `tsc` errors |

The full test run was overloaded and some unrelated files timed out; all of those passed when run again.

**Not checked:** any real phone (speed, heat, lag, cell data), Android, dim light, glasses, hats or tall hair under the crown, heads turned far to the side, inside the app.

### 7. Open questions
- **Andrew's phone result.** Blocks F2.
- **Q2, Illinois:** needed before F-Ship; the default is off there.
- Q3 and Q4 have defaults in the plan, §4.

### 8. First steps for F2 (Opus 5.6 / high)
1. Read his result against the go rule. Record the numbers in the plan, §6 T4, which still says no phone figure exists.
2. `git fetch` and rebase the feature branch on `origin/main` if it moved.
3. Read the plan's §5, §6 "Our code" and §7 F2, then `lib/socialShare/storyCanvas.ts` and `livePicture.ts`.
4. Write the "no `faceArt` means the same draw calls as before" test first.
