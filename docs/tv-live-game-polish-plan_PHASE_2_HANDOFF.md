# TV games polish — Phase 2 handoff (small question pictures), 2027-01-01

## For Andrew

- **What changed:** Live Trivia pictures are now small copies served from our own site, on the TV and on phones. The biggest map
  went from 3.6 MB to 48 KB. On the TV a picture fades in once it is ready.
- **Result:** in the lab, a picture question used to freeze for about 0.2 s as it appeared. Now it is 0.04 s, the same as a
  question without a picture. Not yet tried on a real Fire Stick (Phase 10).
- **Live?** No. Committed on `feat/tv-game-polish`, not pushed. It ships in Phase 9.
- **New habit:** after adding or changing a Live Trivia picture, run `npm run live-trivia:pictures` and commit what it writes.
  A test fails until you do.
- **Two questions, neither urgent:**
  1. Should screens name the photographers? Today they say only "Wikimedia Commons", and Unsplash photos say nothing although
     Unsplash's rules ask for a credit.
  2. Should the faulty map questions be fixed? Canada and India have nothing highlighted, Arizona highlights a county instead of
     the state, Luxembourg's highlight is almost invisible, and Kenya's and Nigeria's are dim. They were like this before.

## For the next agent

### Next: Phase 3 — lighter effects, Live Trivia and shared (Opus 5.6 / high)

Scope is the plan's "Phase 3" section. While something moves, only `transform` and `opacity` change. Andrew's answer: "same look,
lighter", on every display. Out of scope: Category Blitz, Snatchphrase, Crowd Sourced and idle slides (Phase 5), polling (Phase 4),
QR and m:ss (Phase 6).

### State

- Worktree `.claude/worktrees/tv-game-polish`, branch `feat/tv-game-polish`, cut from `origin/main` at `b29468f9`. Commits: plan
  `39cb53a2`, Phase 1 `58d700ef`, and Phase 2 (the commit that adds this file). Nothing pushed or deployed.
- No migration and no data change. `trivia_questions` and `data/live-trivia/categories/` are untouched. Production was only read, to
  compare its picture links with the JSON files.
- No `.env*` file here except `.env.example`. Keep it that way: the lab refuses to run otherwise.

### How it fits together

- `scripts/build-question-media.mjs` (`npm run live-trivia:pictures`, `--force` redoes all) writes `public/question-media/*.webp`
  (211 files, 10 MB, largest 165 KB) and `data/live-trivia/question-media.json` (link → `{ file, credit, fit }`). It deletes
  `.webp` files there that nothing uses. A full run took 8 minutes because Wikimedia must be asked slowly; later runs fetch only
  what is new.
- `lib/questionPictures.ts` (server only): `questionPicture(link)` gives the small file with its credit and fit, or the link itself
  when there is no copy. Used in `mapQuestionInternal` in `lib/liveShowdownEngine.ts`; `toPublicQuestion` passes it on.
- `lib/questionMedia.ts`: `toQuestionMedia(url, credit, fit)` has the new `fit`; `mustStayLinked(url)` is the Unsplash rule.
- `lib/venueScreen.ts` (TV) and `components/live-trivia/QuestionScreen.tsx` → `components/trivia/QuestionImage.tsx` (phone) use them.
- `components/venue-screen/TvQuestionMedia.tsx`: the frame is there from the start; the picture is at opacity 0 until `decode()`
  settles, then a 240 ms fade. `tvPerfMark("picture")` fires when it is shown. A broken file still removes the frame.
- `next.config.ts`: one-year immutable cache for `/question-media/*`. `proxy.ts` needed no change.
- Lab and phone check use the small copies: `PICTURE` in `scripts/tv-perf-lab.mjs`, `PICTURE_QUESTION` in
  `scripts/lib/liveTriviaStates.cjs`.
- New tests: `tests/question-pictures-contract.test.ts`, `tests/components.tv-question-media.test.ts`.

### Decisions

- **Unsplash photos (80) stay linked.** They came through Unsplash's API, whose rules require its own address. They are about 100 KB.
- **Credits are what screens showed before.** The engine never read `imageCredit` from the JSON files; see question 1. The
  manifest's `credit` is where real names would go.
- **The file name hashes the link and the picture**, so a changed picture never meets an old cached copy.
- `public/maps` stays: demo screens and older links use it.

### Facts and traps

- Eight production questions have picture links that aren't in the JSON files (retired ones). They keep their own link and work.
- The nightly question pipeline can't add pictures. Ways in are the admin Image Review tool and scripts run by hand.
- A phone page already open at deploy shows pictures without a credit, and possibly cropped, until it reloads. Merge when no Live
  Trivia game is running.
- `ScreenTransition` already fades the whole panel between question and reveal, so the picture's own fade there isn't a new blink.
  Phase 3 changes these files: look at a picture question going to its answer.
- Tests list what the site caches for a year: `tests/brand-logo-assets-contract.test.ts`.

### The lab, before and after

`docs/tv-live-game-polish-lab-phase-2.json` against `docs/tv-live-game-polish-lab-baseline.json` (median of 3 runs each). Differences
under about 20 ms or 8 slow frames are noise, so only the picture question really changed.

| Scene | Worst frame ms, before → now | Slow frames, before → now |
|---|---|---|
| go-live | 59 → 59 | 47 → 44 |
| question, nothing changing | 35 → 27 | 26 → 20 |
| answer reveal | 34 → 33 | 20 → 14 |
| round break | 42 → 35 | 16 → 14 |
| question appearing | 43 → 42 | 26 → 22 |
| **picture question appearing** | **202 → 42** | 28 → 23 |
| Category Blitz round | 92 → 100 | 38 → 33 |
| Category Blitz results | 35 → 34 | 4 → 6 |

### Run and test

```
npm run build
node --import tsx scripts/tv-perf-lab.mjs --runs 3 --out file.json --shots dir
npm run live-trivia:screens -- --only question-picture,question-picture-longest
npx vitest run --shard=1/2     # and 2/2, at the same time: about a minute
npm run lint; npx tsc --noEmit
```

Rebuild before every lab run. Never run the typecheck during a build.

### Verified

- Full test suite: 12,562 passed, 13 skipped, and one failure: the list of folders cached for a year. The new folder was added to
  it and that file passes on its own; the whole suite wasn't run again after that one-line test edit. Lint and typecheck clean;
  `npm run build` succeeds, and the manifest isn't in the browser's files.
- Every converted picture looked at in a contact sheet with the linked ones (291). All 161 maps compared with their originals in
  Chromium: the worst differs clearly in 1.5% of its pixels.
- `npm run live-trivia:screens` for both picture states: 38 of 38 sizes pass, with the small copy and its credit.
- TV page in Chromium with mocked data: a picture question going to its answer (the picture fades in on both, credit kept), and a
  missing file (the frame goes, the question takes the full width). No page errors.
- From `next start`, the Maine map is 47,920 bytes, `image/webp`, cached for a year, and needs no sign-in.

### Not verified

- A real Fire Stick or a real phone (Phase 10), and real traffic from production.

### First steps for Phase 3

1. Read the standing rules of `docs/venue-display-hype-and-intro-stinger-plan.md` and `docs/live-trivia-pregame-and-display-cleanup-plan.md`.
2. Take "before" screenshots with the lab's `--shots`.
3. Start with `TvQuestionReveal`'s ring: it is on screen longest. Then work down the plan's list, measuring after each.
