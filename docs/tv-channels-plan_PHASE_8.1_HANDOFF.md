# TV channels, Phase 8.1 handoff (poll pace, error text, stale rule), 2026-12-25

## For Andrew

- **Fixed:** after switching to another group's game, the TV now checks for news every 2 seconds, not 10, until its live
  connection to that game is up. Old turns and clocks no longer sit on screen.
- **Fixed:** when a request fails, the TV shows a plain sentence instead of a code word.
- **Found while checking in a browser:** after a switch, the TV can fail to open that live connection at all. The screen stays
  right within about 2 seconds, but the TV asks the server five times as often as it should (about 1,800 requests an hour instead
  of 360) until another switch or a reload. The bug is older than this work, but switching games makes it common.
- **Nothing is live.**
- **Needs you:** say go for 8.1.1 (that connection fix; best done before shipping, and it lowers cost) and 8.2 (the remote fixes).

## For the next agent (Phase 8.1.1, Opus 5.6 / high; then 8.2, Sonnet 5.6 / medium)

### 1. Goal and scope

"Phase 8.1.1" in `docs/tv-channels-plan.md`: finding F9, in `components/crowd-sourced/usePrivateChannel.ts`. **Don't start it or
8.2 until Andrew has said go.** Out of scope: F2, F3, F4, F8, F10 (Phase 8.2), F5 (not built), pushing (Phase 9).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`. The last
  commit is this phase's, on top of `7a3d174a` (Phase 8). Eight commits ahead of `origin/main`, **nothing pushed or deployed**.
- No migration, data change, env var or store release in this phase. Phase 5's migration is on production, as its handoff records.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. The one in this worktree is current.

### 3. Decisions

- Andrew OK'd 8.1 on 2026-12-25. He hasn't been asked about 8.1.1 before this note, and hasn't answered on 8.2.
- F9 was not fixed here: the hook also runs on players' phones, outside what he OK'd. Its phase is in this plan, not Crowd
  Sourced's, because it should ship with the switching that makes it common.

### 4. Files changed

- `components/venue-screen/useCrowdSourcedTvChannel.ts`, `useSnatchphraseTvChannel.ts`: the ref holds the **name** of the channel
  that is up, or null.
- `components/venue-screen/VenueScreenClient.tsx`: `realtimeConnected()` in the poll effect compares that name with the channel
  of the last answer (`memory.state`).
- `app/api/venue-screen/state/route.ts`: the `catch` logs the error and answers with the display's plain sentence.
- `docs/live-trivia-pregame-and-display-cleanup-plan.md` §7: the order is Auto's only; nights on Auto and the Crowd Sourced channel.
- Tests: `tests/tv-which-game.test.ts` ("how often the TV asks, after a switch"), `tests/api.venue-screen-state-pick.test.ts`.

### 5. Facts and traps

- `tv-which-game.test.ts` mocks `usePrivateChannel`; `live.connectAfterMs` sets how long a channel takes (null: never). So it can't
  see F9. Only the real library can.
- `tests/snatchphrase-simulation.test.ts` crashed once in a full run (its child process) with the machine at load 31 on 12 cores.
  It passed alone and in the full rerun. To run the suite without overloading: three `npx vitest run --shard=N/3 --maxWorkers=3`
  side by side, about 2.5 minutes.

### 6. Verified

- The three pace tests and the route test failed before their fixes and pass now. Full suite 10,800 passed, 13 skipped; `npm run lint`
  and `npx tsc --noEmit` clean.
- In Chromium at 1920×1080 with a TV user agent, from a scratch copy with no secrets, the real state route over a stand-in engine,
  and a stand-in Realtime server: polls at 0, 2, 4 s… after Right when the new channel never connects; the plain sentence on a
  failed read; no page errors. With F9's fix added to the copy only: 0, 2, 12 s.
- **Not verified:** a real TV; F9 against the real Realtime server (the cause is in the client library, so expect the same).

To repeat the browser check: Phase 6's handoff §6, plus `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3188` pointing at a small `ws`
server that answers each `phx_join` with a `phx_reply` of status `ok`. Watch for a `phx_join` naming the second game.

### 7. Open questions for Andrew

- Go for 8.1.1 and 8.2?

### 8. First steps

1. Confirm Andrew's OK, `cd` to the worktree, check `git status` is clean.
2. Read "Phase 8.1.1" in the plan and `usePrivateChannel.ts`.
3. Write the failing test with the real client and a fake transport, then the fix.
