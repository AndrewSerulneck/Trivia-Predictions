# Instagram growth plan — Phase B-CR.1 handoff (the bar's own logo and photos)

**For Andrew:** Four fixes to the new bar posts, so a bar's own logo and photos make it onto the picture:
1. A square logo with a fading or patterned background no longer gets a thick colored frame.
2. If the logo or photos can't load, the screen now says "Couldn't load your logo or photos." above Share, with Try again. Sharing still works.
3. A photo a partner just added always shows first.
4. A picture that gets stuck loading is given up on after 10 seconds, instead of holding up all three posts.

**It is not live yet:** it ships with the rest of part B. **Needs you:** a yes to the last small fixes (B-CR.2).

## For the next agent

### 1. Next phase
**B-CR.2 (Sonnet 5.6 / medium), only after Andrew says yes:** F15–F19, in plan §7. Then **B-Ship** (Sonnet 5.6 / medium).
Out of scope: drawing on the server (C1), automatic posting (C3), new designs, and the parked alcohol phases L1, L2, M3 (don't start or re-pitch).

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. This phase is one commit on top of `5975e0b7`. **Not pushed, not deployed.**
- No migration, server change, env var or data change. `origin/main` is not merged in yet; that is B-Ship's job.

### 3. Decisions
- Andrew asked for B-CR.1 on 2026-12-27. He has not yet said yes to B-CR.2.
- **One notice, one Try again,** even when both the brand and the address/handle failed. The address/handle message moved there from under Edit.
- **After Try again, a picture that was missing something counts as out of date until it is redrawn:** it dims and Share waits, as for any change. Before
  Try again, Share is never blocked (I27).
- **Added to the planned fix:** Try again also discards a Reel already made, since it would lack the logo too (`renderAttempt` is in `reelKey`).
- **Added:** if the brand couldn't load, the partner tapped Change photo, and Try again then finds their photos, their first photo is used.
- A logo saved on one solid color keeps its plate (approved in B2).

### 4. Files changed
- `lib/promo/posts/logoLook.ts`: `LogoLook.edgeToEdge`; `logoPlate` answers null for it.
- `lib/promo/posts/postRender.ts`: 10 s limit in `loadPicture` (`LOAD_LIMIT_MS`; it also cancels the download); `readPost` and `renderPost` return `missing`.
- `components/owner/social/useSharePictures.ts`: `SharePicture` has `missing` and `attempt`; `isCurrentPicture` decides what is redrawn and what may be shared.
- `components/owner/social/ShareToSocialSheet.tsx`: the notice above Share (`notLoaded`, `loadAgain`); `seenPhotos` resets `photoStep`.
- `components/owner/social/ShareEditPanel.tsx`: no longer shows the address/handle failure. `lib/promo/promoCopy.ts`: `brandMissing` in, `detailsRetry` out.
- `scripts/preview-posts.cjs`: `gradient` and `photo` logos in the `logos` sheet.
- Tests: `tests/posts-parts.test.ts`, `tests/posts-render.test.ts`, `tests/components.share-to-social-sheet.test.ts`, `tests/browser/share-to-social.mjs` (`runWeak`).

### 5. Traps
- `renderPost` mocks must return `missing`.
- The sheet's reads are cached per venue: a test that changes them needs its own `venueId`.
- For F15, use `isCurrentPicture` and `failedKeys`; don't compare keys by hand.
- The 10 s limit is per picture. With the bar's photos all stuck, up to three are tried in turn for each style.
- The Reel reads its pictures again itself and does not report `missing`. In practice the browser already has them from the picture.

### 6. Checks
- All 8 new or changed tests failed before the fix and pass now.
- `npm run test`: 11,192 passed, 13 skipped, 0 failed. `npm run lint` and `npx tsc --noEmit` clean. `npm run build` was not run.
- `npm run posts:preview`: 520 posts and 9 Reels, 0 problems. The `logos` sheet was looked at.
- `node tests/browser/share-to-social.mjs`: passes in Chrome (390 px) and Safari's engine (350 px), weak connection included. Screenshots looked at.
- **Not checked:** a real phone, a real upload, a real bar's logo. All are in B-Ship.
- Cost: none in normal use. Try again repeats only the reads that failed.

### 7. Open questions for Andrew
1. OK to do B-CR.2?

### 8. First steps
1. With his yes: B-CR.2, tests first. 2. Then B-Ship: merge `origin/main`, run everything including `npm run build`, one push and one PR.
