# Instagram growth plan — Phase B-CR handoff (review of the new bar posts)

**For Andrew:** I reviewed everything built for the new bar posts. There is no security problem, one bar can't touch another bar's pictures, and nobody's
points or picks are affected. I found 9 things to fix, none serious. The two that matter most:
1. **Some logos get an odd frame.** A square logo with a colored background that fades or changes color ends up inside a thick colored box.
2. **A bar's logo or photos can be left off without a word.** If they fail to load on weak Wi-Fi, the post uses our photo and plain lettering, and
   the partner could share it without noticing.

The rest are small: a photo just added may not show at first, a stuck photo can hold everything up, a loader that never stops, "Café" losing
its é in hashtags, very long names cut short, and tidying up. **I changed no code, and the new posts are not live.**

**Needs you:** a yes to the two fix phases (B-CR.1, B-CR.2). Then part B can ship.

## For the next agent

### 1. Next phase
**B-CR.1 (Opus 5.6 / medium), then B-CR.2 (Sonnet 5.6 / medium), only after Andrew says yes.** Scope, fixes and tests: plan §7. Findings: plan §6c (F11–F19).
Then **B-Ship** (Sonnet 5.6 / medium), whose steps are now in §7 too. Out of scope: drawing on the server (C1), automatic posting (C3), new designs, and the
parked alcohol phases L1, L2, M3 (don't start or re-pitch).

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. The reviewed code is `b4967b33`; the review adds one docs-only commit.
  **Not pushed, not deployed.**
- Production: B1's migration `20261226144208` is applied, `venue_brand` has no rows, and `venue-brand/_ready/` holds 25 photos (17 used). The review read venue
  names, addresses and one prize name, and changed nothing.
- `origin/main` is at `3415d8d9` (PR #128, Pick 'Em on TV). A trial merge had no conflicts. It isn't merged in yet: do that at B-Ship.

### 3. Decisions
- **F12 warns, it never blocks.** I27 says a missing logo or photo must not stop a post.
- **F11 keeps the plate for a logo saved on one solid color.** Andrew OK'd that look in B2. Only backgrounds with differing corners lose it.
- **F16 and F17 are partly older code** (the hashtag, the prize box). They are here because the posts are where they show.
- **F18's cap isn't fixed.** Only a signed-in partner could get round it, with pictures no one is shown.
- The findings carry on from part A's numbers (F1–F10), so an F-number means one thing in this plan.

### 4. Files changed
`docs/instagram-growth-plan.md` (status, phase table, order, §6c, three new sections in §7) and this file. No code.

### 5. Traps
- `tests/components.share-to-social-sheet.test.ts` mocks `renderPost`, so F11 and F14 can't be tested there. Its reads are cached per venue: use a new `venueId` in each test.
- `useSharePictures` skips a picture whose key hasn't changed. Raising `attempt` alone does **not** redraw one that was drawn without its logo (F12).
- `scripts/preview-posts.cjs` had no logo with a full background. That is why every sheet looked right.
- The layout rules in `tests/helpers/postRules.ts` count "Hightop" and expect one. Our own test venue has it in its name, so that rule fails for it. That isn't a bug.
- On a busy Mac the SQL tests and `components.ask` time out. Run the files that failed again by themselves before believing them.

### 6. Checks
- On `b4967b33`: the full test suite passes. In the first run 29 files failed while two other sessions were running their own suites; run again by
  themselves, all 29 pass (640 tests). Lint and `npx tsc --noEmit` are clean, and **`npm run build` passes** (B4 hadn't run it).
- The full `npm run posts:preview` was not run again: B4 ran it on this same code (514 posts, 0 problems).
- `node tests/browser/share-to-social.mjs` and `node tests/browser/venue-brand.mjs` pass in Chrome and Safari's engine, a real Reel included. Screenshots looked at.
- Shown with throwaway tests and pictures, all removed: F11, F12 (the failed read), F13, F15, F16, F17. By reading: F12 (a failed logo download), F14, F18, F19.
- Extra pictures drawn and looked at: 3 full-background logos, 40 random bar colors across the games, and 3 difficult photos.
- **Not checked:** a real phone, a real upload to production storage, a real bar's logo. All are in B-Ship.
- Cost: none. The fixes add no request in normal use.

### 7. Open questions for Andrew
1. OK to do B-CR.1 and B-CR.2?

### 8. First steps
1. With his yes: B-CR.1. Write its tests first and see them fail.
2. Without it: nothing else in part B can move. C1 (Opus 5.6 / high) builds on the same drawing code, so it is better started after B-CR.1.
