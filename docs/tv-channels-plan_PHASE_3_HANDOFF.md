# TV channels, Phase 3 handoff (a set channel stays put; the Crowd Sourced channel), 2026-12-25

## For Andrew

- **A TV now stays on the channel you set.** Live Trivia no longer takes it over. Auto works exactly as before.
- **Crowd Sourced is a channel.** It shows the game being played, or "Play Crowd Sourced" with the QR when nobody is playing.
- **Nothing is live.** It ships with the rest of the plan in Phase 9.
- **A channel with nothing to show still falls back to Auto** (for example Pick 'Em on a day with no games). During Live
  Trivia, that TV shows Live Trivia.
- **Needs you:** only the Phase 2 mockup review: https://claude.ai/artifact/6eKoLLNWZn81edZf84oDN9

## For the next agent (Phase 4, Sonnet 5.6 / medium)

### 1. Goal and scope

Remove the pop-ups, the corner countdown and the title card, as "Phase 4" in `docs/tv-channels-plan.md` lists. Out of scope:
the menu's final layout, the "Which game?" list and the pick (Phase 6), the server list (Phase 5), the arrows (Phase 7).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`,
  from `origin/main` `0af4aa4e`. Commits: `d4a46b64` (Phase 1), then Phase 3's, the commit that adds this file. **Nothing
  pushed or deployed.** Push only in Phase 9.
- `node_modules` in the worktree is a symlink to the main folder's. Run `npx next typegen` before `tsc` in a fresh copy.
- No migration, data change, env var or paid call.

### 3. Decisions made in this phase

- **Slide data under Live Trivia is shared for 15 s per bar** (`carouselDuringLiveTrivia`, `lib/venueScreen.ts`). Not in the
  plan. A channel with nothing to show falls back to Auto, so during Live Trivia it polls every second, uncached; each poll
  would have repeated four database reads. Per server instance, not global.
- **A failed Crowd Sourced read on the Crowd Sourced channel fails the request** (HTTP 500) instead of reading as "not open
  here". Otherwise one database blip would flash Live Trivia over a game in play. The TV keeps its screen and retries after
  1 s; while it fails it shows the existing error box. Other channels still ignore that failure.
- **No early wake-up for the pre-game on a set channel** (`getVenueScreenPollIntervalMs`, `lib/venueScreenTiming.ts`): only
  Auto and the Live Trivia channel's "next" slide wake at 60 minutes. The 15-minute wake-up is gone: from idle, Auto never
  reaches that edge. This function no longer reads `upcoming`, so Phase 4 has nothing to remove there.
- `keep=night` counts on Auto only, both in the client (`onAuto` in the poll effect) and on the server.

### 4. Files changed

- `lib/tvView.ts`: `"crowd-sourced"` after `"live-trivia"` in `TV_VIEWS`.
- `lib/venueScreen.ts`: `selectScreen` (the D4 block is gone; the Live Trivia and Crowd Sourced channels), `HELD_SLIDE`, new
  `liveTriviaScreen` and `crowdSourcedScreen` (moved out of `selectAutoScreen`, same output), the Snatchphrase and Crowd
  Sourced read gates, `carouselDuringLiveTrivia`.
- `lib/venueScreenTiming.ts`: above. `lib/tvScreenPreload.ts`: a comment.
- `components/venue-screen/VenueScreenClient.tsx`: `onAuto` in `keepingNight`.
- `components/venue-screen/TvMenu.tsx`: a plain Crowd Sourced tile; the row's column count follows `TV_VIEWS.length`.
- Tests: `tests/lib.venueScreen-view.test.ts` (channel table, reads, night, 15 s share), `lib.venueScreen-crowd-sourced`,
  `venue-screen-tv-night-keep` (Auto → Pick 'Em → Auto), `venue-screen-carousel`, and tile positions in
  `tv-menu-smoothness`, `tv-screen-switching`, `venue-screen-tv-menu`.
- Docs: D4 in `docs/tv-remote-control-plan.md`, D140 in `docs/crowd-sourced-plan.md`, a standing rule in
  `docs/crowd-sourced-tv-display-plan.md`.

### 5. Facts and traps

- **`tests/fixtures/venue-screen/auto-golden.json` must not be edited.** Its test compares its keys with
  `venueScreenCases()`, so a new case can't go in that helper; put new cases in the test file.
- `tests/lib.venueScreen-crowd-sourced.test.ts` pins exact lines of `selectAutoScreen` in order; keep them if you refactor.
- The pop-ups still work on this branch, and "Show now" still changes the requested channel. Phase 4 removes both.
- **The ticker** at the bottom of a held slide can say when the next Live Trivia game is (`TvTicker`,
  `nextLiveTriviaStartsAt`). It was there before and C4 doesn't name it. Leave it, but word Phase 4's contract test ("no
  element that announces another channel's game") so it doesn't trip on it.
- A failed Pick 'Em, Leaderboard or Prizes read looks the same as "nothing to show" (`getVenueScreenCarousel` returns null
  for both). During Live Trivia, such a blip can show Live Trivia for up to about 15 s, or longer if it repeats. Not fixed;
  Phase 8 should judge it.
- **The eight-tile row is not final:** "Snatchphrase" is wider than its tile at 32 px. Phase 6 fixes the layout.
- After a reload the page opens on the server's Auto screen until the TV's own channel answers. That was so before.

### 6. Verified

- `npm run test` in two parallel shards, `npm run lint`, `npx tsc --noEmit`. Lint and types pass. Four files unrelated to the
  TV failed while everything ran at once (`components.question-review-lists`, `crowd-sourced-lobby-flow`,
  `scripts.speed-trivia-approved-only`, `lib.sportsBingo.win-rate-calibration`) and all passed when rerun by themselves.
- In Chromium at 1920×1080, from a scratch copy with no secrets and stubbed reads (real engine, API route and page,
  `?tvtest=1&intro=0`): the menu, the Crowd Sourced channel empty, then a game on it while Live Trivia was live, Leaderboard
  staying put through Live Trivia, Auto showing Live Trivia. No page errors.
- **Not verified:** a real TV (Phase 10), real database reads, a real game night (off in production).

### 7. Open questions for Andrew

None from this phase. Phase 2's mockup choices are waiting on Andrew.

### 8. First steps

1. `cd` to the worktree; `git log --oneline -3`; check that `git status` is clean.
2. `grep -rnE "TvPopup|tvReminder|TvSwitchCard|tv-popup|upcoming" lib components app tests` for the full list to remove.
3. Delete, fix the types, rewrite the tests that read `upcoming`, then run the checks in section 6.

After Phase 4, Phase 5 (Opus 5.6 / high) can start without Phase 2's answers. Don't run them at the same time in one
worktree: both change `lib/venueScreen.ts`.
