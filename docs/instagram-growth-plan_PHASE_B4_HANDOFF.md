# Instagram growth plan — Phase B4 handoff (the new Share to social screen and Reels)

**For Andrew:** Share to social now makes the new posts. A partner picks a game, sees three finished pictures, taps one and shares it.
Reels end on that same picture and move more calmly, with the same sounds. There is a caption to copy. The old designs are gone.
**Nothing is live yet:** it goes out at B-Ship. Nothing is needed from you. Worth a look before then: the nine game looks from B3, and
one dull ready-made photo (`pen-and-notebook`). I haven't tried it on a real phone.

## For the next agent

### 1. Next phase
**B-CR, code review of part B** (Opus 5.6 / high): every change of B1, B1b, B2, B3 and B4 on `feat/partner-posts-v2`. Verified findings
become remedial phases in the plan (project CLAUDE.md, "Code review findings"). Then B-Ship (Sonnet 5.6 / medium). Out of scope: drawing
on the server (C1), automatic posting (C3), and the parked alcohol phases L1, L2, M3 (don't start or re-pitch).

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. B4 is the last commit. **Not pushed, not deployed**; B1, B1b,
  B2 and B3 are on the same branch. `main` was last merged in at `6c54a3f6` (2026-12-26), so merge it again before B-Ship.
- B4 has no migration, data change, env var, storage file or production write. (B1's migration `20261226144208` is already in production.)

### 3. Decisions made here (Andrew hasn't been asked)
- **One list of games.** `postGames.ts` was folded into `lib/promo/promoTemplates.ts`; `PromoGameId` now has all 11.
- **D33 ticks kept:** handle on when saved, address off the picture. The **caption always says the address**: it is the "where". There
  is no bar-name tick; the bar's name is always on.
- **The game list is two columns** (nine entries in one column pushed the pictures off the screen).
- **"What's on"** is two entries in the game list (this week, and the month). It has no prize ticks.
- **"Change photo" steps one photo at a time**: the bar's own first, then ready-made ones. All three pictures change together.
- **A Story has no caption** (Instagram has nowhere to put one).
- **Reel:** the picked picture's Story. Photo and bar hold still (the photo eases out by 6%) while game, time, prize, then the small print
  fade up. Same length, sound cues and MP4 path. It ends on exactly the Story picture.
- Size hints are just "4:5" and "9:16".

### 4. Files
| File | What |
|---|---|
| `components/owner/social/ShareToSocialSheet.tsx` | The screen. Picker from `postOptions` + `whatsOn`; three `PictureJob`s; first style from `firstPostStyle` |
| `.../useSharePictures.ts`, `useShareReel.ts` | Draws the three pictures one at a time, picked one first; Reel preview / make / cancel |
| `.../ShareEditPanel.tsx`, `ShareCaption.tsx`, `shareUi.tsx` | "Edit" ticks and "Change photo"; caption and copy button; shared bits |
| `.../ShareBrandSection.tsx` | B1's nudge. Now takes the brand state from the sheet |
| `.../postNowProps.ts` | New shape for the switched-off Post now panel |
| `lib/promo/promoReel.ts`, `promoReelRender.ts` | Timeline (`reelBeatStartS`) and the new scene, built from the post's layout |
| `lib/promo/posts/*` | Blocks carry a `beat` (`StoryBeat`); `postRender.ts` exports `readPost` |
| `lib/promo/promoCaptions.ts` | What, when, prize, address, 3 hashtags |
| `lib/promo/promoArt.ts` | Cut to the helpers the new styles use |
| `app/api/owner/social/posts/route.ts` | Accepts every game and `whats_on` (`social_posts.template_id` has no database check) |
| Deleted | `promoEndCard`, `promoPrizePanel`, `promoThemes`, `promoThemeTypes`, `promoMotion`, `promoRender`, `themes/*`, `posts/postGames`, `scripts/preview-promo-themes.cjs`, `tests/promo-themes-contract.test.ts` |
| Docs | `CLAUDE.md` (two feature rows), `game-themes-plan.md` and `partner-social-promo-plan.md` standing rules, the growth plan |

### 5. Traps
- Reels need a secure page to encode. `scripts/preview-posts.cjs` serves `https://posts.local`, and uses Google Chrome when installed
  (bundled Chromium can't encode H.264).
- The sheet draws nothing until games, prizes, brand and share details are all in (or have failed), so pictures aren't drawn twice.
- `tests/venue-seen-questions-paging-contract.test.ts` reads git's file list: a deleted file fails it until the deletion is staged.
- Chrome's headless screenshot of a very tall sheet sometimes tiles it. That is the capture, not the page.
- Post now is still off. Turning it on (C2) needs `postNowProps` checked against the panel again.

### 6. Checks (2026-12-26)
- `node tests/browser/share-to-social.mjs [folder]` (**new**): the real sheet in Chrome at 390 px and WebKit at 350 px, with stand-in data.
  Picks, sizes, Edit, Change photo, What's on, caption copy, download, a real 1080×1920 Reel; nothing sticks out, no text under 12 px.
  Screenshots looked at. `node tests/browser/venue-brand.mjs` still passes.
- `npm run posts:preview`: 514 posts, 0 problems, largest 0.42 MB. `npm run posts:preview -- reel`: the held frame differs from the Story
  post by 0.5–1.3 of 255 and the seam by at most 1.8 (limit 4); 15 s with a prize, 10 s without; MP4s 10–11 MB. Contact sheets looked at.
- Full test suite (4 shards), `npm run lint`, `npx tsc --noEmit`: all pass. The `/verify` skill covers game pages only, so it did not apply.
- **Not checked:** a real phone (share sheet, Reel speed, iPhone), a real bar's logo and photos, and `npm run build`.
- Cost: no new server work. Pictures and Reels are made on the partner's phone. Each open makes two small cached reads, plus ready-made
  photos from storage (about 350 KB each, one or two per game picked, then cached).

### 7. Waiting on Andrew
Nothing.

### 8. First steps for B-CR
1. `git diff 6c54a3f6...HEAD --stat`, then review by risk: B1's uploads, store and migration first; then the sheet and Reel; then the styles.
2. Read plan §9 (rules) and §6b (the form part A's findings took).
3. Run the checks in §6 above and the B1–B3 handoffs' own.
