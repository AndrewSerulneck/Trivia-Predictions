# Funny selfie filters: Phase F4 handoff (2026-12-30)

## For Andrew

The funny filters are now connected to Live Trivia. **They are switched off and nothing is live.** All of it is on one branch on this Mac.

- **Who gets what:** 1st place opens on Crown, 2nd and 3rd on Brainiac, everyone else on Dunce. The three looks we have now follow.
- **Swiping, as in the demo you approved:** drag the picture or the row of round pictures, and the next filter slides across the last. The ring is
  the shutter. Every game's selfies get this row, with today's three looks. The row isn't behind the off switch: it reaches everyone when we ship.
- **The slow first open:** the camera now shows at once with House Lights, and Crown takes over when it is ready. If the player has already
  picked a look or taken the photo, nothing changes under them. The first download is about 1 MB smaller.
- **On a simulated phone connection** (12 Mbps), Crown came in about 5.6 seconds the first time, down from 6.1, and in 0.6 seconds after that. That is
  still over the 5-second goal the first time, but the player isn't looking at nothing meanwhile.
- **Illinois bars don't get them**, and neither does a bar whose state we don't have on file.
- **Privacy page:** it now says some filters find your face on your phone, and that nothing about it is saved or sent. The app stores need no new answers.
- **Database:** I added one empty column to the live database, to record which filter was shared. Nothing uses it until this ships.

