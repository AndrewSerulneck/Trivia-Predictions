# Instagram growth plan — Phase C1 handoff (draw pictures on the server)

**For Andrew:** Our server can now draw the same bar posts your phone draws, which automatic posting needs. It takes about
0.15 seconds a picture, so it costs next to nothing. Nothing uses it yet and nothing changed on screen. Not live. Nothing needed from you.

## For the next agent

### 1. Next phase
**C2** (plan §7): bring back Connect and Post now for our own accounts only. Out of scope: automatic posting (C3), the "We'll advertise
your games" screen (C4), opening it to other bars (waits for M2), and the parked alcohol phases L1, L2, M3.

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`, cut from `origin/main` `03ef4c39`. Commits: the B-Ship docs
  commit (cherry-picked), C1's code `b7b574b1`, and this note. **Not pushed.** Part C is one PR at C-Ship.
- No migration, env var, cron or data change. New dependency: `@napi-rs/canvas` **1.2.1**, pinned exactly.

### 3. Decisions
- **The spike passed, so the SVG + `sharp` fallback wasn't built.** Same layout and drawing code as the browser; only loading
  pictures, fonts and writing the JPEG differ.
- **Letters our picture typefaces lack:** a server has no Arial or emoji font to borrow from and would draw empty boxes. So an accent
  we lack becomes the plain letter ("Łódź" → "Lódz") and emoji or other alphabets are left out (`drawableWords.ts`). é, ñ, ü and
  the like are kept. The browser still shows them, so a phone preview can differ for such a name.
- **A bar's own logo or photo that won't load** is replaced, as in the browser, and the result says `missing: true`. C3 decides
  whether to wait an hour or post anyway.
- The server fetches only from the public `venue-brand` bucket, with no redirects and a 10-second limit.

### 4. Files
- `lib/promo/server/renderPromoJpeg.ts` (new, `server-only`): `renderPromoJpeg(post)` → `{ jpeg, photo, missing }`. Same input as the
  browser's `renderPost`. 1080×1350 or 1080×1920, at most 1 MB (it lowers the quality if needed; the largest seen was 0.41 MB).
  Throws if a typeface can't be loaded, or if the bar's name has nothing drawable. The second argument swaps the fetcher (tests, scripts).
- `lib/promo/server/drawableWords.ts` (new).
- `lib/promo/posts/postPictures.ts` (new): choosing and reading the logo and photos, moved out of `postRender.ts` so both sides share it.
- `lib/socialShare/storyCanvas.ts`: `prepareStoryPainter` takes an optional `loadImage`. Nothing else changed.
- `next.config.ts`: `serverExternalPackages`. `scripts/preview-posts.cjs`: `-- server`. `tests/promo-server-picture.test.ts` (new).

### 5. Facts and traps
- The build finds the fonts because `"public/fonts/picture"` is written out inside `join(process.cwd(), …)`. Don't turn it into a variable from another
  file. When C2 or C3 adds a route that draws, run `npm run build` and check that its `.nft.json` under `.next/server/app/` lists
  `public/fonts/picture/*.woff2` and `@napi-rs/canvas`. The route's function is about 31 MB; no other route grows.
- `renderPromoJpeg` sets a global `Path2D` on the server: without one `storyCanvas.ts` silently leaves out every sign and window.
- For a preview deploy: `preview/…` branch, then a Vercel share link (the page is protected).
- iCloud leaves copies such as `.next/types/routes.d 2.ts`, which break `npx tsc --noEmit`. They are generated; move them away.

### 6. What was checked
- `npm run posts:preview -- server` (about 45 s; needs Chrome): all 532 pictures, every game, prize, style and size. None unlike the browser's:
  at most 2.4 of 255 on average, only letter edges and lamps in photos. The check does fail when a typeface or the artwork is taken away.
- A temporary route on a real Vercel function (Linux, Node 24), looked at by eye: 24 pictures at 116–201 ms after a first one
  of 539 ms, CPU about 120 ms each, memory 221 MB at most. The route, its branch and its deployment are deleted.
- 11,445 tests passed (13 skipped), lint, `npx tsc --noEmit`, `npm run build`, `node tests/browser/share-to-social.mjs` (Chrome and Safari's engine),
  `npm run share-card:render -- --sheet`.
- **Not checked:** a bar's real uploaded logo and photo on the server (generated ones were used), and posting a server picture to Instagram (C2/C3).

### 7. Open questions for Andrew
- Before C-Ship: should automatic posts mention alcohol prizes? (plan §4)
- C2 needs him to sign in to Hightop's own Instagram and Facebook Page for the live test.

### 8. First steps for C2 (Opus 5.6 / high)
1. Read the checklist in `docs/partner-social-promo-plan_PHASE_8_HANDOFF.md` §8, and D38 in that plan.
2. Read `lib/social/flags.ts` and `lib/social/ownerSocialGuard.ts`; design the allow-list of our own venues there.
3. Check Meta's current pages again (plan §6): the facts are from 2026-12-25.
