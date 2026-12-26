# Instagram growth plan — Phase B1 handoff (the bar's logo, photos and color)

**For Andrew:** a bar can add its logo, up to three photos, one color and its Instagram @name. It is in Account Settings under "Your
brand", and in Share to social. If the logo or photos are missing, Share to social says "Your logo and photos make better posts." with
**Add yours**; it can be dismissed and never blocks sharing. You can remove a bar's picture on the admin venue form.
**Not live.** Posts don't use the pictures yet: that is B2, and all of part B ships together. The database
change (one new table and one new storage folder) is in production; nothing existing changed. Nothing needs you.

## For the next agent

### 1. Next phase
**B1b, ready-made photos** (Sonnet 5.6 / medium): plan §7 B1b. Out of scope: the new designs (B2), the parked alcohol phases (L1, L2, M3).
The bucket for the photos exists.

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`, from `origin/main` `21c6d6e2` with part A merged in at
  `53b6a9fc` (A-CR.2). **Not pushed, not deployed.** Another session was doing A-CR.3 in `.claude/worktrees/victory-selfie`; don't work there.
- Part A is included because it holds this plan, a migration already in production (`20261226040000`) and the shared picture renderer. **Merge
  `main` in after A-Ship.** Expect small conflicts in this plan's status lines.
- **Migration `20261226144208_venue_brand.sql`: applied to production 2026-12-26** with Andrew's OK. Checked read-only: the server can read
  the table, the browser role is refused (42501), the bucket is public with a 3 MB limit and PNG/JPEG/WebP only, and both are empty.
  Undo is in the file's header. Until this branch ships, another branch's `supabase db push` will say production has a migration it
  lacks. Copy the file over; never "repair" it away.

### 3. Decisions
- **A color is suggested, never set by itself:** "Use your logo's color" shows until the bar picks one. No color is fine (`null`).
- Dismissing the nudge is remembered on that device, per bar. A quiet "Your brand" row stays, so the panel can still be opened.
- The Instagram box is only in Account Settings: Share to social already has one. Both save the same `venues.instagram_handle`.
- Admin can only remove, not add.
- No minimum size: a small photo is accepted and will look soft on a 1080 px post. B2 decides if that matters.

### 4. How it works
- Rules and words: `lib/venueBrand.ts`. `brandInk(color)` gives white or pure black, always at least 4.5:1. B2 must use it.
- Browser: `lib/venueBrandImage.ts` shrinks (logo 512 px, photo 1600 px) and drops hidden data such as location; `lib/venueBrandClient.ts` calls
  the API. Upload is three steps: `POST /api/owner/venues/brand/upload` (signed address) → the file goes straight to storage →
  `PATCH /api/owner/venues/brand` opens it, checks type, size and pixels (`lib/venueBrandFile.ts`), then saves it.
- Server: `lib/venueBrandStore.ts`. Two saves at once are both kept (the write is refused if the row moved, then retried). A replaced or removed
  file is deleted. A file that never got saved is swept an hour later by that bar's next upload. No scheduled job.
- Deleting a venue removes its files: `removeVenueBrandFiles` in `lib/admin.ts`, `lib/signupSweep.ts`, `lib/pendingSignup.ts`, `lib/venueAddition.ts`.
- Screens: `components/owner/brand/*` (`useVenueBrand`, `VenueBrandPanel`), `components/owner/account/BrandRowPanel.tsx`,
  `components/owner/social/ShareBrandSection.tsx`, `components/admin/sections/VenueBrandPictures.tsx`. `?open=brand` opens the row (D3 can use it).

### 5. Traps
- Not the TV's brand: that is `venues.screen_brand_*`.
- Show a brand picture with `crossOrigin="anonymous"`, always. Without it a browser can keep a copy that a canvas isn't allowed to export.
- Supabase CLI 3.7.0: use `--remote=pkmxupsayzshvpirkaav`, add `</dev/null`, and run one command at a time. Two at once fail with "password
  authentication failed".
- For ready-made photos (B1b), use a folder no venue id can have, such as `_ready/`. The bucket refuses files over 3 MB.

### 6. Checks
- Full suite: 11,194 passed, 13 skipped (`npx vitest run --shard=n/4 --maxWorkers=3`, four side by side). After it, only the migration's name, a
  comment and two React keys changed; the tests that cover them were run again. Lint, `npx tsc --noEmit` and `npm run build` are clean.
- `node tests/browser/venue-brand.mjs [folder]`: Chromium 390 px and WebKit 350 px, with real shrinking, canvas and a cross-origin upload to a
  local stand-in for storage. Screenshots looked at.
- Production storage allows other sites to read public files and to send signed uploads (checked by reading headers only).
- **Not checked:** a real upload to Supabase, an iPhone's photo picker (HEIC), and the signed-in pages. All three are for B-Ship.

### 7. Cost
One small read per bar per visit to Share to social or the Account Settings row; about 1.5 MB stored per bar (plan §8). Pictures are cached for a year.

### 8. Waiting on Andrew
Nothing for B1b, unless a photo costs money.

### 9. First steps
1. Read plan §7 B1b and I26, then pick photos and record each licence in `lib/promo/readyPhotos.ts`.
