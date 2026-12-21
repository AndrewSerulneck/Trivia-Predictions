# Snatchphrase — Phase 4.1 handoff (TV mode, precedence, Realtime on the TV)

Written 2026-12-07 by Claude Opus 5.5 (medium), the model the plan names for Phase 4.1.

## Summary for Andrew

Venue TVs can now show Snatchphrase while a match is being played at the bar. Live Trivia still wins: a Live Trivia game
and the last 15 minutes before one always take the screen. The TV follows the puzzle live (it listens for each new
letter instead of asking every second), and it never starts or keeps a game going by itself. The TV screen is a
**plain placeholder board** for now; the real TV look is Phase 4.2. **Nothing is live:** it's behind the Snatchphrase
switch (off), saved on this computer only, and the database changes are still unapplied (Phase 7). Nothing needs you
for this phase.

Not yet checked: whether the Fire TV apps keep the live connection open. If one can't, the TV asks every 2 seconds
instead, automatically. That's checked on a real TV in Phase 7.

---

## For the next agent

### 1. Next phase, scope

**Phase 4.2: TV visuals** (Sonnet 5.5 / medium), `docs/snatchphrase-plan.md` §Phase 4.2. Replace the placeholder
`components/venue-screen/SnatchphraseScreen.tsx` with the real board (`TvSnatchphraseBoard.tsx`), tile flips, next-letter
ring, winner callout, unsolved answer card, standings, join QR. **Out of scope:** precedence, polling, Realtime (done
here); venue tile and Prizes (Phase 5).

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  the original game branch (PR #82), on top of `origin/main` `cf781eea`: Phase 1 `9cee9e56`, Phase 2 `40be7007`, C1 `b05a9c92`,
  Phase 3 `7803188d`, Phase 4.1 (this commit, "Snatchphrase Phase 4.1: …"). **Not pushed**, no PR (push once, in Phase 7).
- Database: nothing applied or written. No env var added.
- The root checkout has other people's uncommitted edits. Don't touch it.

### 3. Decisions made (don't re-ask)

- **D17 (new in the plan):** Snatchphrase sits *after* Category Blitz. Full order: Live Trivia > pre-game's last 15 min >
  Category Blitz (off on every display, D21) > Snatchphrase > pre-game 60→15 min > Squares > Bracket > idle.
- A Snatchphrase room shows on the TV whenever `toPublicState(...).live` is true: an open puzzle, its answer card, and
  the match standings. When nobody drives the room the clock still ends it (`derivePhase`: card + 15 s grace, or idle
  10 minutes after the last drive), so the TV returns to the carousel by itself.
- The peek runs only when the switch is on **and** Snatchphrase could win (`snatchphraseCouldShow`). It's chained after the
  Live Trivia read (parallel with branding and Category Blitz), so 1 s Live Trivia polls never pay for it. A failed peek
  is swallowed (screen falls back to what it would show).
- Poll pace in Snatchphrase mode: `SNATCHPHRASE_TV_POLL_MS` 10 s while the channel is subscribed,
  `SNATCHPHRASE_TV_FALLBACK_POLL_MS` 2 s otherwise (`lib/venueScreenTiming.ts`).
- The TV never listens on a `?mode=` fixture or the Try demo (`poll=false`).
- Go-live takeover fires on idle / pre-game → Snatchphrase (`isGoLiveTransition`), label `SNATCHPHRASE_NAME`, amber/violet.
- Screen theme `snatchphrase` in `lib/venueScreenBrand.ts`: indigo stage, amber accent (matches the phone's colours).
- Transition key: one cross-fade per puzzle id, one into standings (`cp:<puzzleId>`, `cp:standings:<matchId>`).

### 4. Files

| File | What |
|---|---|
| `lib/venueScreen.ts` | New state variant `mode: "snatchphrase"` (`snatchphrase: SnatchphrasePublicState`); selection input `snatchphrase`; `snatchphraseCouldShow`; `getSnatchphraseScreenInput` (peek → `toPublicState`, no viewer); `wouldBeIdle` also needs no live room. |
| `lib/venueScreenTiming.ts` | Poll constants, `getVenueScreenPollIntervalMs(state, { realtimeConnected })`, `isGoLiveTransition`, debug modes `snatchphrase`, `snatchphrase-solved`, `snatchphrase-standings`. |
| `lib/venueScreenDebug.ts` | `debugSnatchphrase`: made-up phrase "Tile Board Check!" (never a real puzzle; public repo). |
| `lib/venueScreenSnatchphrase.ts` | Pure: `mergeVenueScreenPoll`, `applyVenueScreenSnatchphraseEvent`, `venueScreenSnatchphraseChannel`. Reuses the phone's `mergeSnatchphraseState` / `applySnatchphraseEvent`. |
| `lib/snatchphraseTransport.ts` | `subscribeSnatchphraseChannel` extracted (the phone transport's `subscribe` now points at it). |
| `components/venue-screen/useSnatchphraseTvChannel.ts` | Subscribes while a channel name is given; returns a `connected` ref the poll loop reads. |
| `components/venue-screen/VenueScreenClient.tsx` | Renders the mode, header chip, theme, transition key, takeover label; merges polls (`setState(prev => mergeVenueScreenPoll(prev, json))`) and broadcasts. |
| `components/venue-screen/SnatchphraseScreen.tsx` | **Placeholder** board / answer line / standings. 4.2 replaces it. |
| `components/venue-screen/TvGoLiveTakeover.tsx` | `GameLabel` += `SNATCHPHRASE_NAME`; sparks and ramp. |
| `lib/venueScreenBrand.ts` | `VenueScreenMode` += `snatchphrase`; `SNATCHPHRASE_THEME`. |
| `tests/lib.venueScreen-snatchphrase.test.ts` | 30 tests: precedence table, peek gating (switch off, Live Trivia on, failure, stale room), no answer in the payload, pacing, takeover, fixtures, merge rules, and a contract that the TV never drives / loads / kicks / guesses. |
| `tests/venue-screen-reliability.test.ts` | Type-only: its `makeState` excludes the new mode. |

### 5. Facts and traps

- **For 4.2:** the TV's clock: the payload's `serverNowMs` is the database-aligned server clock; for a next-letter ring
  compute an offset as the phone does (`lib/snatchphraseLive.ts secondsUntil`). `phaseEndsAtMs` is the next reveal /
  card end. Tile flips must be `useFx`/`useFxMoment` keyed on `puzzleId:step` (display standing rules), never on a poll.
- **For 4.2:** if you add the join QR (`TvAppCorner`), turn `StageTwinkles` off for this mode in `VenueScreenClient`
  (twinkles must stay off any screen with the QR) and update the D16 QR rule list in
  `docs/live-trivia-pregame-and-display-cleanup-plan.md` §7. No burn-in transform on this mode (it's a live game).
- An idle response is CDN-cached (`s-maxage=15, stale-while-revalidate=15`, `app/api/venue-screen/state/route.ts`), so
  a TV in idle can take up to ~50 s (cache + 20 s idle poll) to notice a new match. Snatchphrase-mode responses are
  `no-store`. Left as is: cheap, and the first letter only lands 10 s in anyway.
- `tests/snatchphrase-phone-server.test.ts` is **timing-flaky under a parallel run** (failed once in a 49-file run,
  passed 3/3 alone; untouched by this phase). Phase 6 should harden it.
- `vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", …)` works in tests because `isSnatchphraseEnabled()` reads the env at
  call time.

### 6. Verification (2026-12-07, in the worktree)

- `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0, no warnings. `npm run test`: 676 files passed, 1 skipped;
  9,560 tests passed, 13 skipped (the flaky phone-server test passed in this run).
- New tests mutation-checked: dropping `!snatchphrase` from the 60→15 pre-game rule, and peeking during a Live Trivia
  game, each fail a test.
- **Not verified:** the placeholder in a browser (the screen page needs a venue from the database; the worktree has no
  `.env.local`); real Realtime delivery to a TV; Fire OS WebView and Vega websockets. All belong to 4.2 (visuals, with
  mocked routes) and Phase 7 (device).

### 7. Open questions for Andrew

Unchanged: O1 (name trademark check), C1's puzzle review, and for Phase 5 whether "every game" Prizes count Snatchphrase.

### 8. Recommended first steps for Phase 4.2

1. `git log --oneline -6` in the worktree.
2. Read `docs/snatchphrase-plan.md` §Phase 4.2, `docs/venue-display-hype-and-intro-stinger-plan.md` §8, and §5 above.
3. Use `?mode=snatchphrase`, `snatchphrase-solved`, `snatchphrase-standings` for screenshots.
4. Model / effort: **Sonnet 5.5 / medium**.
