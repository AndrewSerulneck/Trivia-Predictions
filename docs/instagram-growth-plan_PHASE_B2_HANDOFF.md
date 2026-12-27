# Instagram growth plan — Phase B2 handoff (new design engine)

**For Andrew:** the new post maker works for Live Trivia and the new "What's on" post, in all three styles you kept: Full Photo, Bold
Color and House Card. The bar and the game lead, and Hightop is one small "Powered by" line. A bar with no logo or photo still gets a
finished post. **Nothing is live:** Share to social still makes the old pictures until phase B4.
**You OK'd the [real pictures](https://claude.ai/artifact/9kK6LP4qUMikL9SKivJLQc) on 2026-12-26**, except the concert photos behind Live Trivia.
Those are gone, and three bar and restaurant photos took their place. Nothing else is needed from you before B3.

## For the next agent

### 1. Next phase
**B3, every other game and every prize** (Opus 5.6 / medium): plan §7 B3. Andrew OK'd the B2 pictures on 2026-12-26 and
his one change is made (I30), so B3 can start. Out of scope: Reels and the Share to social screen (B4), drawing on the server (C1), and the
parked alcohol phases L1, L2, M3 (don't start or re-pitch).

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. B2 and its photo change are the last commits, **not pushed, not deployed**; so
  are B1 (its migration is in production) and B1b (its photos are in production storage). Part B ships together at B-Ship.
- No migration, data change or env var in B2. One production write: three new photos were added to storage (`venue-brand/_ready/`). The seven
  dropped photos are still there, unused; nothing links to them, and they can be deleted at B-Ship.
- `origin/main` was `6c54a3f6` on 2026-12-26 and is already merged in.

### 3. Decisions
- **Built beside the old end card, not into it.** `lib/promo/promoEndCard.ts`, `ShareToSocialSheet` and the Reel are unchanged, so
  the live old pictures still have the brand row, the "Play on" button and the "Follow" line. The new designs never had them. B4
  switches the sheet and Reels over and deletes the old end card. Social plan D13, D17, D19, D33 and D34 end there.
- **Ready-made photos (I30, Andrew):** places like our customers' (bars, restaurants, hotels, social clubs) or the sport, never a concert.
  Out: `crowd-red-light`, `raised-hands`, `red-stage`, `stage-lights`, `big-night-out`, `friends-at-dusk`, `sunset-crowd`. In:
  `stained-glass-lamp`, `dining-room-at-dusk`, `corner-table`. `tests/ready-photos.test.ts` refuses concert words. Hotels and social clubs have
  no photo of their own yet; the lounge we found was mostly a wall of liquor bottles. Every game has at least 3.
- One prize reads "Win a $50 gift card". Several are listed with how to win each. When there isn't room, fewer are listed and
  the rest counted ("+ 2 more prizes"). "How to win" is never dropped from a prize that is shown.
- A bar's color fills Bold Color. In House Card a dark or strong color becomes the card, and a light one becomes the gold trim. In
  Full Photo it tints the dark, and colors the date only at 7:1 or more.
- Full Photo darkens the photo only as much as the words need, measured from the photo.
- "What's on": the next 7 days, or this month (next month once under 7 days are left). Under two games there is no such post. Squares and
  Bracket aren't listed (no day to give). NFL Pick 'Em is listed only during the 18 regular-season weeks: **change `inNflSeason` in
  `whatsOn.ts` if a playoff game is ever added.**

### 4. How it works
Everything is in `lib/promo/posts/`. Plain data in, a `StoryRenderSpec` out, no canvas until the last step:

| File | What it holds |
|---|---|
| `buildPost.ts` | `buildPostLayout(input)` → `{ spec, frame, picture }`; `POST_STYLES`; `firstPostStyle` (I29) |
| `styles/fullPhoto.ts`, `boldColor.ts`, `houseCard.ts` | The three layouts. They never name a game |
| `postThemes.ts` | One entry per game: colors, drawn sign, Bold Color's window. **B3 adds the other games here** |
| `postLayout.ts` | Shared pieces: `placeLogo`, `barDetails`, `prizePiece`, `rowsPiece`, `pickLevel` (shrinks the title, then lists fewer prizes) |
| `postWords.ts` | `gameSubject`, `whatsOnSubject`, `prizeEntries`, `typeset`, `POWERED_BY` |
| `postColors.ts`, `logoLook.ts`, `photoLook.ts` | Colors that always read; plates and margins for logos; how bright a photo is |
| `postPhotos.ts` | `postPhotoChoices(subject, own)`: the bar's own first, then ready-made; `VENUE_GAME_OF` maps the two id spellings |
| `whatsOn.ts` | The week or month list from schedules the dashboard already loads |
| `postRender.ts` | Browser only: `renderPost` → JPEG. Tries 3 photos, then the drawn artwork; a logo that fails becomes the name |

Shared code changed: `lib/socialShare/pictureText.ts` (text fitting, moved out of `selfieFilters.ts`), `storyCanvas.ts` (pictures can
be cropped to cover, clipped to a shape, and drawn under the shapes with `underlay`), `pictureFonts.ts` (`archivo-wide`, and measured
widths for all faces).

### 5. Traps
- Safari ignores a font width named in a canvas `font`. That is why `archivo-wide` is its own face with a pinned width.
- Fraunces draws wider letters at small sizes. Its widths were measured at 34px; measuring at 1000px makes lines overflow.
- `PromoGameId` has no Speed Trivia, Prop Bingo or Fantasy Sports. B3 must widen it or `PostDesignId`; `VENUE_GAME_OF` and
  `POST_THEMES` then need entries.
- `promoOptions` offers NFL Pick 'Em all year. `whatsOn` handles that; a single-game post does not yet.
- Ready-made photos were judged in all three styles under a Live Trivia title only. All read well. `sliders-to-share` and
  `hoop-and-net` are pale, so Full Photo turns them grayish. `desk-notebook` crops to a plant pot in Full Photo. Judge each again under its own game.
- `git fetch` fails in this repo because of a broken file, `.git/refs/heads/feat/victory-selfie 2` (it looks like an iCloud copy). It was
  left alone. `git ls-remote origin main` works.
- Full Photo's shading works from averages, so small bright lamps right behind the bar's name can slip through: a chandelier photo gave 2.7:1
  where 3:1 is wanted. None of our photos does this, but a bar's own could. Fix `readPhotoLook` in B3 (count a square's brightest pixels, not only
  its average), then check that the approved pictures barely change.