**Needed from you**
1. **Illinois (Q2):** should bars there get these filters? Until you say a lawyer is happy, they are off there. As far as I know Texas and Washington have laws
   about face data too (I haven't checked them). They are on there now. Worth asking the lawyer about all three.
2. **Mad Genius:** a look at the [private page](https://claude.ai/artifact/5uFkdV75dxung5HD8f4fQS).

---

## For the next agent

### 1. Next phase: F-CR, code review of F2 to F4 (Opus 5.6 / high)
`/code-review` over `origin/main..HEAD`. Verified findings go in the plan as F-CR.1, F-CR.2…, awaiting Andrew's OK (CLAUDE.md, "Code review findings"). The plan's §7 says
where to look hardest: requests leaving the phone, memory after ten open-and-close rounds, a late tracker overriding a choice, other games' selfies.
**Out of scope:** fixing without his OK, pushing, switching anything on (F-Ship), the clip (V1).

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`, on `origin/main` `509073bf` (not moved on 2026-12-30). **Local only, not pushed.**
- **Production database:** `20261230170000_story_share_events_selfie_filter.sql` was applied on 2026-12-30 (Andrew's standing OK). It adds a nullable, checked `selfie_filter`
  column to `story_share_events`: 11 rows, all empty. The live code neither reads nor writes it. Undo: a new migration with `alter table public.story_share_events drop column selfie_filter;`.
- `NEXT_PUBLIC_FUNNY_SELFIES` is not set anywhere. Missing means off.
- `preview/funny-selfies-f1` (the F1 test page) is still there, local and remote. Never merge it.

### 3. Decisions
Andrew's are in the plan, §3. These are F4's.

| Decision | Why |
|---|---|
| The share sheet itself asks `selfieFiltersFor`; the Live Trivia page passes nothing | `app/trivia/live/page.tsx` is untouched, so `feat/live-trivia-phone-hierarchy` can't conflict with this. The plan had said to pass `filters` in |
| A funny filter joins the row only when it can be drawn | Everything in the row works when it is tapped |
| Picking, taking or choosing a photo, or starting the timer all count as "the player chose" | Nothing may change under somebody posing |
| The tracker comes after 8 s: offered, never switched to | As F2 had it |
| "Use a design" doesn't load the tracker; going on to the camera does | About 7 MB for nothing otherwise |
| The server is asked first, the tracker loads after the yes. The drawing code loads beside the question | No download for a bar that may not have it, and little time lost |
| The answer is kept by the CDN for 10 minutes; "couldn't read" isn't kept | At most one small read per venue in ten minutes |
| The expressions part is cut out of Google's face model | 1 MB less. The points came out identical on the solo and group photos |
| Our own venues for stage one: `venue-hightop-test`, `venue-pacific-street` | Both are NY and visible. A list of its own, because the one in `lib/social/flags.ts` holds a demo bar for Meta |
| While a finished photo is on screen, it is redrawn when the row comes to rest | Every redraw is a full-size picture |
| Round pictures: the AI-made person in each look | As in the demo Andrew approved |

### 4. What changed, and how it fits together
| File | What |
|---|---|
| `lib/socialShare/funnySelfies.ts` (new) | The switch, and our own venues. The only reader of `NEXT_PUBLIC_FUNNY_SELFIES` |
| `lib/faceFilters/faceLaw.ts` (new) | `FACE_LAW_STATES` (`IL`). Server side only |
| `app/api/funny-selfies/route.ts` (new) | `GET ?venueId=` answers `{ allowed }` |
| `lib/funnySelfieAccess.ts` (new) | The phone's side of that question. It sits outside `components/social-share`, where a test bans `fetch` |
| `components/social-share/useSelfieFilters.ts` (new) | Result + switch + server's answer = the filters |
| `components/social-share/useFilterTray.ts` (new) | The row's logic. `place()` tells the camera which one or two looks to draw; `slideTo`, `pictureDrag`, `ringDrag` |
| `components/social-share/FilterTray.tsx` (new) | The row, its ring and the shutter |
| `lib/socialShare/livePicture.ts` | Runs on through filter changes. `view()` is asked at every camera frame; up to three looks are kept ready; two are drawn during a swipe, or one on a phone too slow for that. `onShown(false)` uncovers the camera |
| `components/social-share/useFaceKit.ts`, `lib/faceFilters/faceKit.ts` | `available` is false until the tracker is here; the first filter's drawings load beside it |
| `components/social-share/StoryCaptureModal.tsx` | `chosenFilter` is null until the player chooses; `keepFilter()` settles it |
| `public/face/v1/` | Smaller `face_landmarker.task` (README says how); the worker fetches it beside the library |
| `public/brand/web/selfie-*-v1.webp`, `scripts/face-filters/tray-pictures.mjs` (new) | The nine round pictures, and how they are made |
| `app/api/analytics/events/route.ts`, `lib/analytics.ts` | `selfieFilter` on the events that exist |
| `app/privacy/page.tsx`, `docs/native-app-store-submission-pack.md`, `.env.example` | Privacy wording, store note, the switch |

`FilterPicker`, `filterAfter` and the launcher's `filters` prop are gone.

### 5. Traps
- `TRAY_STEP_PX` (72) must equal the round picture plus the gap in `FilterTray.tsx` (60 + 12). Both are in pixels, because small phones get a smaller rem.
- The ring covers the middle of the row, so it has its own drag (`ringDrag`). A real finger on the row scrolls natively and calls `onTouch` first; a script that calls `scrollTo` doesn't, and an unfinished slide then wins.
- jsdom can't scroll: tests call `scrollLikeABrowser()` (`tests/helpers/filterTray.ts`).
- In Playwright, click a round picture through the page (`pick` in `funny-selfie.mjs`): the ring may lie over it.
- `/face/v1/` and the round pictures may change **only until F-Ship**. After that they need new names, because phones keep them for a year.
- The Supabase CLI here (3.7.0) works on a local database unless told otherwise, and this worktree isn't linked: use `--remote=pkmxupsayzshvpirkaav`.
- `@napi-rs/canvas` isn't in the shared `node_modules`: two `tsc` errors and `tests/promo-server-picture.test.ts` fail for that reason only.
- **Not done, worth about 1 MB:** the tracker's code is 3.85 MB as gzip and 2.67 MB as the best brotli. Serving a ready-made brotli file needs its own `Content-Encoding` header, which must be tried on a Vercel preview. If the header is lost, the filters silently don't appear.

### 6. Checks
```
npx vitest run tests/funny-selfie-sheet.test.ts tests/selfie-first.test.ts tests/lib.socialShare.livePicture.test.ts tests/api.funny-selfies.test.ts
node tests/browser/funny-selfie.mjs [folder]             # both engines, about a minute, needs a real GPU
node tests/browser/victory-selfie.mjs [folder]           # today's three looks at 320, 350 and 390 px
node tests/browser/face-tracker-privacy.mjs              # about 70 s, never skipped
node tests/browser/funny-selfie-open-time.mjs            # the first wait; SPEED and DELAY change the connection
for i in 1 2 3; do npx vitest run --shard=$i/3 --maxWorkers=3 & done; wait
```
**Results, 2026-12-30, on a Mac:** the full suite on the final code: 11,982 passed, 13 skipped, and one file that can't run here (`promo-server-picture`, see Traps). `tsc` (apart from the two `@napi-rs/canvas` errors) and `npm run lint` are clean.
- `funny-selfie.mjs` passes in both engines, 27 to 30 pictures a second. `victory-selfie.mjs` passes.
- `face-tracker-privacy.mjs`: only our own site was contacted.
- Crown on screen, 12 Mbps and 60 ms: before 6.26 and 5.97 s, after 5.76 and 5.51 s. Second open: 0.50 s before, 0.55 to 0.59 s after. The camera itself: 0.35 to 0.4 s, both.

**Not checked:** any real phone (speed, heat, how the swipe feels, the camera zoom fix), a real finger on the row in Safari, Android, a screen reader, a whole Live Trivia game with
the switch on, and `npm run build` (CI does it at F-Ship). On a 320 × 568 phone the row under a finished photo starts half hidden and needs a scroll.

### 7. Store answers (step 8), checked 2026-12-30
Apple: "Data that is processed only on device is not 'collected' and does not need to be disclosed" ([source](https://developer.apple.com/app-store/app-privacy-details/)). Google says the same of data
"only processed locally on the user's device and not sent off device" ([source](https://support.google.com/googleplay/android-developer/answer/10787469)). The filter's name falls under app interactions, already declared
in both. The iPhone camera message already says "to take your victory selfie". Apple's review guidelines were only partly readable: if a reviewer asks about faces, the privacy page's Camera paragraph is the answer.

### 8. Waiting on Andrew
Q2 (Illinois; also Texas and Washington) before F-Ship reaches `all`, and his look at Mad Genius. Neither blocks F-CR.

### 9. First steps
1. `git fetch`; rebase if `origin/main` moved.
2. Read the plan's §7 "F-CR" and this note, then run the review.
3. For memory, open and close the sheet ten times in `funny-selfie.mjs`'s page and watch the canvases and the worker. Nobody has measured this yet.
