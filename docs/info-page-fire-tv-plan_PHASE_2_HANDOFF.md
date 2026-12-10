# /info Fire TV plan — Phase 2 handoff (new hero + "On your TVs" section)

**For Andrew:** Phase 2 is done and committed locally on `feat/info-fire-tv`. Nothing is pushed or live, so
hightopchallenge.com looks the same as before. When this ships, the top of `/info` reads "Turn Your TVs Into Game Night",
shows the Amazon Appstore badge and "Works with Amazon Fire TV.", and a new **On your TVs** section right under it shows
the big-screen pictures in a TV frame (they change every 4 seconds) with a phone beside it, the three selling points and
the three setup steps. I used your approved draft copy word for word. The old lines "No hardware required" (features card
and pricing) are still there on purpose: Phase 3 replaces them. Nothing needs you now. I checked it in a real browser at
289, 350, 390, 768 and 1440 px: nothing overflows, no console errors, the buttons sit where they did before.

## For the next agent (Phase 3 — Sonnet 5.5 / medium)

### 1. Goal and scope
Consistency pass in `app/info/page.tsx` using "Phase 3 replacements" in `docs/info-page-fire-tv-plan.md`:
`FEATURES` ("No hardware required" → "Just a Fire TV Stick"), `HOW_IT_WORKS`, `SEMANTIC_QA` ("How does it work?"), the pricing
bullet, the desktop nav, the phone menu and the footer "Platform" column (add `On TV` → `#tv`, first). Then read the page
top to bottom for any other "phones only" line and list each in your handoff. **Convert the `it.todo` in
`tests/info-fire-tv-contract.test.ts` ("the rest of the page (plan Phase 3)") into a real assertion** that "No hardware
required" appears nowhere in `app/info/page.tsx`. Out of scope: metadata/JSON-LD (Phase 4), shipping (Phase 5), the TV
section itself (done).

### 2. Starting state
- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/info-fire-tv`, branch `feat/info-fire-tv`,
  cut from `origin/main` 789fbe07. Two local commits, **unpushed**: Phase 1 (244678d6) and Phase 2 (the commit that adds this
  file). Work only here; the main checkout is on `feat/fire-tv-vega` with unrelated uncommitted edits.
- **`node_modules` in this worktree is now a real install** (`npm ci`, done this phase; it was a symlink to the main
  checkout, which lacks `botid` and breaks Turbopack). `npx tsc --noEmit` is clean now. Not committed (gitignored).
- No database, env, deploy or store changes. No dev server left running (I used port 3107 and stopped it).

### 3. Decisions already made
- Andrew OK'd the draft copy on 2026-12-06 (in the Phase 2 request): Phase 2 and 3 use it verbatim. Plan open questions
  1–3 keep their defaults: all four hero buttons kept, "See the Games" → "See It on TV" (it stays in the menu);
  the app's price is not mentioned; the Appstore URL is `https://www.amazon.com/dp/B0HSPFY1VD` (in `lib/tvApp.ts`).
- Plus plan D1–D6 and Phase 1's decision: the URL lives only in `lib/tvApp.ts` (`FIRE_TV_APPSTORE_URL`, `FIRE_TV_APP_NAME`);
  never create `lib/fireTvApp.ts` (the contract test fails if it exists).
- New this phase (my choices): TV pictures are served as-is with `unoptimized` (the 1280 px files are 23–36 KB, so no
  Vercel image-optimizer cost); the four `*-960.webp` files from Phase 1 were deleted and `scripts/build-info-tv-images.cjs`
  now writes only 1280 px. The phone picture (`/info/live-trivia-question.png`, 103 KB) goes through the optimizer
  (≈1–3 one-time transformations). A short Amazon trademark credit was added to the footer
  ("Amazon, Fire TV and Amazon Appstore are trademarks of Amazon.com, Inc. or its affiliates.") because the badge is an
  Amazon mark; it isn't strictly required by the guidelines I read.

### 4. Files created or changed
- `components/info/TvShowcase.tsx` (new): `export const TvShowcase`. `useSlideshow(count)` advances every `SLIDE_MS` = 4000 ms;
  it does nothing for `prefers-reduced-motion` and pauses on `visibilitychange` hidden. A TV drawn in Tailwind (bezel,
  `aspect-video`, stand) stacks four `next/image` (`fill`, `unoptimized`, `loading="lazy"`, no `priority`) in
  `<div data-tv-slide aria-hidden>`; the active one has `opacity-100`. The phone sits below on phones; from `md` up it stands
  in its own lane (`md:pr-24 lg:pr-28` on the wrapper, phone `md:absolute md:bottom-0 md:right-0`) and only just overlaps the
  TV edge, so it never covers a QR code on a slide. Section is `id="tv"`, `scroll-mt-16`, always open, reuses `htm-reveal` /
  `data-reveal`. Copy: `POINTS`, `STEPS` constants.
