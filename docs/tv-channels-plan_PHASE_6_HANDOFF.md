# TV channels, Phase 6 handoff (the menu, the "Which game?" list, the pick), 2026-12-25

## For Andrew

- **The TV menu is now two rows of four**, with bigger names and a new Crowd Sourced picture.
- **Pick Crowd Sourced while two or more groups are playing and the TV asks "Which game?"** Up and Down move, the middle
  button picks, Back returns to the menu.
- **The TV remembers the group you picked**, through their rematch and a reload. When they are done it goes back to the game
  that started first. Choosing another channel forgets the pick.
- **Nothing is live.** It ships with the rest of the plan in Phase 9. Nothing needs you now.

## For the next agent (Phase 7, Sonnet 5.6 / high)

### 1. Goal and scope

"Phase 7" in `docs/tv-channels-plan.md`: Left / Right flip between groups' games on a group game's channel, and the bar (C18: the
game shrinks for it; C19: team names only). Out of scope: the server, the list, the review (Phase 8).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`.
  Commits: `d4a46b64` (1), `86b17752` (3), `e8dc591f` (4), `013da11f` (5), then Phase 6's, the commit that adds this file.
  **Nothing pushed or deployed.** Push only in Phase 9.
- No migration, data change, env var or store release in this phase. Phase 5's migration is on production.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. The one in this worktree is current.

### 3. Decisions made in this phase

- C22: Left / Right in the menu stop at the end of a row. C23: the check means "on this TV now".
- Picking the game already on screen makes one request, so the server starts honouring it, and nothing fades.
- In the list, if the focused game itself ends, the focus goes to the row that took its place.
- A preload too old to show (3 s) can still fill the list for 20 s (`TV_PRELOAD_PEEK_MS`): it only names games, and the server
  checks the pick.
- The pick is stored with its venue and channel, so changing venue needs no clearing.

### 4. Files

- `components/venue-screen/useTvMenu.ts`: `moveTvMenuFocus` (two rows), `TvMenuList`, `openTvMenuList`, `moveTvMenuList`,
  `followTvMenuList`; the hook now takes `venueId` and `gamesRef`, and returns `pickCount`, `pickedGameRef`, `adoptPickedGame`,
  `followGames`, `selectGame`. **`pick(view, gameId)` inside it is the one way a person's choice is made: Phase 7's arrows call it.**
- `components/venue-screen/TvGameList.tsx` (new, the list), `TvMenuParts.tsx` (new: ring, check, stroke), `TvMenu.tsx` (layout,
  icon, shows the list in the same sheet).
- `components/venue-screen/VenueScreenClient.tsx`: `groupGameOnScreen`, `pickSwapKey` by game id, `gamesRef` (from the screen on
  show, or `preloader.peek`), and the poll: it restarts on `pickCount`, reads `pickedGameRef` as it makes each request, and calls
  `adoptPickedGame(askedGame, pickedId)` with each answer.
- `lib/tvApp.ts`: `readTvGroupGame`, `rememberTvGroupGame` (`tp_tv_group_game`). `lib/tvScreenPreload.ts`: `peek`.
  `lib/venueScreenBrand.ts`: `SCREEN_GROUP_SIDES` (team colours and marks; use them for the bar).
- Tests: `tests/tv-which-game.test.ts` (new), `tests/helpers/tvMenuKeys.ts` (new: arrows from one tile to another); the menu, switching,
  smoothness, night, change venue, preload and contract tests follow the new layout.

### 5. Facts and traps

- **`pickedGameRef` is a ref on purpose.** Making it state would restart the poll each time the server moves the pick to a rematch.
- An answer only changes the pick if it was asked for with the pick the TV still has. Keep that check when presses outrun answers.
- `pick` does nothing when the view and game are unchanged. For "step from the last game asked for", read `pickedGameRef`, and fall
  back to `groupGames.shownId` when it is null.
- The contract test forbids the group game's name in `useTvMenu.ts`, `useTvScreenPreload.ts`, `TvGameList.tsx` and `TvMenuParts.tsx`. Add the
  bar's file.
- A game fading out over another is two `CrowdSourcedTvScreen`s for 250 ms. Its sounds and effects are claimed per game and
  moment, so flipping back never replays one, but a game seen for the first time plays its current moment once. Listen to that
  with quick flips.
- In jsdom `ScreenTransition`'s exit doesn't finish under fake timers, so `tv-which-game.test.ts` stands in for it.
- The shrink (C18) scales the screen layer in `VenueScreenClient.tsx`; sizes are in the Phase 1 handoff. The hint and corner QR sit
  outside that layer.
- Claude Code's shell may start in the main folder. Run every command from the worktree.

### 6. Verified

- `npm run test` (10,784 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`.
- In Chromium at 1920×1080, from a scratch copy with no secrets and a stand-in state API, `?tvtest=1`: the menu; the list from Auto with
  one request; a pick; the list on the channel; a game ending with the list open; a rematch followed; a reload; a finished pick let go;
  eight games with long names (the sheet fits); nobody playing. No page errors.
- `auto-golden.json` is unedited.
- **Not verified:** a real TV, the live connection moving between two real games (unit-tested only), and the real server with a
  real pick from a browser (Phase 5 tested the route).

To repeat the browser check: copy the tracked files to a scratch folder, symlink `node_modules`, replace
`app/venue/[venueId]/screen/page.tsx` and `app/api/venue-screen/state/route.ts` with stubs built on `applyVenueScreenDebugMode`, and run
`NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true npx next dev --webpack -p 3177`. Never port 3000 (Andrew's).

### 7. Open questions for Andrew

None.

### 8. First steps

1. `cd` to the worktree, `git log --oneline -6`, check `git status` is clean.
2. Read "Phase 7" in the plan, then the key handler and `pick` in `useTvMenu.ts`.
3. Write the stepping as a pure function beside `moveTvMenuList` with its tests, then the keys, then the bar and the shrink.
