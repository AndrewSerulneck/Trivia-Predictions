# TV channels, Phase 8.1.1 handoff (the live connection survives a switch), 2026-12-25

## For Andrew

- **Fixed:** after switching to another group's game, the TV now gets its live connection to that game. Before, it could fail to,
  and then asked the server every 2 seconds (about 1,800 requests an hour) instead of every 10 (about 360).
- **Players' phones use the same code.** Every Crowd Sourced test passes.
- **Nothing is live.**
- **Needs you:** say go for 8.2 (the remote fixes). After that, Phase 9 ships everything.

## For the next agent (Phase 8.2, Sonnet 5.6 / medium; then 9, Sonnet 5.6 / medium)

### 1. Goal and scope

"Phase 8.2" in `docs/tv-channels-plan.md`: findings F2, F3, F4, F8 and F10. **Don't start until Andrew has said go for 8.2**; his OK
on 2026-12-25 was for 8.1.1 only. Out of scope: F5 (not built), pushing (Phase 9).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`. The last
  commit is this phase's, on top of `d18e095d` (Phase 8.1). Nine commits ahead of `origin/main` (`0af4aa4e`), **nothing pushed or
  deployed**.
- No migration, data change, env var or store release in this phase. Phase 5's migration is on production.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. The one in this worktree is current.

### 3. Decisions

- The fix is the plan's: wait for the closing socket, then open. It is in the hook, not in `lib/supabase.ts`, because only this hook
  waits (`setAuth()`) between leaving one channel and making the next.

### 4. Files changed

- `components/crowd-sourced/usePrivateChannel.ts` (`open`): after `setAuth()`, waits in 50 ms steps while
  `client.realtime.isDisconnecting()`. The library ends that state within 100 ms.
- `tests/crowd-sourced-private-channel.test.ts` (new): the real hook on the real client library over a stand-in socket. A switch opens
  the next channel and its messages arrive; quick switches open only the last; closing the screen mid-switch opens nothing.
- `tests/helpers/crowdSourcedPhones.ts`, `tests/components.crowd-sourced-lobby.test.ts`: their stand-in clients gained
  `isDisconnecting`.

### 5. Facts and traps

- **A stand-in Supabase client for this hook needs `realtime.isDisconnecting`.** Without it the hook's own retry swallows the error, and
  the only sign is that the channel never opens. `feat/crowd-sourced-phone-clarity` hadn't changed the hook or those two test files on
  2026-12-25, but a new stand-in there would need it too.
- Nothing may be awaited between the check and `subscribe` in `open`, or a close can start in the gap.
- To run the suite without overloading the machine: three `npx vitest run --shard=N/3 --maxWorkers=3` side by side.

### 6. Verified

- The switch test failed before the fix (B never came up) and passes now. Full suite 10,803 passed, 13 skipped; `npm run lint` and
  `npx tsc --noEmit` clean.
- In Chromium at 1920×1080 with a TV user agent, from a scratch copy with no secrets, a stand-in engine and a stand-in Realtime server.
  Requests after pressing Right: old hook 0, 2, 4 … 16 s and no join for game B; new hook 0, 2, 12 s and one join for B. If B's channel
  never answers, the TV still checks every 2 s. No page errors.
- **Not verified:** the real Realtime server, and a real TV (Phase 10).

To repeat the browser check, see Phase 8.1's handoff §6.

### 7. Open questions for Andrew

- Go for 8.2?

### 8. First steps

1. Confirm Andrew's OK, `cd` to the worktree, check `git status` is clean.
2. Read "Phase 8.2" in the plan, `components/venue-screen/useTvMenu.ts` and `tests/tv-which-game.test.ts`.
3. Write each failing test, then its fix.
