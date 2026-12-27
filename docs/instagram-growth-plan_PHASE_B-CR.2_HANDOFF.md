# Instagram growth plan — Phase B-CR.2 handoff (five small fixes)

**For Andrew:** Five small fixes to the new bar posts:
1. A style that couldn't be drawn now shows a "no picture" mark instead of loading forever.
2. "Café Peña" now gives `#cafepena`, and the caption's address uses a comma instead of a dot.
3. Very long bar names get an extra line, and a custom prize item is limited to 60 letters.
4. Deleting a venue now removes all its pictures, however many there are.
5. Two bits of clean-up.

One limit: in the Full Photo style **with a logo**, a name over about 80 letters is still cut (over 68 on "What's on"). The longest real name today is 41.

**It is not live yet:** it ships with the rest of part B (B-Ship). Nothing needs you now.

## For the next agent

### 1. Next phase
**B-Ship (Sonnet 5.6 / medium):** plan §7. Merge `origin/main`, `npm run build`, full suite, both browser checks, one push, one PR, CI, merge, live check.
Out of scope: drawing on the server (C1), automatic posting (C3), new designs, and the parked alcohol phases L1, L2, M3 (don't start or re-pitch).

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. **Not pushed, not deployed.** `origin/main` not merged in yet.
- This phase has no migration, server route, env var or data change. (Part B's `venue_brand` migration: see the B1 handoff.)
- The main checkout has an older untracked copy of the plan; the worktree's copy is the current one.

### 3. Decisions
- Andrew asked for B-CR.2 on 2026-12-27.
- Full Photo's third foot line is left off "What's on" posts (`lib/promo/posts/styles/fullPhoto.ts`, `footNameSteps`): it broke the photo's room.
  A 90-letter name would need four lines beside "Powered by"; approved sizes and layout were not changed.
- No server check on the 60-letter item name; older prizes stay as they are.

### 4. Files changed
- `components/owner/social/ShareToSocialSheet.tsx`: `couldNotDraw` small tile shows `ImageOff`.
- `lib/promo/promoCaptions.ts`: accents stripped in `hashtagOf`; address " · " → ", " in the caption only.
- `components/rewards/CreateRewardWizard.tsx`: `maxLength={60}` on "Item name".
- `lib/promo/posts/styles/{boldColor,fullPhoto,houseCard}.ts`: one more fit step for the bar's name.
- `lib/venueBrandStore.ts`: `removeVenueBrandFiles` pages until empty (`MAX_REMOVE_ROUNDS` 20), stops at the first failure; comment fixed.
- `lib/promo/posts/buildPost.ts`: `POST_STYLES` is private, style → layout.
- `scripts/preview-posts.cjs`: `huge-name` and `very-long-name-logo` in the `words` sheet.
- Tests: `posts-layout`, `lib.promo`, `api.venue-brand` (mock now pages at 100), `components.share-to-social-sheet`, `components.create-reward-wizard`.

### 5. Traps
- The sheet test's `beforeEach` uses `renderPost.mockReset()`, so a test may change its implementation.

### 6. Checks
- The new tests failed before the fixes (F19 has none) and pass now.
- `npm run test`: 11,210 passed, 13 skipped, 0 failed. `npm run lint` and `npx tsc --noEmit` clean. `npm run build` not run.
- `npm run posts:preview`: 520 posts and 9 Reels, 0 problems; with the two new names, `words` is 48 posts, 0 problems, and was looked at.
- `node tests/browser/share-to-social.mjs`: passes in Chrome (390 px) and Safari's engine (350 px).
- **Not checked:** a real phone (in B-Ship).

### 7. Open questions
None.

### 8. First steps
1. `git fetch`, merge `origin/main`. 2. Plan §7 B-Ship.
