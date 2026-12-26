# Instagram growth plan — Phase B3 handoff (every game, every prize)

**For Andrew:** the new post maker now covers all 11 games, plus "What's on", in all three styles. Each game has its own colors, drawn sign
and photo shape. Every prize a bar can offer fits, with how to win it. Speed Trivia, Prop Bingo and Fantasy Sports get posts for the first
time. **Nothing is live:** Share to social still makes the old pictures until B4 and B-Ship. Nothing is needed from you.

## For the next agent

### 1. Next phase
**B4, Reels in the new look and the simpler Share to social screen** (Sonnet 5.6 / high): plan §7 B4. Out of scope: drawing on the server
(C1), automatic posting (C3), and the parked alcohol phases L1, L2, M3 (don't start or re-pitch).

### 2. Starting state
- Branch `feat/partner-posts-v2`, worktree `.claude/worktrees/partner-posts`. B3 is the last commit. **Not pushed, not deployed**; B1, B1b and B2
  are on the same branch. Part B ships together at B-Ship. `main` was last merged in at `6c54a3f6` (2026-12-26).
- No migration, data change, env var or production write in B3. No new files in storage.

### 3. Decisions (the planner's or this phase's; Andrew hasn't been asked)
- **The three new games live in `postGames.ts`, not in `PROMO_TEMPLATES`.** Adding them there would have put them on the live Share to social
  sheet with no old design. B4 retires the old designs, and the two lists can then become one.
- **There is no per-bar switch for games in this product.** "Switched on for that venue" therefore means: its site-wide flag is on, it is
  in season, and it has a schedule or prize where it needs one. `postOptions` is the one place that decides.
- NFL Pick 'Em is offered only when the next 7 days touch the 18 regular-season weeks. **A playoff game needs `inNflSeason` changed**
  (now in `postOptions.ts`). Squares and the Bracket need a prize, as before, and stop once their card window has closed.
- "What's on" also counts Speed Trivia (daily), Prop Bingo and Fantasy Sports (weekly). They come last, so they mostly add to
  "+ 3 more games". Every bar now has a list, even with nothing scheduled.
- "When" lines written here: Speed Trivia "Play any time"; Prop Bingo "Play along with live games"; Fantasy "Pick your players before the game".
- **Photos: 17 now.** `desk-notebook` came out (it cropped to a cactus pot). `sliders-to-share` is `windowOnly`: it turned to grey haze under
  Full Photo's title. `hoop-and-net` no longer goes on Super Bowl Squares. The list's order is the order a game uses them.
- "Earn 1,000 points" now has its comma (`promoPrizes.ts`). The live old sheet gets this too when the branch ships.

### 4. Files (`lib/promo/posts/` unless said)
| File | What |
|---|---|
| `postGames.ts` (new) | `POST_GAMES`, `postGameFor`: every game's name, title, "when" line, "What's on" line and Venue Home key |
| `postOptions.ts` (new) | `postOptions({ schedules, prizes, nowMs, span? })`: what a bar can post about now. **B4's game picker should use this**, not `promoOptions` |
| `postArt.ts` (new) | The drawn signs and Bold Color's windows |
| `postThemes.ts` | One entry per game. It is a full `Record`, so a missing game doesn't compile. `windowEmblem` is the sign for a window that is itself a picture (a football) |
| `postPhotos.ts` | `postPhotoChoices(subject, style, own)` now takes the **style** |
| `photoLook.ts` | Counts small bright lamps, not only a square's average (B2's known gap) |
| `postColors.ts` | `onPop` and `art` fall back to the background color where the normal one wouldn't read |
| `tests/helpers/postPrizes.ts` | Every prize, built from `REWARD_DEFINITIONS` × ways to win × prize kinds |
| `tests/helpers/postRules.ts`, `postMatrix.ts` | The layout rules, and game × prize × size × logo/photo |

### 5. Traps
- A "cut-out" in a sign is painted in the background color; it isn't a real hole. Full Photo's faint sign is therefore a solid tint, not a see-through one.
- The rules skip single-letter texts: they are artwork ("?", "A").
- `readyPhotosFor` ignores `windowOnly`. Go through `postPhotoChoices`.
- One prize's wording can be the start of another's ("… top of your bracket" / "… · Top 3 win"). Count exactly in tests.
- Shared prize wording has two rough edges, left alone because the wallet uses it too: "$1250 gift card" has no comma, and a plural name in the
  middle of a custom item reads "a Loaded Nachos for…".
- `git fetch` fails here because of a broken file, `.git/refs/heads/feat/victory-selfie 2`. `git ls-remote origin main` works.
- Use invented bar names in samples: this repo is public.

### 6. Checks
- `npm run posts:preview` (add `-- webkit` for Safari's engine; add a sheet name for one sheet). New sheets: `games`, `prizes`; `artwork` and `ready-photos` now
  show every game. 2026-12-26: 514 drawn, 0 problems, in both engines; largest 0.57 MB. The post sheets and the `games`, `prizes` and `artwork` Story sheets were looked at.
- The pictures Andrew approved barely changed: of 145 compared with B2, 128 are identical, 13 differ by under 0.2 of 255 a pixel (the lamp fix), and 4
  no-photo Full Photo ones by up to 1.3. That comparison was made before the photo list was reordered.
- `tests/posts-matrix-{full-photo,bold-color,house-card}.test.ts`: every game and prize. `tests/promo-coverage-contract.test.ts`: every Venue Home game has a bar
  post. `tests/posts-options.test.ts`: seasons. The lamp test fails without the fix.
- Full suite: 11,275 passed, 13 skipped; lint and typecheck clean. The `/verify` skill (game pages) had nothing to drive: the browser check is `posts:preview`.
- Run the suite as `for n in 1 2 3 4; do npx vitest run --shard=$n/4 --maxWorkers=3 & done; wait`.
- **Not checked:** a real phone, a real bar's logo, and `npm run build`. No screen uses the code yet.
- Cost: none. Pictures are drawn on the partner's own device from data the dashboard already has.

### 7. Waiting on Andrew
Nothing for B4. Worth showing him at B4: the nine new looks, and that `pen-and-notebook` is the dullest photo left.

### 8. First steps for B4
1. Read plan §7 B4 and `components/owner/social/ShareToSocialSheet.tsx`.
2. Feed the picker from `postOptions` and the pictures from `renderPost` + `postPhotoChoices(subject, style, own)`; first style from `firstPostStyle`.
3. Update Reels, then delete `promoEndCard.ts` and the old themes once nothing uses them, and fold `UNSHARED_GAMES` into one list.
4. `app/api/owner/social/posts/route.ts` accepts only `PROMO_TEMPLATES` ids. It must accept `POST_GAMES` and `whats_on` before those can be posted.
