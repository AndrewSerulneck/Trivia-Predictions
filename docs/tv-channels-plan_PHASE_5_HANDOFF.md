# TV channels, Phase 5 handoff (list the games, honour a pick), 2026-12-25

## For Andrew

- **The server can now list every group's Crowd Sourced game at a bar, and keep a TV on the group you pick**, through their
  rematch. There is nothing to see yet: Phase 6 adds the list to the menu, Phase 7 the Left / Right buttons.
- **One database change is on production:** a new read-only function. Nothing live uses it yet.
- **Your mockup answers are recorded:** two rows, keep the list, shrink the game for the bar.
- **One small default to check:** you didn't say whether the flipping bar shows team names only or players too. It will be
  team names only, as drawn first in the mockup.

## For the next agent (Phase 6, Opus 5.6 / high)

### 1. Goal and scope

"Phase 6" in `docs/tv-channels-plan.md`: the menu's two rows of four (C16), the "Which game?" list (C17), and the pick
carried through the poll and the preload. Out of scope: Left / Right and the bar (Phase 7), the server (done here).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`.
  Commits: `d4a46b64` (1), `86b17752` (3), `e8dc591f` (4), then Phase 5's, the commit that adds this file. **Nothing pushed or
  deployed.** Push only in Phase 9. `node_modules` is a symlink to the main folder's.
- **Migration `20261225171208_crowd_sourced_tv_pick.sql` was applied to production on 2026-12-25.** Undo:
  `drop function public.crowd_sourced_tv_pick(text, integer, integer, boolean, uuid, integer);` as a new migration. No data
  changed. The file is only on this branch until Phase 9: another branch's `supabase db push` will complain that production
  has a migration it lacks. Never "repair" it away.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. The one in this worktree is current.

### 3. Decisions made in this phase

- **C21: `pickedId` is always the game on screen, or null.** During a picked game's result it stays the finished game, and
  becomes the rematch when the rematch shows. If the TV saved the rematch's id early, its next poll would show that lobby at
  once and cut the winner's 20 s short. Save `pickedId` exactly as given.
- A separate reader, `readCrowdSourcedChannel(venueId, gameId)`, not options on `readCrowdSourcedTv`: Auto's path is
  untouched and its tests still pin it.
- During a picked game's result, a lobby with nobody from that game never takes over (without a pick it does after 20 s).
- `groupGames` is on every answer of a group game's channel, even with nobody playing (`NO_GROUP_GAMES`) or a game night on, so a
  missing `groupGames` means "not that channel" and `pickedId: null` always means "forget the pick".
- The list's players are those still in the game; someone who left is not listed.

### 4. Files

- `supabase/migrations/20261225171208_crowd_sourced_tv_pick.sql`: starts from `crowd_sourced_tv`'s answer, adds `games` and
  `picked`, and swaps in the picked game or its rematch.
- `lib/tvGroupGames.ts` (new): `TV_GROUP_GAME_VIEWS`, `isTvGroupGameView`, `TvGroupGame`, `TvGroupGames`, `NO_GROUP_GAMES`,
  `parseTvGameId`.
- `lib/crowdSourced/server/store.ts` `readTvPick`; `lib/crowdSourced/server/tv.ts` `readCrowdSourcedChannel`, `groupGamesFrom`;
  `lib/crowdSourced/rules.ts` `CROWD_SOURCED_TV.pickedSeenWithinMs` (120 s).
- `lib/venueScreen.ts`: `VenueScreenState.groupGames?`; `getVenueScreenState(…, pickedGameId)`; `selectVenueScreenState` attaches
  the list beside the screen and never uses it to choose one.
- `app/api/venue-screen/state/route.ts`: `&game=<uuid>`. `lib/tvScreenPreload.ts`: `venueScreenStateUrl({ …, game })`; **no caller
  passes `game` yet**, that is Phase 6.
- Fixture `?mode=crowd-sourced-games`: two games with the same team names and a lobby (`lib/venueScreenDebug.ts`).
- Tests: `tests/crowd-sourced-tv-pick.test.ts` (real SQL), `tests/tv-group-games-contract.test.ts`,
  `tests/api.venue-screen-state-pick.test.ts`, additions to
  `lib.venueScreen-view` and `lib.tvScreenPreload`; `scripts/test-crowd-sourced-sql.cjs` counts 40 functions.
- `CLAUDE.md`: a Feature rules row for this plan.

### 5. Facts and traps

- **The Supabase CLI (3.7.0) now targets a local database by default.** Use `--remote`: `supabase migration list --remote`,
  `supabase db push --dry-run --remote`. `supabase migration new` waits on standard input: add `</dev/null` or it hangs.
- The worktree's `supabase/.temp` (the project link, git-ignored) was copied from the main folder.
- The contract test forbids the words "crowd-sourced", "crowdSourced" and "Crowd Sourced" in `useTvMenu.ts` and
  `useTvScreenPreload.ts`. Use `isTvGroupGameView` and `state.groupGames`. Add Phase 6's new list file to that test.
- A finished game is not in `games`, so `shownId` may not be in the list.
- `mergeCrowdSourcedPoll` and the live channel keep `groupGames` from the latest poll, so with the live connection up the list
  can be 10 s old.
- The page's first render is always Auto and has no `groupGames`.
- `tests/fixtures/venue-screen/auto-golden.json` is unedited; keep it so.
- The fixture's ids are not UUIDs, so they can't be sent back as `game=`.

### 6. Verified

- `npm run test` in two shards, `npm run lint`, `npx tsc --noEmit`. Lint and types pass. Four files unrelated to this change
  (`components.question-review-lists`, `crowd-sourced-lobby-flow`, `scripts.speed-trivia-approved-only`,
  `lib.sportsBingo.win-rate-calibration`) failed while everything ran at once, as in Phase 3; all 50 of their tests passed when
  rerun by themselves.
- On the real SQL in PGlite: every case the plan lists (hidden game by list and by id, another bar's game, a night's game,
  rematch with and without a shared player, 46 s and 121 s of silence, a result at 59 s and 61 s).
- On production, read only: the function exists, only `service_role` may run it, and for all 12 venues it answers as `crowd_sourced_tv` does,
  with an unknown pick ignored. No game was on, so the list was empty. Slowest of 12 calls at once: 430 ms, network included.
- The real route handler, engine and SQL together, with a pick (`tests/api.venue-screen-state-pick.test.ts`).
- **Not verified:** a browser or a TV (nothing on screen changed). Production speed with several games on is not
  measured.

### 7. Open questions for Andrew

None that block. The bar's text (C19) is Phase 7's; he can change it any time before then.

### 8. First steps

1. `cd` to the worktree, `git log --oneline -5`, check `git status` is clean.
2. Read "Phase 6" in the plan, then `useTvMenu.ts`, `TvMenu.tsx`, `useTvScreenPreload.ts` and the poll effect in
   `VenueScreenClient.tsx`. Sizes are in the Phase 1 handoff; the mockup source is
   `docs/tv-channels-plan_PHASE_1_MOCKUPS.src.html`.
3. Start with `moveTvMenuFocus` for two rows of four and its tests, then the saved pick, then the list.