- Use invented bar names in samples: this repo is public.

### 6. Checks
- `npm run posts:preview` draws 199 posts with the real code in about 15 seconds. It fails on a line wider than planned or words that don't
  read on the pixels behind them. Contact sheets go to `tmp/post-previews/`. Add `-- webkit` for Safari's engine, or a sheet name for one sheet.
- 2026-12-26: 211 drawn, 0 problems, in both engines; largest file 0.60 MB. Every sheet was looked at. After the photo change: 199 drawn, 0
  problems, in both engines.
- Tests: `tests/posts-layout.test.ts` (1,008 combinations), `posts-parts`, `posts-whats-on`, `posts-render`. The full suite, lint and
  typecheck pass. The selfie check (`node scripts/render-share-cards.cjs --selfies`) still draws 90 with 0 problems.
- Run the suite as `for n in 1 2 3 4; do npx vitest run --shard=$n/4 --maxWorkers=3 & done; wait`.
- **Not checked:** a real phone, a real bar's logo, and the production build (`npm run build`). No screen uses the code yet.
- Cost: none. Pictures are drawn on the partner's own device; a post loads one photo and one logo from public storage.

### 7. Waiting on Andrew
Nothing for B3.

### 8. First steps for B3
1. Fix the shading of small bright lamps (section 5).
2. Widen the game ids, then add a theme for each game in `postThemes.ts`. `npm run posts:preview` needs a sheet per game.
3. Extend `tests/promo-coverage-contract.test.ts` and build the game × prize × size × style × logo/photo matrix from the registries, starting from
   `tests/posts-layout.test.ts`. Split it into files.
4. Look at every sheet before calling it done.
