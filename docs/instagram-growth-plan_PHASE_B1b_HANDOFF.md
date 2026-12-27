# Instagram growth plan — Phase B1b handoff (ready-made photos)

**For Andrew:** there are now 22 ready-made photos for bars that have none: crowds, rooms and tables, stadiums, hoops, notebooks and
one of food. They are free public-domain (CC0) photos, so they cost nothing and a bar can post them without conditions.
**Nothing shows them yet**: the new designs (B2) will. The files are uploaded to our photo storage. Nothing needs you now.
Food is thin, and there is no American football shot. If you have photos you would let any bar use, we can add them.

## For the next agent

### 1. Next phase
**B2, new design engine** (Opus 5.6 / high): plan §7 B2. Out of scope: all other games and prizes (B3), Reels and the screen (B4), L1, L2, M3.

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. **Committed, not pushed, not deployed.** Merge `main`
  after A-Ship, as the B1 handoff says. B1's migration `20261226144208` is already in production.
- **Production storage:** 22 files added to `venue-brand/_ready/` on 2026-12-26; nothing existing changed. Undo: delete that folder.

### 3. Decisions
- Wikimedia Commons only. Unsplash's and StockSnap's robots rules block Claude, and Pexels refuses automated page visits.
  Don't fetch from them. Early in B1b some StockSnap previews and a few Unsplash pages were fetched before this was checked;
  none of those downloads is used. The Unsplash-made photos in the set are Commons copies, published as CC0 before June 2017.
- 22, not the planned "about 24": six first picks were cut for a brand name, a beer list, recognizable faces or looking like a menu.
- No picture of a bar counter: it would pass for the bar's own place.

### 4. How it works
- `lib/promo/readyPhotos.ts`: `READY_PHOTOS` (id, games as `VenueGameKey`, focus in percent, creator, source page, download,
  licence, date), `readyPhotosFor(game)`, `readyPhotoUrl(photo)`. Load them with `crossOrigin="anonymous"`.
- `focus` works like CSS `object-position`: offset = (scaled size − box) × percent.
- **`PromoGameId` (`nfl_pickem`) is not `VenueGameKey` (`nfl-pickem`)**: B2 and B3 need one mapping.
- A "What's on" design has no game key: pick from any photo.
- `npm run ready-photos:sync` only adds (`--dry-run --out FOLDER` to look first). New artwork = new id. The worktree has no
  `.env.local`; give Node the main checkout's with `--env-file`.

### 5. Traps
- A header-only (`HEAD`) request to storage answers `no-cache`; a real download says one year.
- Wikimedia answers 429 to quick full-size downloads; the script waits and retries. Its search is often "too busy".
- The `.env.local` protection hook reads heredoc text: write docs that mention that file with the editing tools.

### 6. Checks
- `npm run test` 11,202 passed, 13 skipped; lint and `npx tsc --noEmit` clean. `tests/ready-photos.test.ts` needs 3+ photos per game.
- Post (4:5) and Story (9:16) crops of all 22 were looked at, small. All 22 public addresses answered 200.
- **Not checked:** the photos under real titles (B2 does that), and small lettering at full size on every one.

### 7. Cost
7.7 MB stored once; a phone downloads up to 3, then keeps them for a year.

### 8. Waiting on Andrew
Nothing for B2 to start. B2 asks for his OK on real renders before B3.

### 9. First steps
Read plan §7 B2 and `docs/instagram-growth-plan-mockups/posts.js`; use `brandInk` from `lib/venueBrand.ts` for text on a bar's color.
