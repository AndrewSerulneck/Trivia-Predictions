# TV games: Phase 7 handoff (2027-01-01)

## For Andrew

**What changed:** a TV set to a channel with nothing on now says so and stays there, instead of turning into Auto.

| Channel | What it says |
|---|---|
| Live Trivia | No Live Trivia game scheduled. |
| Pick 'Em | No games to pick right now. |
| Leaderboard | No scores yet. (With one or two players: Not enough players yet.) |
| Prizes | No prizes right now. |
| Crowd Sourced, Category Blitz, Snatchphrase, where switched off | Not available here. |

Each has the channel's name, your bar's name and the "Scan to play" code. When a game is scheduled, the Live Trivia channel
changes to "Next Live Trivia" by itself. Auto is exactly as before and never shows an empty channel.

If the TV can't tell whether there is anything (a failed request), it doesn't claim there is nothing: it shows Auto, as it
does today.

**Is it live?** No. It's committed on this computer only, and ships in Phase 9. **Needs you:** nothing.

![The empty channels](tv-live-game-polish-phase-7-screens.webp)

(The small "DEBUG" label at the bottom left is only on these test pictures.)

## For the next agent

### 1. Next: Phase 8, scheduled games show at once (Opus 5.6 / high)

Follow Phase 8 in `docs/tv-live-game-polish-plan.md` (decisions G10, G11). Out of scope: pushing, and any change under
`native-tv/` or `native-tv-vega/`.

### 2. Starting state

- Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, cut from `origin/main` at `b29468f9`.
  Phases 1–7 are one commit each. Nothing is pushed or deployed.
- No migration, env var, data change or dependency in this phase.
- At the start of this phase the plan file on disk was the original version, apparently saved from an old editor tab, without the
  notes of Phases 1–6. It was compared with the original (only three stray spaces differed) and restored from the last
  commit. Run `git diff docs/tv-live-game-polish-plan.md` before editing: it can happen again while that tab is open.

### 3. Decisions made

- `emptyChannel` is an extra field on the `idle` mode, `{ view, fewPlayers? }`, never a new mode (TVs run old pages for days).
- The reads name the slides they **know** are empty (`nothingFound`). Anything not named is unknown, and its channel is Auto (G8).
- Live Trivia's and Crowd Sourced's failed reads already fail the whole request, so the TV keeps its screen.
- A channel known to be empty before the slide data doesn't read it. A TV still on an older page shows "Get the app" there, not
  the rotation, until it's reloaded.
- "No games to pick right now." needs all of: no game on the board; the bar's settings and the NFL weeks read; no pick window on
  a sport other than the NFL (such a bar may take picks for later days, which the board doesn't show); and every league in
  `tv_sports_refresh` at most 10 minutes overdue (the sports copy is refreshed only while a TV is on, so a TV just
  switched on may find it old and empty).
- "No prizes right now." isn't said when the bar has an open prize the TV leaves out (Squares, Bracket, a prize with no name to
  show) or when the read came back full (12 rows).

### 4. Code

| File | What |
|---|---|
| `lib/tvEmptyChannel.ts` (new) | `TvEmptyChannel`, `TvNothingFound`, `tvEmptyChannelLine`, `tvEmptySlideChannel` |
| `lib/venueScreen.ts` | `selectScreen` returns `emptyScreen(...)`; `getVenueScreenState` takes `nothingFound` off before anything is sent; `venueScreenWillBeIdle` is false for a channel already known to be empty |
| `lib/venueScreenCarousel.ts` | `nothingFound` on its answer; `readPrizes` now returns `{ prizes, none }`; `nothingToPick` |
| `lib/tvSportsSnapshot.ts` | `isTvSportsCopyCurrent` |
| `components/venue-screen/TvEmptyChannelSlide.tsx` (new), `TvCarousel.tsx` | The screen, drawn in the slide's place: it fades to and from slides, and the corner code stays put |
| `components/venue-screen/VenueScreenClient.tsx` | `pickSwapKey` knows an empty channel, so picking one fades like any other pick |
| `lib/venueScreenTiming.ts`, `lib/venueScreenDebug.ts` | `?mode=empty-<channel>` (8 of them); an empty channel never wakes for the pre-game hour |
| `scripts/verify-venue-screen-qr.mjs` | The 8 screens added; runs four screens at a time (about 90 s) |

Docs: D11 and D18 of `docs/tv-remote-control-plan.md` and the standing rules of both TV plans now point here.

### 5. Facts and traps

- **For Phase 8:** an empty Live Trivia channel is the `idle` mode with `emptyChannel` and no `heldSlide`. Its answers are shared
  for 15 s like any idle one, so it needs the `fresh=1` path too. G11's "slide jumps the queue" is for Auto only: the
  channel already swaps by itself when the answer changes.
- Known edge, not fixed: `enumerateScheduleOccurrences` (`lib/liveShowdownEngine.ts`) looks 14 days ahead for daily and weekly
  games. A weekly game whose first night is more than 14 days away counts as not scheduled, so the channel would say so.
  One-time games have no limit. Worth a look in CR1.
- Known edge, not fixed: a league whose feed request failed looks the same in `tv_sports_refresh` as one with no games. Its old
  rows stay, about a day ahead, so it only matters after a long outage.
- `tests/lib.sportsBingo.win-rate-calibration.test.ts` can time out (30 s) when the full suite runs beside other work. It passes alone.

### 6. Run and verify

```bash
npm run test && npm run lint && npx tsc --noEmit
npm run build && node --import tsx scripts/verify-venue-screen-qr.mjs --only "empty|slide"   # [--shots dir]; port 3107
```

Done on 2027-01-01:

- Lint, typecheck and build clean. Full suite in two shards: everything passed but the calibration timeout above, which then passed alone.
- `auto-golden.json` unchanged. Every channel × something, nothing and a failed read is in `tests/lib.venueScreen-view.test.ts`; what
  the reads know is in `tests/lib.tvPickEm-data.test.ts` and `tests/lib.venueScreenPrizes.test.ts`.
- QR check: 48 screens at 1920×1080 and 1280×720, one code each, nothing under it, each code read from its picture.
- In Chromium with a made-up server: empty → "Next Live Trivia" and back, and the Pick 'Em board → empty and back. Never two codes at
  once, and no errors.

- Production, read only: `tv_sports_refresh` has all 17 leagues, and that night they were 21 to 26 hours overdue (no TV on), so a TV
  switched on then would have claimed "no games" without the freshness check.

Not verified: a real TV (Phase 10), the new reads against the production database, and `scripts/verify-venue-screen-overflow.mjs` and the frame rate lab
(`scripts/tv-perf-lab.mjs`), which weren't rerun: the new screen is a still slide on the fixed canvas.

**Cost:** slightly lower. An empty Live Trivia channel no longer reads the slide data, and an empty Pick 'Em, Leaderboard or Prizes
channel no longer polls at Live Trivia's pace during a game. One small read is added, only when there is no game at all to show.

### 7. Waiting on Andrew

Nothing blocks Phase 8. The plan's open questions stand: G4, G11, and whether to redraw about 70 older maps.

### 8. First steps

1. Read Phase 8, then `lib/liveShowdownAdmin.ts` (search `schedule_updated`) and `lib/ownerSchedule.ts` for a path that changes a game
   without sending.
2. Look at how `useSnatchphraseTvChannel` and `useCrowdSourcedTvChannel` connect, and at `pollNow` in `VenueScreenClient.tsx`.
