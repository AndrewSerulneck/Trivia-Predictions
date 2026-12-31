# Funny selfie filters for Live Trivia

**Status (2026-12-31):** the filters are live at every bar (F-Ship, 2026-12-30). **The moving clip (V1) is reviewed, fixed and shipped** by the V-Ship PR (`feat/funny-selfie-clip`). Left: Andrew's phone check, then E1 about 2027-01-13. Handoffs: [F1](funny-selfie-filters-plan_PHASE_F1_HANDOFF.md), [F2](funny-selfie-filters-plan_PHASE_F2_HANDOFF.md), [F3](funny-selfie-filters-plan_PHASE_F3_HANDOFF.md), [F4](funny-selfie-filters-plan_PHASE_F4_HANDOFF.md), [F-CR](funny-selfie-filters-plan_PHASE_F-CR_HANDOFF.md), [F-CR.1](funny-selfie-filters-plan_PHASE_F-CR.1_HANDOFF.md), [F-CR.2](funny-selfie-filters-plan_PHASE_F-CR.2_HANDOFF.md), [F-Ship](funny-selfie-filters-plan_PHASE_F-SHIP_HANDOFF.md), [V1](funny-selfie-filters-plan_PHASE_V1_HANDOFF.md), [V-Ship](funny-selfie-filters-plan_PHASE_V-SHIP_HANDOFF.md) (read this one first).
Branch `feat/funny-selfie-filters` (worktree `.claude/worktrees/funny-selfies`), merged by the F-Ship PR. The F1 test page is on `preview/funny-selfies-f1`, which is never merged.
**F2.1 done 2026-12-30:** Andrew's changes to Brainiac, Nerd and Empty Head (G25 to G27).
**F3 done 2026-12-30:** Mad Genius, final art for all six, and ideas S1 to S3. Andrew approved Mad Genius's look on 2026-12-30: [private page](https://claude.ai/artifact/5uFkdV75dxung5HD8f4fQS).
**F4 done 2026-12-30:** connected to Live Trivia behind `NEXT_PUBLIC_FUNNY_SELFIES` (missing means off), the swipe row, the usage column (applied to production) and the privacy page.
**F-CR done 2026-12-30:** nothing leaves the phone, memory levels off, other games keep their three looks. Findings: §10.
**F-CR.1 done 2026-12-30:** when the tracker, a drawing or the phone fails, the player is told the truth and can still share (R1, R2, R4, R5, R8, R9).
**F-CR.2 done 2026-12-30:** swiping never lands on the wrong filter or sends the wrong picture, effects stay off every face in a group, and the camera is let go at once (R3, R6, R7, R10, R11).
**F-Ship done 2026-12-30:** on for every bar, Illinois included (G38). **Not yet tried on a real phone:** the checklist is in the F-Ship handoff.
**V-Ship done 2026-12-31:** four review findings fixed (VR1 to VR4, §10). Clips have not been tried on a real phone.
**Next: E1**, about 2027-01-13.
**Andrew's phone, 2026-12-30 (F1 page):** smooth once running, slow the first time it opens (F4 step 2). Don't ask for that test again; the newer drawings, the swipe and the camera zoom fix get their phone test in F-Ship.
Six filters work in the real selfie camera: Crown, Brainiac, Nerd, Mad Genius, Dunce and Empty Head.

Each phase ends with `docs/funny-selfie-filters-plan_PHASE_<ID>_HANDOFF.md` and an update to this status line.
**This repo is public:** no partner names, customer counts or revenue here or in the handoffs.
Parent plan: [instagram-growth-plan.md](instagram-growth-plan.md) (Part A, the victory selfie). Its rules still apply.

## 1. Summary for Andrew

After a Live Trivia game, the selfie camera opens with a funny filter that follows the player's face.

| Filter | Who gets it | What it does |
|---|---|---|
| **Brainiac** (opens first for 2nd and 3rd) | Top 3 | Their own natural face under a giant pulsing brain in a glass dome, in a villain's collar with lightning |
| **Crown** (opens first) | 1st place | Their real photo with a jeweled gold crown, sparkles and gold confetti |
| **Nerd** | Top 3 | A full scene: huge taped glasses that magnify the eyes, a giant grin with big colorful braces, bow tie and a spinning propeller beanie, in a library |
| **Mad Genius** | Top 3 | Their real photo with wild white hair, a bushy moustache and chalk equations floating by |
| **Dunce** (opens first) | 4th and below | Their live face on a cartoon body: dunce cap, "I'm with stupid" T-shirt, arrow pointing up at them |
| **Empty Head** | 4th and below | A full scene: the top of the head is hinged open and hollow, with moths flying out and a "For rent. Never been used" sign, in an empty desert |

- **Switching is like Snapchat:** swipe the picture, or a row of round filter buttons along the bottom. The one in the ring is on, and tapping the ring takes the picture.
- The three looks we have now stay, a swipe away, so nobody has to post themselves as the dunce.
- The bar's name, the result and our logo stay on every picture.
- It starts as photos. A short moving clip comes second.
- The phone does the work, so there is no fee per selfie. **Photos never leave the phone** unless the player shares them.

**Three things I found while testing**
1. **The face tracker reports to Google.** It is Google's free tool, and it sends a tiny usage report (136 bytes in my test; no picture and no face
   points). I blocked it and the tracker still worked. The plan blocks it and has a test that proves it stays blocked.
2. **Groups need care.** Given the whole photo, it missed one of four people and counted another twice. Given just the middle of the photo, it
   found all four.
3. **It has only run on a Mac.** Speed on real phones is the main unknown, so F1 is a test page for your phone, before anything else is built.

**What needs you:** a game at your own bar with your iPhone, when you have time.

## 2. Phases, model and effort

