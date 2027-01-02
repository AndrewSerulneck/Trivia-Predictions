# TV games: Phase 8 handoff (2027-01-02)

## For Andrew

**What changed:** when a Live Trivia game is scheduled, changed or deleted, every TV at that bar shows it right away. In a
test with two TVs it took about 0.2 seconds; before, it could take 40 seconds, and up to 75 more on Auto.

- **On Auto**, the "Next Live Trivia" slide comes up at once, stays its 15 seconds, and the rotation carries on. It never
  interrupts a game.
- **On the Live Trivia channel**, "No Live Trivia game scheduled." changes to the game, and back if it's deleted.
- If the TV's connection drops, it works as it does today (within about 40 seconds) and catches up when it's back.

Also fixed: moving a game to another bar now updates the bar it left, and Admin's "force advance" now moves the TV at once.

**Is it live?** No. It's committed on this computer only, and ships in Phase 9.

**Needs you (before Phase 9, not now):** the highest number of connections in Supabase (Reports → Realtime). I couldn't look: the
dashboard was signed out. Each TV that is on now keeps one connection open. Your plan (Pro, per the June 2026 cost notes) includes 500 at
once, then costs $10 a month per extra 1,000.

## For the next agent

### 1. Next: Phase CR1, the code review (Opus 5.6 / high)

Review the whole branch against `origin/main` and the plan's standing rules (Phase CR1 in `docs/tv-live-game-polish-plan.md`).
Write each verified finding as a row and a remedial phase (`CR1.1`, …). Out of scope: pushing, and doing the remedial phases before Andrew's OK.

### 2. Starting state

- Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, cut from `origin/main` at `b29468f9`.
  Phases 1–8 are one commit each. Nothing is pushed or deployed.
- No migration, env var, data change or dependency in this phase.
- `feat/game-timing-and-graders` rewrites `app/trivia/live/page.tsx` and edits `lib/liveTriviaShared.ts`. This phase changed
  two lines of the first (the channel's name now comes from `liveTriviaChannelName`) and added that function to the second. Expect a small
  conflict in Phase 9.

### 3. Decisions made

- **A burst** leads to one request at once and one more when the 5 s are up. The plan said one, but then the last of several quick
  changes would wait for the next poll.
- **A reconnection counts as a message**, including the 45 s of `fresh=1`: something may have been missed. The first connection doesn't.
- **A message that lands while a request is on its way** makes the TV ask again when that one is back. It used to be dropped. This also
  applies to Crowd Sourced's "ask again" messages, which use the same `pollNow`.
- **The "older answer" guard** covers every shared screen (idle, waiting, Squares, Bracket), and skips two cases: the first answer after a
  pick (another screen's), and an answer to a `fresh=1` request (made for this TV; two servers' clocks can differ slightly).
- **Auto's slide jumps when the next game's start time changes.** So deleting tonight's game while Thursday's stands shows
  Thursday's. The answer has no game id to tell that from a reschedule, and `auto-golden.json` pins the answer's shape. A game
  scheduled after the next one doesn't show: the slide only has the next.
- A preload made without `fresh=1` isn't used for a pick in those 45 s; the pick asks for itself.

### 4. Code

| File | What |
|---|---|
| `components/venue-screen/useLiveTriviaTvChannel.ts` (new) | Listens, limits to one request per 5 s, and says whether to skip the shared answer |
| `components/venue-screen/VenueScreenClient.tsx` | Uses it (not for the thumbnail, debug modes or Try demo); `askAgain`; the older-answer guard |
| `components/venue-screen/TvCarousel.tsx` | `newlyScheduled`: the slide jumps on Auto |
| `lib/hooks/useScheduleUpdatedBroadcast.ts` | Optional `onStatus`; no longer throws where there is no websocket. Phones use it too |
| `lib/liveTriviaShared.ts` | `liveTriviaChannelName`, the one source of the name |
| `lib/tvScreenPreload.ts`, `app/api/venue-screen/state/route.ts` | `fresh=1`, answered with `no-store` |
| `lib/liveShowdownAdmin.ts` | The two missing sends: the venue a moved game left, and force-advance |

**Ways a game changes (step 6):** the Partner Dashboard (`lib/ownerSchedule.ts`) and Admin both go through the four functions in
`lib/liveShowdownAdmin.ts`, repeats included. Nothing else writes `trivia_schedules`; a test fails if a function there stops sending.

### 5. Facts and traps, for CR1

- **Two codes for about 0.3 s, older than this phase:** a TV set to another channel opens on Auto's screen and fades to its own. From "Get
  the app" to a screen with the corner code, both are visible during the fade. Any pick away from "Get the app" should do the same.
- The last "A" of the "LIVE TRIVIA" wordmark on the "Next Live Trivia" slide looks cut off at its right edge at 1920×1080. Not
  touched by this phase.
- The channel is public. A flood can make a TV ask 12 times a minute, uncached, for as long as it lasts, and no more.
- The TV's always-open channel means the socket no longer closes when a Crowd Sourced game leaves the screen.

### 6. Run and verify

```bash
npx vitest run --shard=1/2   # and 2/2, side by side
npm run lint && npx tsc --noEmit && npm run build
npx vitest run tests/venue-screen-schedule-messages.test.ts   # this phase, 18 tests
```

Done on 2027-01-02:

- Full suite, lint, typecheck and build pass. `auto-golden.json` is unchanged.
- The older-answer test fails with the guard removed.
- In Chromium, two TVs (Auto, and the Live Trivia channel) with the real Supabase client and a made-up Realtime server: scheduled and
  deleted each showed on both in under 0.2 s; a dropped connection came back in about 3 s and asked once; a Category Blitz round wasn't
  interrupted; one connection per TV; no page errors. It needs a build with `NEXT_PUBLIC_SUPABASE_URL` set to a made-up address, and
  Playwright's `routeWebSocket` to answer `phx_join`.
- The phone's Live Trivia lobby, same way: a message refreshed it once and showed "Schedule updated".
- QR check: 14 idle and empty screens at two sizes, one code each, nothing under it.

Not verified: a message from the real server to a real TV (Phase 10 step 2), `scripts/verify-venue-screen-overflow.mjs` and the frame rate
lab (`scripts/tv-perf-lab.mjs`): no screen's layout or effects changed.

**Cost:** one open connection per TV that is on, and about three uncached requests per schedule change instead of shared ones. No extra polling.
Supabase Pro: 500 peak connections included, then $10 a month per 1,000
([pricing](https://supabase.com/docs/guides/realtime/pricing), [limits](https://supabase.com/docs/guides/realtime/limits)). The current peak is unknown.

### 7. Waiting on Andrew

Nothing blocks CR1. Before Phase 9: the Supabase peak above. The plan's open questions stand: G4, G11, and whether to redraw about 70 older maps.

### 8. First steps

1. Read the plan's "Standing rules (from this plan)", then `git diff origin/main...HEAD --stat`.
2. Start with the poll loop in `VenueScreenClient.tsx`: Phases 4, 7 and 8 all changed it.
