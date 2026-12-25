# TV channels, Phase 1 handoff (mockups), 2026-12-25

## For Andrew

The mockups are ready for your review (Phase 2): https://claude.ai/artifact/6eKoLLNWZn81edZf84oDN9 (private to you).
Nothing is live and no app code changed. Pick under each frame, press **Copy answers**, and paste them back.

Your choices:

1. **Menu:** two rows of four (recommended) or one row of eight.
2. **"Which game?" list:** keep or change.
3. **Long and repeated names:** keep or change.
4. **Flipping bar:** the game shrinks to make room (recommended) or the bar floats on top; team names only, or team names
   with players. A floating bar hides a score during Closing Time.
5. **Nobody playing:** the existing "Play Crowd Sourced" slide.

## For the next agent

### Next step and scope

Phase 2 is Andrew's review. Record the answers as decisions C16 onward in `docs/tv-channels-plan.md`. Phase 6 (menu tile,
list, pick) and Phase 7 (arrows, bar) build what he approves. No app code was written in Phase 1.

### State

- Branch `feat/tv-channels`, worktree `.claude/worktrees/tv-channels`, from `origin/main` `0af4aa4e`. Nothing pushed.
- Phase 3 was being built in the same worktree, in another session, while Phase 1 finished. Phase 1 commits only its two
  files below. It edited the plan's Phase 1 row, Phase 2 row and Phase 1 details, and left them uncommitted for Phase 3's
  commit. The plan's Status line is Phase 3's to edit.
- No migration, data, env var or deploy.

### Files

- `docs/tv-channels-plan_PHASE_1_MOCKUPS.src.html`: the review page, self-contained (screenshots inline, about 900 KB).
  Republish to the same artifact: slug `2db3cc49-4adf-4d6b-ae13-b41370bbffba`, version `1798217338-9d5c`.
- This file.

### What the mockups propose (1920×1080 design pixels)

Not approved yet.

- **Menu:** order Auto, Live Trivia, Crowd Sourced, Pick 'Em / Leaderboard, Prizes, Category Blitz, Snatchphrase. Tiles
  228 px high, 82 px icon, 40 px name, gap 22; sheet padding 36 / 80 / 48, gap 28. New icon: a group of three people
  (path in the page's `ICONS["Crowd Sourced"]`).
- **List:** a bottom sheet like the menu, "Which game?" 56 px. Rows 100 px, gap 10, one per game, so 8 fit. Each row: check
  (game on screen), Regulars' team name 32 px in team colour over players 36 px, "vs", Walk-Ins the same, then "Waiting for
  players" for a lobby. Player names longer than 12 characters are cut with "…", and the line is cut if five still don't fit.
- **Bar:** the whole game layer scales to 0.8889 from its top left and moves to (107, 120), corners 28 px; the bar sits in
  the freed strip (top 12, height 96, left and right 107) with 84 px round arrows at the ends, team names 48 px and
  "Game 2 of 3" 40 px. With players: team names 40 px over 28 px names.

### Facts and traps

- **A floating bar cannot work as the plan first asked.** All 17 Crowd Sourced scenes were checked: the only free strip
  (top right) collides with the "Closing Time" title and the Walk-Ins score in `closing` and `closing-reveal`. No strip at
  the bottom is free in a round (the clock).
- If the shrink is approved, Phase 7 scales the screen layer in `VenueScreenClient.tsx`, not each game screen, so later team
  games get it free. It needs `transform-origin` top left (the default, centre, cut off the bottom in the mockup). Scaling a
  layer with canvases is **not tested on a Fire TV**; add it to Phase 10.
- Player names can be long (`lib/usernameModerator.ts` slices at 50). Team names are at most 16 characters
  (`lib/crowdSourced/rules.ts`).
- Real-screen screenshots without secrets: `git archive origin/main` into a scratch folder, symlink `node_modules`, stub
  `app/venue/[venueId]/screen/page.tsx` and `app/api/venue-screen/state/route.ts` to build state with
  `applyVenueScreenDebugMode`, then `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true npx next dev --webpack -p <free port>`. For the
  held slide set `state.idle.heldSlide = "crowd-sourced"` on `?mode=carousel`. Remove `debugMode ||` from the
  `VenueScreenStatus` condition in the copy to hide the debug badge.

### Verified

The page was opened in Chromium: no page errors, no sideways scroll at 390 px, frames read at full 1920×1080, the toggles
and answer box work. The 4-second replay animation was not watched. Not seen on a TV. `npm run test`, lint and `tsc` were
not run for Phase 1: it adds two files under `docs/`, and the worktree held Phase 3's unfinished code.

### Open questions for Andrew

The five choices above.

### Recommended first step

Get the answers, write them into the plan as C16 onward, and change the page only for frames marked "Change". Phase 6 is
Opus 5.6 / high; Phase 7 is Sonnet 5.6 / high.