| Phase | What | Who | Model / effort | Why this level |
|---|---|---|---|---|
| **F1** | Private test page: the five filters drawn so far, live on a phone, with the swipe tray | Agent, then Andrew's phone | Opus 5.6 / high | Decides whether the rest is worth building; new technology on phones |
| **F2** | Face tracking inside the real selfie camera: live, saved photo, chosen photo, groups | Agent | Opus 5.6 / high | Shared picture renderer used by every game and prize |
| **F2.1** (done) | Andrew's changes: natural faces in Brainiac and Empty Head, bigger mouth and braces on Nerd, a readable sign | Agent | Opus 5.6 / high | Same drawing engine as F2 |
| **F3** (done) | Mad Genius, and final art for all six filters | Agent | Opus 5.6 / high | Being funny and well drawn is the point; six drawings on one engine |
| **F4** (done) | Who gets which filter, the swipe tray, loading, fallbacks, privacy page, usage count, on/off switch | Agent | Opus 5.6 / high | Live game screen, a small migration, and privacy wording |
| **F-CR** (done) | Code review of F2–F4; fixes become F-CR.1… | Agent | Opus 5.6 / high | One review for the batch |
| **F-CR.1** (done) | When the tracker, a drawing or the phone lets us down, the player is told the truth and can still share (R1, R2, R4, R5, R8, R9) | Agent | Opus 5.6 / high | Failure handling across the tracker, the drawing engine and the sheet |
| **F-CR.2** (done) | Swiping never lands on the wrong filter or shares the wrong picture; effects stay off faces; the camera is let go at once (R3, R6, R7, R10, R11) | Agent | Opus 5.6 / medium | Reaches every game's selfies, but each fix is small and spelled out |
| **F-Ship** (done; phone test later) | Push, PR, CI, merge, on for everyone | Agent + Andrew's phone | Opus 5.6 / medium | Staged switch-on, plus the store privacy answers |
| **V1** (done) | Moving clip: a few silent seconds of the player with the filter on | Agent | Opus 5.6 / high | Live camera, tracking and video encoding all at once on a phone |
| **V-Ship** (done; phone check later) | Review and ship the clip | Agent + Andrew's phone | Opus 5.6 / medium | A small batch, so review and ship are one phase |
| **E1** | Two weeks after F-Ship: which filters get shared, and the bandwidth used | Agent | Haiku 5.5 / low | Read numbers and report |

**Order:** F1 → (Andrew tries it) → F2 → F3 → F4 → F-CR → F-CR.1 → F-CR.2 → F-Ship → V1 → V-Ship. E1 falls whenever its date comes.
**Batches:** F2 to F-Ship are one branch, one PR, one deploy. V1 and V-Ship are a second. Phases commit locally with `npm run test`,
`npm run lint` and `npx tsc --noEmit` green. F1 is the one exception: it needs a preview build that a phone can open.

## 3. Decisions

