# Instagram growth plan — Phase B-Ship handoff (ship part B)

**For Andrew:** The new bar posts (part B) ship with this change: your bar's logo, photos and color, three new styles for every
game and prize, "What's on", calmer Reels and captions. Website only, no app release. **Needs you:** on a real phone, add a logo
and a photo in Account Settings (on iPhone, one from the camera roll), then make and share a Post, a Story and a Reel.

## For the next agent

### 1. Next phase
**C1** (draw pictures on the server): plan §7 C1. Out of scope: automatic posting (C3), the parked alcohol phases L1, L2, M3.

### 2. What shipped
- Branch `feat/partner-posts-v2` with `origin/main` (through PR #131) merged in, no conflicts. One PR, merged.
- No new migration, env var or cron. `20261226144208_venue_brand` was applied to production in B1.
- Before the push, on the merged code: `npm run build`, `npm run test` (11,349 passed, 13 skipped), `npm run lint`,
  `npx tsc --noEmit`, `node tests/browser/share-to-social.mjs`, `node tests/browser/venue-brand.mjs`,
  `npm run posts:preview` (532 posts, 0 problems).

### 3. Still open
- Andrew's real-phone check above (also covers what was never tested: a real upload, an iPhone HEIC photo, the signed-in pages).
- The live-check result and the ready-photo clean-up: recorded in an update to this note, made after the merge.