- `app/info/page.tsx`: imports `Tv` (lucide), `TvShowcase`, `FIRE_TV_APPSTORE_URL`, `FIRE_TV_APP_NAME`. Hero: eyebrow, H1
  "Turn Your TVs Into / Game Night", button 3 = `See It on TV` (`href="#tv"`, `Tv` icon), new sub line, Amazon badge block
  (anchor to `FIRE_TV_APPSTORE_URL`, `target="_blank" rel="noopener noreferrer"`, `Image` 572×168 `h-14 w-auto`) +
  "Works with Amazon Fire TV.", Square badge untouched (`my-10`), the bottom "Explore…" link now `#tv`.
  `<TvShowcase />` sits between the hero and `── SEMANTIC QA ──`. Footer: trademark line under the bottom bar.
- `tests/info-fire-tv-contract.test.ts` (new, jsdom): 20 tests (19 + 1 `it.todo`) pinning the hero words, the badge rules, the
  URL's single home, "Firestick" never, section placement/always-open/approved copy, D6 words never in `TvShowcase.tsx`,
  pictures exist ≤ 80 KB, no `priority`, no inline style, and the slideshow behaviour (cycles and wraps, still under
  reduced motion, pauses when hidden, no timer left after unmount). Written first and seen failing.
- `scripts/build-info-tv-images.cjs`, `public/info/tv/*-960.webp` (deleted): see §3.

### 5. Facts and traps
- **The root font is 13 px on the smallest phones**, so rem sizes shrink: `h-12` rendered the Amazon badge 39 px high at
  289 px wide, below the README's 40 px minimum. It is `h-14` (45 px at 13 px root) and the test pins `h-14`. Use the
  same thinking for any fixed-size art.
- **The header nav already wraps at 768 px**: "How It Works" breaks over three lines between `md` (768) and about 900 px.
  Pre-existing. Adding "On TV" to the desktop nav in Phase 3 will make it worse: check 768, 820, 900 and 1024 px, and if it
  doesn't fit, drop another item's padding/gap or show the nav from `lg` instead (say so in the handoff).
- In `next dev` (Turbopack), every `id` on `/info` appears twice for the first moment after load (`#tv`, `#pricing`,
  `#contact`…), then once. It is a dev-only hydration artefact, present for sections I didn't touch; production HTML has
  one. Wait ~2 s after `load` before using Playwright locators on ids.
- `next dev` prints a Turbopack warning "Can't resolve './lib/textSizeFloor'" from `tailwind.config.ts`. Harmless.
- `/info/:path*` is served `Cache-Control: max-age=0, must-revalidate` (`next.config.ts`), so the TV pictures revalidate
  (cheap 304s) on each visit. Left alone.
- `tests/crowd-sourced-wiring-contract.test.ts` renders `/info` in jsdom with `matchMedia` stubbed `matches: true` (reduced
  motion): `TvShowcase` must keep tolerating that. `tests/info-partner-login-contract.test.ts` needs `my-10` and the Square badge
  in the page; both kept.
- The phone picture's lower half is empty screen, so it is cropped (`aspect-[9/16] object-cover object-top`).
- Screenshots show a round "N" in the corner: that's the Next dev indicator, not the page.
- The store pictures say "DEMO" in a pill and show demo data only. Fine, but visible.

### 6. How to build, run and test
- `cd` into the worktree. Proof: `npm run test` (662 files; 9347 passed, 13 skipped, 1 todo, ~2 min), `npm run lint`,
  `npx tsc --noEmit` (all clean at the end of this phase). Never run tsc and `npm run build` together.
- Browser check without touching Andrew's :3000: `npx next dev -p 3107` in the worktree (no `.env.local` exists here, which is
  what we want), then Playwright with `NODE_PATH=$PWD/node_modules`; stop only your own PID (`lsof -tiTCP:3107`).
- Verified this phase: hero and TV section at 289/350/390/768/1440 px (screenshots looked at, zero horizontal overflow,
  zero console errors); CTA positions at 390 px match production within 2 px (Play top 289→287, Partner Login bottom
  558→557); slideshow order 0,1,2,3,0,1 every 4 s and frozen under `reducedMotion: reduce`; four images loaded lazily; Amazon
  link `href`/`target`/`rel` correct.
- **Not verified:** a production build (Phase 5); page weight or LCP numbers (Phase 5 records them); real iPhone Safari;
  hidden-tab pause in a real browser (unit-tested only); clicking through to the Amazon listing (Phase 1 got HTTP 200).

### 7. Open questions for Andrew
None new. Waiting on nothing.

### 8. First steps for Phase 3
Read the plan's "Phase 3 replacements" and §Phase 3; apply them; turn the `it.todo` into a test and watch it fail first; check the
nav at 768–1024 px (§5); read the whole page for other "phones only" lines; list them; keep every new line minimal. Commit
locally (no push). Model/effort: Sonnet 5.5 / medium, as the plan says.
