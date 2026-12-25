# TV channels, Phase 7 handoff (Left / Right and the bar), 2026-12-25

## For Andrew

- **On the Crowd Sourced channel, Left and Right now flip between groups' games** when two or more are playing. The middle
  button, Up, Down and ☰ still open the menu.
- **A bar shows whose game it is** ("Game 2 of 3") for 4 seconds. The game shrinks a little to make room, so nothing is
  covered.
- **Nothing is live.** It ships with the rest of the plan in Phase 9. Nothing needs you now.

## For the next agent (Phase 8, Opus 5.6 / high)

### 1. Goal and scope

"Phase 8" in `docs/tv-channels-plan.md`: `/code-review high` over the branch (Phases 3–7). Write findings into the plan as
8.x phases (CLAUDE.md "Code review findings become remedial phases"). Doing them waits for Andrew's OK. Out of scope:
pushing, the PR, the merge (Phase 9).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`,
  from `origin/main` `0af4aa4e`. Commits: `d4a46b64` (1), `86b17752` (3), `e8dc591f` (4), `013da11f` (5), `d2f4ea90` (6),
  then Phase 7's, the commit that adds this file. **Nothing pushed or deployed.** Push only in Phase 9.
- No migration, data change, env var or store release in this phase. Phase 5's migration is on production.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. The one in this worktree is current.

### 3. Decisions made in this phase

- C24: a pick from the list shows the bar too. C25: no bar on app start or reload, nor when a second group starts later.
- Flipping dismisses the "Press any button for the menu" hint. On this channel with 2+ games, that hint is shown for up to
  5 s although Left and Right flip.
- A finished game is not in `groupGames.games`, so its team names come from the screen (`groupGameOnScreen` in
  `VenueScreenClient.tsx`, which a new team game extends). The bar shows no "Game x of y" for it.
- If the server turns a pick down (the game ended between presses), it has left the list, so the bar falls back to the game
  on screen.

### 4. Files

- `components/venue-screen/TvGameBar.tsx` (new): `tvGameBarContent` (what it says), `TvGameBarStage` (wraps the screen
  layers, shrinks them, draws the bar, times the 4 s), `TV_GAME_BAR_MS`.
- `components/venue-screen/useTvMenu.ts`: `stepTvGroupGame` (pure), `flip` in the hook (called from the key handler when
  the menu is closed). `pickCount` now comes from `lastPick`, which also carries `askedGameId`.
- `components/venue-screen/VenueScreenClient.tsx`: `barMoment`, `barContent`; `groupGameOnScreen` now returns the id and team
  names.
- `components/venue-screen/TvMenuParts.tsx`: `TvSideMark`, moved from `TvGameList.tsx`.
- Tests: `tests/tv-which-game.test.ts` ("Left and Right", "the bar"), `tests/tv-group-games-contract.test.ts` (the bar's file
  may not name a game).
- Docs: the plan (C24, C25, Phase 10 checklist), `docs/tv-remote-control-plan.md` D13 and its standing rule.

### 5. Facts and traps

- The bar's moment is `tv-game-bar:<pickCount>`, claimed through `useFxMoment` once the channel's `groupGames` is known. The
  FX gate swallows anything in the first second after load and under the intro stinger.
- Between two flips `useFxMoment` is false for one macrotask while it claims the new key. The bar stays mounted and only
  its style changes, so nothing visibly blinks in Chromium. Worth a look on a real TV.
- Each flip is one request; the poll effect aborts the one it replaces (the server still finishes it). No new timers or
  polling.
- Claude Code's shell may start in the main folder. Run every command from the worktree.
- On a loaded machine (load average in the hundreds) the database-backed and long component tests time out. They pass when it
  is idle.

### 6. Verified

- `npm run test` (753 files passed, 1 skipped), `npm run lint`, `npx tsc --noEmit`.
- In Chromium at 1920×1080, from a scratch copy with no secrets and a stand-in state API, TV user agent: flips with wrap,
  two quick presses, the bar at y 12–108 over a game shrunk to 1707×960, hidden after 4 s, games dropped by the server,
  a pick from the list, a reload, reduced motion. No page errors.
- **Not verified:** a real TV (scaling a layer that holds canvases on a Fire Stick), sounds during quick flips, and the live
  connection moving between two real games.

To repeat the browser check, see Phase 6's handoff §6.

### 7. Open questions for Andrew

None.

### 8. First steps

1. `cd` to the worktree, `git log --oneline -7`, check `git status` is clean.
2. Read "Phase 8" and the Standing rules in the plan.
3. Run `/code-review high` on the branch against `origin/main`.