| # | Decision | From |
|---|---|---|
| G1 | Live Trivia only. | Andrew, 2026-12-29 |
| G2 | 1st, 2nd and 3rd get the smart filters; 4th and below get the other set. | Andrew, 2026-12-29 |
| G3 | The dunce is the player's live face on a **fake body** wearing the shirt and cap: one filter, not two. | Andrew, 2026-12-29 |
| G4 | The camera **opens on the funny one**: Crown for 1st place (G24), Brainiac for 2nd and 3rd, Dunce for everyone else. | Andrew, 2026-12-29 and 12-30 |
| G5 | Photos first; the moving clip second. | Andrew, 2026-12-29 |
| G6 | Extras: Mad Genius and Empty Head. **Not** Potato, and not Brain Loading (G23). | Andrew, 2026-12-29 and 12-30 |
| G7 | House Lights, Champion Card and Bar Print stay, after the funny ones. Adds to I24, for Live Trivia only. | Andrew, 2026-12-29 (told; no objection) |
| G8 | Ties share a place (1, 2, 2, 4), so more than three people can be "top 3". In a game of three or fewer, everybody is. | Planner; the game already ranks this way |
| G9 | No final place known: no funny filters; the camera opens on House Lights as today. | Planner: never call someone a dunce by mistake |
| G10 | A score of zero gets the 4th-and-below set, whatever the place. | Planner: in a tiny game, zero points can still be "2nd" |
| G11 | The tracker runs on the phone, from **our own copy** of its files, and **may not contact any other server**. | Planner; keeps I6 true |
| G12 | Face points are never stored, logged or sent. They are dropped with the photo. | Planner |
| G13 | If tracking can't load, is too slow or isn't supported, the camera still works with today's three looks and no error. | Planner, follows I5 |
| G14 | Tests and examples use only AI-made people, never a real person's photo. | Planner |
| G15 | The look is **Mixed**: realistic Nerd on the real face, cartoon Dunce body. Nerd was later changed by G19. | Andrew, 2026-12-29 |
| G16 | The first Brainiac is rejected ("doesn't look good"). It becomes an **evil genius that takes over the whole frame**: only the player's face is kept. | Andrew, 2026-12-29 |
| G17 | Brainiac's head is **B, Glass dome** (`mode` 2 in `evil.js`). Veiny is out. | Andrew, 2026-12-30 |
| G18 | New filter: **a crown for when they win**. | Andrew, 2026-12-30 |
| G18a | "Win" means 1st place in Live Trivia; everyone tied for 1st gets it. It sits on the real photo, hair and all. In a group, everyone gets one. It opens first (G24). | Planner; approved by Andrew 2026-12-30 |
| G19 | He asked for a better-looking Nerd to match Brainiac. It becomes a **whole scene**: glasses, beanie, braces, bow tie, library. | Andrew asked; approved 2026-12-30 |
| G20 | "DUNCE" must stay inside the cap. Fixed in `art.js` `capWord`: each row fits the cone and follows the brim. | Andrew, 2026-12-30 |
| G21 | **Easy switching, like Snapchat:** swiping, with the player's filters in a horizontal list along the bottom. | Andrew, 2026-12-30 |
| G21a | The list is a tray of round pictures. The middle one is in the shutter ring: it is the filter that is on, and tapping it takes the picture. Swiping the picture and swiping the tray move together, and the next filter wipes over the last as the finger moves. It stops at both ends (today's swipe wraps round). It replaces the word buttons for **every** game's selfies, so there is one control. | Planner; approved by Andrew 2026-12-30 |
| G22 | Empty Head is a **whole scene** (`kind` 2): hollow skull with a hinged lid, moths, cobweb, "For rent" sign, desert with a tumbleweed. | Andrew asked for it; approved 2026-12-30 |
| G23 | **Brain Loading is dropped: "It's creepy."** Don't build it or bring back a version of it. 4th and below get Dunce and Empty Head. | Andrew, 2026-12-30 |
| G24 | **Crown is the first filter winners are offered**, so the camera opens on it. Read as 1st place, which is who gets Crown (G18a); 2nd and 3rd still open on Brainiac. | Andrew, 2026-12-30 |
| G25 | **Keep the player's own face.** Crown is the favorite because the face stays theirs. Brainiac: no scowl, nothing narrowed, less evil, all else kept. Empty Head: distort less. Replaces the "scowling" part of G16. Applies to Mad Genius too. | Andrew, 2026-12-30 |
| G26 | **Nerd is exaggerated on purpose:** much bigger mouth and teeth, big obvious braces. | Andrew, 2026-12-30 |
| G27 | Empty Head's "Never been used" must be readable on a phone, in groups too. | Andrew, 2026-12-30 |
| G28 | **Mad Genius is drawn on the player's own photo:** only the hair, eyebrows, moustache and chalk are added. | Planner (F3); Andrew to look |
| G29 | **A dark photo is brightened before a filter is drawn on it.** Before this, turned faces in a dim room came out nearly black in a whole scene. It is judged by the brightest spots on the face, so dark skin in good light is not changed. Never remove it. | Planner (F3) |
| G30 | In a whole scene, somebody more than a fifth out of the picture is left out, unless nobody else is there. | Planner (F3) |
| G31 | S1 to S3 are in. Mad Genius joins S1: eyebrows up, and the hair stands on end. | Q4's default; Mad Genius's part is the planner's |
| G32 | A funny filter joins the row only once it can be drawn, and the camera never changes filter by itself after the player picks one, takes or chooses a photo, or starts the timer. | Planner (F4) |
| G33 | ~~A bar with no state on file doesn't get the funny filters.~~ Replaced by G38. | Planner (F4), from Q2's default |
| G34 | A filter whose drawings don't come within 8 s gives way to the last look the camera could draw, or House Lights under a finished photo. No message: the ring shows it (G13). Tapping it asks again. | Planner (F-CR.1) |
| G35 | When the tracker or the drawing engine stops, it is opened again, unless it also stopped in the last 30 s; then the usual three looks are all there is until the sheet is opened again. | Planner (F-CR.1) |
| G36 | A finger that starts to move the picture, the ring or the row has chosen: filters that arrive then join the row and change nothing. | Planner (F-CR.2) |
| G37 | While the ring names another filter than the finished picture has, sharing is off; while a picture is being shared, the row goes back and stays. | Planner (F-CR.2) |
| G38 | **On in every state, Illinois included.** Similar companies offer similar features there. A state is turned off by adding its code to `FACE_LAW_STATES` (`lib/faceFilters/faceLaw.ts`). | Andrew, 2026-12-30 |
| G39 | **Shipped to every bar without the phone test**, skipping the `own` stage; he will test later. | Andrew, 2026-12-30 |
| G40 | Mad Genius's look is approved. | Andrew, 2026-12-30 |
| G41 | The clip is made **live**, while the filter runs. Filming first and drawing afterwards wasn't needed on the Mac; a phone hasn't been tried. | Planner (V1) |
| G42 | **Clip** is offered to players who get funny filters (Live Trivia), with any look in their row, the usual three too. Other games: not yet. The one switch turns it off with the filters. | Planner (V1), from G1 |
| G43 | A clip keeps the filter it was filmed with and is always a Story. So its review has no filter row, size or effects. | Planner (V1) |
| G44 | 3.5 s moving, then the last picture held for 1 s. Tapping the ring ends it early: 1 s or more is kept. | Planner (V1), from "about 4 seconds" |
| G45 | A clip whose filter is lost on the way is given up, never offered without it. | Planner (V1), follows §9 |

## 4. Questions for Andrew

| # | Question | If you don't answer |
|---|---|---|
| **Q2** | Illinois and its law about face scans. | **Answered 2026-12-30:** the filters stay on there (G38) |
| **Q3** | Should a bar be able to turn the dunce set off? | No. Players can already swipe away |
| **Q4** | Which of the ideas below do you want? | S1 to S3 are built (F3); S4 to S6 out |

**Ideas**

| # | Idea | Cost to add |
|---|---|---|
| **S1** | **Faces trigger things.** Raise your eyebrows and the brain swells. Open your mouth and the lid flips and the moth escapes. The tracker already reports both. | Built in F3 |
| **S2** | **The chalkboard changes.** Behind the dunce, a different line each time: "I will study before trivia." "Pluto is not a dog." "I will not shout wrong answers." | Built in F3 |
| **S3** | **Groups join in.** Everyone in the photo gets the filter, up to four. In Brainiac the player nearest the camera gets the biggest brain. | Built in F3 |
| **S4** | **Dead Last.** Last place gets a gold-plated dunce cap. | Medium: the phone isn't told how many people played |
| **S5** | **Winner and dunce together.** One photo: a brain on the winner, the cap on their friend. | Medium: a player would tap a face to choose |
| **S6** | The same idea for Speed Trivia. | Small once this is live |

---

# For agents

## 5. Where things are (checked 2026-12-29, `origin/main` `509073bf`)

| What | Where |
|---|---|
| Filter registry, order and default | `lib/socialShare/selfieFilters.ts` (`SELFIE_FILTERS`, `SELFIE_FILTER_ORDER`, `DEFAULT_SELFIE_FILTER`, `buildSelfieLayout`); names in `copyPresets.ts` `SHARE_FILTER_NAMES` |
| The one renderer | `lib/socialShare/storyCanvas.ts` (`prepareStoryPainter` → `paintBase`, `paintDesign`, `paintContent`; `paintStoryPicture`) |
| Live camera drawing | `lib/socialShare/livePicture.ts` `startLivePicture`: 720 px wide, once per camera frame; `paintBase`, then a cached `still` layer |
| Where it mounts | `components/social-share/CameraViewport.tsx`; uncovers the plain camera if a filter takes over 500 ms |
| Sheet, capture, filter choice | `StoryCaptureModal.tsx` (`filter` state, `takePicture`, `onPhotoChosen`, `liveSpec`, `selfieSpec`); `SelfieCamera.tsx` `filterAfter`; `SharePictureControls.tsx` `FilterPicker` |
| Saved picture | `useSelfiePicture.ts`: redraws from the still `source.canvas` when the spec changes |
| Animated Story | `celebrationVideo.ts`: the photo is painted once and held; only effects move |
| Result | `app/trivia/live/page.tsx` ~343 `liveTriviaStorySharePayload`: `finalRank` (from `viewerRank`), `finalPoints`, `isChampion` |
| Ranking | `lib/liveShowdownEngine.ts` ~2530: competition ranking. The board sent to phones stops at 10 people, so the player count isn't known there |
| Usage events | `lib/analytics.ts` → `app/api/analytics/events/route.ts` ~311 → `story_share_events` (`picture_kind` selfie / photo / design) |
| A bar's state | `lib/alcoholPrizeGuard.ts` `readVenueState(venueId)`, server only |
| Tests that pin today's filters | `tests/selfie-filters.test.ts`, `selfie-first.test.ts`, `share-celebration-effects.test.ts`, `share-celebration-video.test.ts`, `share-designs.test.ts`, `lib.socialShare.livePicture.test.ts`; browser run `node tests/browser/victory-selfie.mjs` |
| Example art | `docs/funny-selfie-filters-plan-mockups/` (read its README first) |

## 6. Facts and traps

**The tracker:** `@mediapipe/tasks-vision` 1.5.0 (Apache-2.0) with `face_landmarker.task`. 478 points per face, 52 expressions, optional head pose.
Runs were in headless Chromium on a Mac, CPU.

| # | Fact | How known |
|---|---|---|
| T1 | It POSTs usage metrics to `https://odml.pa.googleapis.com/v1/log` (first flush within 60 s or on `close()`). Google's notice says **we** must get users' informed consent where the law requires it. Input images are not sent. | Package README and source; captured: 1 request, 136 bytes |
| T2 | With `connect-src 'self' blob: data:` it made no outside request and still tracked. | Tested |
| T3 | Whole 1080×1920 group photo: 3 of 4 people found, one of them twice. `numFaces` 6 or 8 didn't help. Middle 1080×1080 square: all 4, no duplicate, 56 ms against 113 ms (single runs). | Tested |
| T4 | VIDEO mode, 1080×1920 group: about 39 ms a frame, median. **No phone figure exists**; the F1 page's speed test gives one. In the real share sheet (F2), one face: Chrome 30 pictures a second, Safari's engine 25 to 27. | Tested on the Mac |
| T5 | Download: WASM 13.8 MB, about 3.8 MB gzipped; model 3.76 MB; JS about 50 KB gzipped plus a 345 KB loader. About **8 MB on first use** (7 MB since F4), then cached. F1, on the preview: 8.1 MB sent, our art included. | Measured |
| T6 | Only `vision_wasm_internal.*` or its `_module_` twin is needed. Don't ship `mask_tracker_*` (18 MB each). There is no build for phones without WASM SIMD: feature-detect, then G13. | Package contents |
| T7 | Points stop at the forehead and jaw. Hair, ears, neck and shoulders aren't tracked, so cap, brain and hair are placed from the head's size and tilt. | Model |
| T9 | The evil-genius head (`evil.js`) draws in WebGL2. The whole 1080×1920 picture took about 50 to 65 ms on an M2 Max, JPEG encoding included. **Too heavy to run as is on a phone**; see F1 step 4. | Measured on the Mac |
| T10 | A face turned well to the side has little picture on its far side. The example borrows the near side, mirrored. Good up to about the angle of the woman in `group.jpg`; beyond that is untested. | Tested on 4 AI-made faces |
| T11 | **Likely, not yet confirmed on his phone:** an iPhone held upright can answer a request for a tall camera picture (1080×1920, what `lib/socialShare/cameraSession.ts` asks for) with a sideways 1920×1080 one. Its middle strip fills the tall frame at about 3 times the zoom, so the tracker sees no whole face and Crown runs off the top. A wide request (1920×1080) comes back upright. If so, **today's live selfie camera is zoomed in too**. F2 fixes it on this branch without needing to know which: it looks at the first picture and asks another way if it is sideways. | Reported in [WebKit bug 323550](https://bugs.webkit.org/show_bug.cgi?id=323550) and [Apple's forum](https://developer.apple.com/forums/thread/844826) (no reply from Apple); reproduced with a made-up camera |
| T12 | Google's face model works without its expressions part (`face_blendshapes.tflite`, 0.96 MB) and gives the same points. First open to Crown on a simulated 12 Mbps connection: 5.5 to 5.8 s, was 6.0 to 6.3 s; again: under 0.6 s. | Measured on the Mac, F4 |
| T13 | Changing the size of the drawing engine's canvas is slow. The clip (1080) and the screen (720) are drawn in turn, so while filming both ask for 1080 (`pixels`). With the processor 6 times slower: Mad Genius 16 pictures a second without this, 23 with it. | Measured in Chrome on the Mac, V1 |
| T14 | Playwright's Safari engine now makes H.264 video, so clips are tested in both. | Tested, V1 |
| T8 | `detectForVideo` blocks its thread. Run it in a Web Worker. | Google's docs |

**Our code** (as it was before F4; `FilterPicker` and `filterAfter` are gone, see the F4 handoff)
- Canvas `filter` is banned (`selfie-filters.test.ts`; Safari). The examples use it. Make soft shadows with gradients, `shadowBlur`, or
  small canvases scaled up (`createBlurrer`), prepared once and not per frame.
- The words' layer sits on its own canvas, so blend modes there have nothing to blend with. Face art belongs in the photo base, under the words.
- The live view is mirrored; the saved picture isn't. Track the **unmirrored** frame and mirror only when painting. "DUNCE" and
  "I'M WITH STUPID" must read correctly in both.
- iPhones cap total canvas memory: reuse canvases and set their width to 0 when done, as `startLivePicture` does.
- `filterAfter`, `FilterPicker` and several tests loop over the global `SELFIE_FILTER_ORDER`. The order must become a function of the result.
  Every other game must keep exactly today's three.
- `selfie-filters.test.ts` says a filter never names a game. Keep that: the result decides the set, outside the filter file.
- Chalkduster and Marker Felt are Mac fonts. Draw the lettering as paths, or add an open-licence font to `public/fonts/picture/`.
- A page only a signed-in player can reach is gated by `proxy.ts`. Don't change its default.
- `docs/instagram-growth-plan.md` in the main checkout is an old untracked copy. Read `origin/main`'s.

## 7. Phase details

### F1 — Private test page

**Goal:** Andrew holds his phone up and laughs, and we know the speed. Throwaway UI, reusable tracker.
1. `lib/faceFilters/faceTracker.ts` and its worker: load, `detect(frame)`, `close()`. Middle-square crop (T3), map points back to the full
   frame, drop a face whose centre lies inside another's box, smooth between frames. Try the GPU and CPU options.
2. Block outside requests (T1): the worker refuses any other origin before it loads the library, **and** its script is served with its
   own `Content-Security-Policy: connect-src 'self'`. If a worker proves impossible on iPhones, stop and rethink the block; never ship without it.
3. Files copied from the npm package into a versioned folder (`public/face/v1/`) with the immutable cache header used for
   `/fonts/:path*` in `next.config.ts`. Record the licence. Check the size actually sent, and that WASM is compressed.
4. **Brainiac's speed is the hard part.** `evil.js` walks a ray through a 3D shape for every pixel of every frame. Don't port that. Work the head out
   once (shape, surface direction, folds, veins) into a few small pictures, then each frame only light those pictures, add the pulse and lay the live
   face on top. If a phone still can't keep up, use a ready-made head picture tinted to the player's skin.
   Nerd, Crown and Empty Head (`props.js`) are drawn the same way and need the same treatment. Crown is the easy one: a small object, no face to redraw.
   Empty Head's lid only rocks a little, so a few ready-made positions are enough.
   Without WebGL2, use ready-made pictures of the props, placed and tilted with the head.
5. A bare page: camera, the swipe tray (G21a) with Brainiac (glass dome), Crown, Nerd, Dunce (port `art.js`) and Empty Head, and a small readout: frames a second, detection time, load
   time, faces found. Get Crown and Dunce running first; if a heavy one can't be made fast, ship the page without it and say so.
6. Put it on a `preview/…` branch so a phone can open it over HTTPS. **Never merge the page.** It must not read or write the database.

**Try on:** Andrew's iPhone (Safari and inside our app), and an older Android if one is around.
**Go:** at least 20 drawn frames a second on his iPhone, no visible lag behind the head, ready within 5 s on cell data, phone not hot after
a minute. **Slower:** detect every 2nd or 3rd frame and glide between. **Still bad:** draw on the captured photo only, no live tracking. Ask Andrew first.
**Out of scope:** the real share sheet, final art, Mad Genius.

### F2 — Tracking in the real selfie camera (done 2026-12-30)

0. **Camera shape first (T11).** Once Andrew's phone says which request works, use it in `cameraSession.ts` for phones held upright. Check the size of the first
   picture, not `getSettings()`, and ask another way if it is still sideways. Laptops keep today's request. `openCamera` on the preview branch's `page.ts` does this.
   Update `tests/lib.socialShare.cameraSession.test.ts`, which pins 1080×1920. This changes the selfie camera for every game, so check House Lights and the back camera too.

1. A new optional part of `StoryRenderSpec`, e.g. `faceArt: { id }`, painted by `storyCanvas.ts` straight after the photo layers. A painter
   receives faces, time and size, so **live, saved and video use the same code**. No faces or no `faceArt`: identical to today, pixel for pixel.
2. Two kinds: **on the photo** (Crown, Mad Genius) and **whole scene** (Brainiac, Nerd, Empty Head and Dunce: replace the photo with a
   backdrop, and one body per face). Hair, hats and the real background vanish in a whole scene, so T7 matters less there.
3. `startLivePicture` takes a tracker. Drawing never waits for detection; it uses the newest faces.
4. On capture and for a chosen photo, detect again on the still copy and keep those points beside `source.canvas`. Changing filters reuses them.
5. Fallbacks (G13): not loaded in 8 s, no SIMD, worker error, or under 12 frames a second for 3 s → House Lights. No face in the photo → the House Lights
   look and "No face found."
6. The tracker loads only when a funny filter is about to show. Never on the game page, never for another game.

**Tests:** the merged-duplicate and crop-mapping maths; no `faceArt` → same draw calls as before; mirroring; points dropped when the photo is;
and a real-browser test that **fails if anything but our own origin is contacted** over 70 s and after `close()`. All existing selfie tests stay green.

### F3 — Final art (done 2026-12-30)

**As built:** see the F3 handoff. The six share one engine (`lib/faceFilters/facePainter.ts`, `shaders.ts`), not one file each: they share the head, the light and the skin color. Below is the brief it was built from.

Looks are set by G15 to G22, all approved. Mad Genius is new: show Andrew. All six, in `lib/faceFilters/art/`, one file each, drawn in code.
- One shared head space: origin between the eyes, x along the eyes, eye span = 100 (as `art.js`).
- **Must hold for:** tilted and turned heads, glasses already on, beards, long hair, bald heads, hats, **every skin tone**, dim bar light, one to four faces, Story
  and Post sizes. Skin colour is sampled from the face; check dark and light skin side by side, and never let the brain or fake body look a different colour from its owner.
- Brainiac is laid out by us, not by where the player stands, so it always fits. The logo and words are never covered.
- Brainiac's parts, from `evil.js`: the player's face turned to the front and otherwise untouched (G25); the head in the player's
  skin colour; purple light from the sides; collar, coat, coils and lightning. Groups: up to four heads, nearest face biggest and in front.
- **Mad Genius keeps the player's own face** (G25): no pulls, and a head as wide at the jaw as a real one (the 0.06 taper in `evil.js` and `props.js`).
- Keep Mad Genius clearly different from the evil genius: Einstein hair and chalk, daylight, no lair.
- Nerd's parts, from `props.js` (`kind` 0): beanie, thick lenses that magnify the player's real eyes, a bigger mouth (`BIG_MOUTH`), braces on the upper teeth (only when the mouth is
  open), ears and side hair in their eyebrow colour, 2D shirt and library behind.
- Crown (`kind` 1, `photo` 1): follows the head's turn and tilt, and its gold reflects the player's own photo. The red velvet inside hides whatever hair is on top.
  **Untested:** tall hair, hats, bald heads. Big hair may need the crown widened or Google's hair finder (another download; ask first).
- Dunce: up to four bodies side by side, each with cap, shirt and an arrow pointing at its own face.
- Empty Head (`kind` 2, 2D parts in `heads.js`): hair takes the eyebrow colour. The lid must stay clear of the logo, and in a group no lid may cover another sign (`MANYE` in `shoot-props.mjs` does this for three).
- Both animate live and have one chosen, funny still moment for photos.
- S1 to S3, unless Andrew says otherwise.
- The joke is the result and never the person: no art about looks, race, sex, disability or drinking.

**Proof:** a contact sheet of six filters × solo, group, dark and light skin, Story and Post, using AI-made people. Look at every picture, then
show Andrew as a private page.

### F4 — The player's side (done 2026-12-30)

**As built:** see the F4 handoff. The share sheet asks `selfieFiltersFor` itself, so the Live Trivia page didn't change. Below is the brief it was built from.

1. `selfieFiltersFor(payload)` (built in F2, `lib/socialShare/selfieFiltersFor.ts`; Mad Genius added in F3) returns the order; the camera opens on the first. Connect it: pass it as `filters` to `StoryShareLauncher`, behind the switch in step 4.

   | Live Trivia result | Order |
   |---|---|
   | Place 1, points above 0 | Crown, Brainiac, Nerd, Mad Genius, then today's three |
   | Place 2–3, points above 0 | Brainiac, Nerd, Mad Genius, then today's three |
   | Place 4+, or 0 points | Dunce, Empty Head, then today's three |
   | No place, another game, switched off, or phone can't | Today's three |

2. While the tracker loads, show the camera in House Lights, then switch. **Never switch** if the player has already swiped or taken the photo.
   **Shorten the first wait.** Andrew's phone, 2026-12-30 (F1 page): the first open is "pretty slow" to find a face and show anything; after that it isn't choppy.
   Start loading (`useFaceKit`'s `wanted`) when an eligible player opens the share sheet, not when the camera opens. Not earlier, on the results screen: most
   players never open the sheet, and each download costs bandwidth. The camera picture must show at once, with or without the tracker. Time the first and
   second open on a slowed connection, before and after; the goal is F1's, ready within 5 s on cell data.
3. **The swipe tray (G21a)**, one component, replaces `FilterPicker` in the camera and in the review. Working model: the page linked in the mockups README.
   - A native sideways scroller with snap points. Its scroll position decides everything: which filter is on, and how far the next one has wiped across. Dragging the picture moves the same scroller. A drag of 40 px or more moves one filter, as `SelfieStage` does now.
   - Live, draw both filters only while a swipe is in progress; if a phone can't, switch at the halfway point with no wipe.
   - Round pictures at least 60 px, fixed artwork (never the player's face), name above the ring in 12px or larger. The shutter moves from `CameraControls` into the ring; Photo, timer, Flip and Design stay in a row below. In the review there is no shutter, so the ring only marks the choice.
   - Keyboard arrows, a spoken name for each filter, and reduced motion (no slide). Must fit at 350 px and on a short phone. No new instructions on screen.
   - `filterAfter` stops at the ends; update the tests that expect it to wrap. Every game gets the tray with its own filters.
4. One switch, `NEXT_PUBLIC_FUNNY_SELFIES` = `off` / `own` (our own venues) / `all`. Missing means `off`.
5. Q2: if Illinois is off, decide it on the server with `readVenueState`; one read when the share sheet opens, never on the game's poll. Unknown state counts as off.
6. **Which filter was shared:** migration adds a nullable, checked `selfie_filter` column to `story_share_events`, sent by the events that
   exist. No new rows, no face data. Follow CLAUDE.md §Database changes; the live code must work with and without it.
7. Privacy page (`app/privacy/page.tsx`, "Camera"): say plainly that some filters find your face on your phone to place the picture, and that
   nothing about it is saved or sent. True only while G11 and G12 hold.
8. Check whether Apple's and Google's store privacy answers, or the iPhone camera message, need a change for on-phone face tracking. Not checked yet.

**Tests:** every row of the table, including ties, three-player games, zero points and no place; other games keep today's three filters; a player's own choice is never overridden. Tray: swipe on picture and on tray, tap, arrows, both ends, 350 px.

### F-CR — Review
`/code-review` over F2–F4. Findings become F-CR.1… with rows here, awaiting Andrew's OK. Look hardest at: requests leaving the phone, memory
after ten open-and-close rounds, a late tracker overriding a choice, and any change to other games' selfies.
**Done 2026-12-30.** Findings and what was cleared: §10.

### F-CR.1 — When something fails (done 2026-12-30)
**As built:** the steps below, plus an 8 s limit on drawings (G34), since a download that hangs left Share off just like R4. `MOST_TRIES` is gone (G35).
R1, R2, R4, R5, R8 and R9 in §10. Branch `feat/funny-selfie-filters`; no migration, no deploy. `node tests/browser/funny-selfie-review.mjs` shows each one before you start
(`CASE=f1,f2,f4,f5,f8`; R9 needs a unit test). Write the failing test first, each time.
1. **R1.** Decide "nobody found" from the people left in **this** picture, not in the whole photo. `usePhotoFaces` also takes the picture's size and photo window (from the
   spec, `shownPart` in `storyCanvas.ts`), runs `facesInCrop`, and gives back how many people are in it. Zero: `faceArtist` null, so House Lights, "No face found." and the
   usage event all agree. It must be worked out again for Story and Post: a Post shows more of a wide photo. Return the count as well: R7 needs it.
   *Test:* a 2560 × 1920 photo with the only face centered near x 500: Story says "No face found.", a face in the middle still gets the filter.
2. **R2.** Listen for `webglcontextlost` on the painter's canvas and report it, live or not, unless `dispose()` caused it. The sheet already reopens the kit and redraws. Until then a
   picture whose `stillArtist` found the engine gone must not count as ready. Coming back from Instagram may do this every time, so a stop should count
   towards `MOST_TRIES` only if the last one was under 30 seconds ago. *Test:* lose the engine in the review, change size, and the crown is still there; do it three times, a minute apart.
3. **R4.** Each search in `faceTracker.ts` `search` gets a time limit (5 s; 15 s for the first, which warms up). Past it, reject; the existing path then reopens the kit once and falls
   back to House Lights. A phone stops timers while the page is hidden, so start the limit again when the page comes back. *Test:* a worker that never answers a search: a shareable picture appears.
4. **R5.** Split `"stopped"` into the drawing engine and the tracker. After the tracker's own failure, the second try asks for the CPU. *Test:* searches fail on the GPU only: the funny filters stay.
5. **R8.** A drawing that won't download is not a dead tracker: keep the kit, go back to the last look that could be drawn, and let the player tap that filter again.
   Change both `prepare` calls (`StoryCaptureModal.tsx`, `usePhotoFaces`). In the review the photo falls back to House Lights, and the ring says so.
   *Test:* `nerd-head.webp` fails: Crown stays in the row and works.
6. **R9.** Leave the first two searches out of `trip` in `liveFaces.ts`. *Test:* a first search of 900 ms, then 45 ms each: in step after a few frames.

**Out of scope:** the row, the effects and the camera (F-CR.2). **Done when:** the new tests fail before and pass after, §6 checks of the F-CR handoff pass, handoff written.

### F-CR.2 — Swiping, effects, camera (done 2026-12-30)
**As built:** the steps below. Also: the row is held while the app hands a picture straight to Instagram (`busy`), not only while a share sheet is open; and the kept-clear boxes are one per face, not one big one, so effects still find room.
R3, R6, R7, R10 and R11 in §10. After F-CR.1 (R7 uses its count of people). R6 and R10 reach **every** game's selfies: check House Lights, Champion Card and Bar Print too.
1. **R3.** A finger that starts to move the picture, the ring or the row counts as choosing: call `keepFilter()` then (G32). Also, in `useFilterTray.ts`, when the choice wasn't in the old list
   (`was` is -1), set the drag's start to the new place instead of adding to it. *Test:* the filters arrive under a finger 15 px into a drag: a nudge changes nothing, a 90 px swipe moves one filter.
2. **R6.** While the name in the ring (`nearest`) differs from the finished picture's filter, sharing is off. While a share is open (`disabled`), `atRest` puts the row back instead of
   choosing. *Test:* flick the row and tap More before it rests: nothing is sent; a row still moving when the share opens doesn't change the picture.
3. **R7.** Give `buildShareDesignSpec` and `buildShareDesignAnimation` the number of people. For a whole scene, the kept-clear box covers every face at its seat (`stageOf`; 62 units above the eyes to 105
   below, 62 each side) as well as today's. One or two people: no change. *Test:* every scene, one to four people, Story and Post, every effect, still and at each moment of the video. Look at a Nerd group of four with Confetti.
4. **R10.** In `cameraSession.ts`, `isSideways` also ends when `signal` aborts, and the camera is stopped at once. *Test:* a camera that never gives a picture, closed after 50 ms: let go within 100 ms.
5. **R11.** `@/` imports in `tests/browser/funny-selfie.fixture.tsx` and `tests/face-filters.test.ts`.

Then delete `tests/browser/funny-selfie-review.mjs`; its cases are real tests by now.
**Done when:** the new tests fail before and pass after, `victory-selfie.mjs` and `funny-selfie.mjs` pass, handoff written.

### F-Ship — Ship (done 2026-12-30; phone test later)
**As built:** straight to `all` (G38, G39). The steps below are the original plan; the phone checks in them are still to do.
Before merging, add `NEXT_PUBLIC_FUNNY_SELFIES=own` to Vercel production (`vercel env add`). Our own venues are `FUNNY_SELFIE_OWN_VENUES` in `lib/socialShare/funnySelfies.ts`.
**The switch covers only the funny filters.** The new row, the live camera changes and the privacy wording reach every game's selfies at the merge; undoing those means reverting the PR.
One push, one PR, CI once, merge with the switch on `own`. Andrew plays a real game at his own venue: one phone finishing top 3, one 4th or lower.
Check solo, group, chosen photo, sharing to Instagram, airplane mode, and today's three looks. Then `all` (a `NEXT_PUBLIC_*` change needs a redeploy).
**Memory, not measured on a phone:** open and close the sheet ten times on his iPhone, and share to Instagram and come back twice (R2). The page must not reload itself.
Check the live site serves `/face/v1/tracker-worker.js` with the `Content-Security-Policy` in `next.config.ts` (`curl -I`).
On his iPhone also look at: the camera zoom (T11), how the swipe feels, the wait for Crown the first time, and heat. If the wait is too long, see the brotli idea in the F4 handoff, Traps.
`all` needs Q2. Undo: set the switch to `off` and redeploy.

### V1 — Moving clip (done 2026-12-31)
**As built:** see the V1 handoff. The first way below worked: clips come out at 27 to 30 pictures a second on the Mac, in both engines.
- A **Clip** choice beside the photo: about 4 seconds, silent, 1080×1920, H.264 MP4, made on the phone with `mediabunny` as `celebrationVideo.ts` does.
- **First, try** encoding the live canvas as it is drawn. If phones can't track and encode together, record the camera first and add the art afterwards.
- It ends on a held frame with the words. It reuses the sheet's existing video sharing. Phones that can't make video don't see the choice.
- The privacy line covers it: made on the phone, not sent to us.
- Out of scope: sound, and longer clips.

### V-Ship — Ship the clip (done 2026-12-31; phone check later)
Review, fix, one PR, then check on his iPhone and one Android: length, file size, plays in an Instagram Story, and **how smooth it is**.
If it is choppy on his iPhone, first draw the screen only every other picture while filming; if that isn't enough, film the camera first
and add the art afterwards. Look also at heat, and at a clip in a group.

### E1 — Two weeks after F-Ship
Selfies shared by filter; shares per Live Trivia game before and after; bandwidth for `/face/`. Suggest which filters to keep.

## 8. Cost

| | |
|---|---|
| Per selfie | $0. No AI service, no server work |
| First use per phone | About 7 MB from our own site, then cached: about 7 GB per 1,000 new phones |
| Database | One extra column on events already being saved. At most one small read per venue in ten minutes, however many sheets are opened |
| Dollar figure | Not known; I haven't checked what bandwidth costs beyond our Vercel plan. F1 measures the real size, E1 the real use |

Because the camera opens on the funny filter (G4), every Live Trivia player who opens it downloads the tracker once. Free public copies of the files exist,
but they would tell another company who is using it, so we host our own.

## 9. Standing rules

- Face points and camera pictures never leave the phone, are never logged, and are dropped with the photo.
- The tracker contacts only our own site. The browser test that proves it is never skipped, and runs again on every version bump.
- Tracker files live in a versioned folder; a new version is a new folder name.
- The row, the ring and the picture move together, and stop at both ends. Every game's selfies use the same row.
- `NEXT_PUBLIC_FUNNY_SELFIES` is the one switch (`off`, `own`, `all`); `FACE_LAW_STATES` is the one list of states that are off (empty).
- `selfieFiltersFor` alone decides who gets which filters. A filter never names a game.
- A dark photo is brightened before a face is drawn on (G29). Check dark skin, light skin and a dim room side by side after any change to the light.
- A funny filter is never the only choice, and tracking trouble never blocks a selfie.
- Every wait for the tracker or a drawing has a time limit (`lib/faceFilters/patience.ts`), and time behind another app never counts.
- A picture that lost its filter is never offered as finished, and "nobody found" is judged by the picture being shared, not the whole photo.
- What the ring names is what is shared, and nothing changes the picture while it is being shared.
- Celebration effects stay off every face in a group: a whole scene's seats are kept clear (`seatedFaces`).
- Live, saved and moving pictures use the same drawing code.
- A clip with a funny filter starts only after the first face search, and is given up when the tracker isn't there. It ends with the camera, and every wait for the encoder has a time limit.
- A clip is made on the phone from the live picture. It is never a mirror, never changes filter on the way, and never waits for the encoder: a picture is left out instead.
- Tests and examples use AI-made people only.

## 10. Review findings (F-CR, 2026-12-30)

Reviewed `origin/main` `509073bf` to `c5801ef7`. Each finding below was reproduced, R1 to R6 and R8 in both Chrome and Safari's engine. All were added by this branch. None is live. Line numbers are as of `c5801ef7`.

| # | Finding | Where | Severity | What a player sees | Phase |
|---|---|---|---|---|---|
| **R1** | A face found outside the part of the photo on show still counts as found | `lib/faceFilters/faceKit.ts:51`, `useFaceKit.ts:93` | Important | Chooses a wide photo, standing to one side. Gets the plain photo with no "No face found."; the ring says Dunce, and it is counted as a Dunce | F-CR.1, **fixed** |
| **R2** | If the phone takes the drawing engine back after the photo is taken, nobody notices | `faceKit.ts:48`, `facePainter.ts` `paintOnto` | Important | Shares to Instagram, comes back, switches to Post: the crown is gone, the ring still says Crown, and that picture can be shared. **Made to happen on purpose; how often iPhones do it isn't known** | F-CR.1, **fixed** |
| **R3** | Filters that arrive while a finger is on the picture change it, and the swipe is counted from the wrong place | `useFilterTray.ts:133` | Important | On House Lights, begins to swipe as the filters arrive: a nudge lands on Brainiac, a swipe on Nerd. Crown is skipped | F-CR.2, **fixed** |
| **R4** | A search has no time limit | `faceTracker.ts:136` | Important | If the tracker goes silent: no picture appears and Share stays off, with no message, until another filter is picked. Whether phones do this isn't known | F-CR.1, **fixed** |
| **R5** | If the graphics chip loads the tracker but can't run it, the plain processor is never tried | `faceKit.ts:36` | Minor | No funny filters on a phone that could run them. Whether such phones exist isn't known | F-CR.1, **fixed** |
| **R6** | After a flick of the row under a finished photo, the old picture can still be shared until the row rests; the row can also change the picture during a share | `useFilterTray.ts:80-107` | Important, **every game** | The label says House Lights, taps More, and the Dunce picture is sent | F-CR.2, **fixed** |
| **R7** | In a group of three or four, effects can land on the back row's faces | `shareDesigns.ts` `celebrationStage` | Important | Four friends, Nerd, Confetti: up to three pieces on each back face, some over the eyes, and hands or a firework on others. Breaks the "effects never cover a face" rule | F-CR.2, **fixed** |
| **R8** | One drawing that won't download removes every funny filter | `StoryCaptureModal.tsx:243`, `useFaceKit.ts:98` | Important | On weak Wi-Fi, taps Nerd: Crown, which worked, disappears too, until the sheet is opened again | F-CR.1, **fixed** |
| **R9** | One slow first search leaves a mid-speed phone guessing where the head is for good | `liveFaces.ts:129` | Minor | The crown drifts in quick turns on a phone that could keep up | F-CR.1, **fixed** |
| **R10** | The camera can stay on after the sheet is closed | `cameraSession.ts:223` | Minor, **every game** | Up to 1.5 s, when the phone gives no first picture. Measured: 1.5 s | F-CR.2, **fixed** |
| **R11** | Two new test files use `../` imports | `funny-selfie.fixture.tsx:3`, `face-filters.test.ts` | Nit | Nothing | F-CR.2, **fixed** |

**Looked at and fine**
- **Nothing leaves the phone.** `face-tracker-privacy.mjs` passes in both engines (only our site; the unblocked copy is caught trying). No outside request in 10 to 30 openings of the real sheet either.
- **Memory** (Mac; the page's own process, after closing the sheet each time). No tracker or drawing engine is left behind. It grows, then levels off:

  | | First opening | 10th | 25th |
  |---|---|---|---|
  | Chrome, funny filters | 641 MB | 1,040 MB | 1,205 MB |
  | Safari's engine, funny filters | 605 MB | 854 MB | about 900 to 1,100 MB |
  | Safari's engine, another game | 287 MB | 392 MB | 475 MB |

  **Not known for an iPhone,** which has far less to spare: F-Ship has a check for it. If the page reloads itself there, start with the canvases of a closed sheet, which Safari frees only now and then (up to 20 were waiting; `main` does the same).
- **A late tracker** never changes a filter the player picked, nor a photo taken or chosen, nor a running timer. R3 is the one gap.
- **Other games** never load the tracker and keep their three looks. R6 and R10 are the only changes for the worse there.
- **Who gets what:** the place comes from the finished game; no place means no funny filters. The Illinois answer is decided on our server (no state is off since G38). The new column takes known filter names only.

### The clip (V-Ship, 2026-12-31)

Reviewed `origin/main` `55fba015` to V1's commit. All four were added by V1, none was ever live, and each has a test that failed before its fix. How often phones do these isn't known.

| # | Finding | Where | Severity | What a player sees | Phase |
|---|---|---|---|---|---|
| **VR1** | A clip could begin before the first face search was over | `livePicture.ts` `film` | Important | On a slow first opening, the clip starts on the bare face and the filter pops on partway | V-Ship, **fixed** |
| **VR2** | The tracker or drawing engine could go away between the tap and the first picture, unnoticed | `useSelfieClip.ts` `start`, `StoryCaptureModal.tsx` | Important | A clip with no filter at all is offered. Breaks G45 | V-Ship, **fixed** |
| **VR3** | A clip went on after the camera stopped, and won over a photo chosen since | `StoryCaptureModal.tsx` `onPhotoChosen` | Important | Chooses a photo after the camera fails; Share sends the old clip | V-Ship, **fixed** |
| **VR4** | Finishing the file had no time limit | `selfieClip.ts` `make` | Important | If the encoder dies silently: stuck on "Stop recording" with every button off, until the sheet is closed | V-Ship, **fixed** |
