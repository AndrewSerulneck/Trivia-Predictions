# Crowd Sourced: CR1.4 handoff (leaving and reconnecting; done 2026-12-01)

## For Andrew

Fixed. The game is still off, and nothing is pushed or live.

1. **Leave always works**, even for a phone that has sent too many requests.
2. **"Reconnecting"** now goes away as soon as news of the game arrives.
3. A phone whose live connection failed to open keeps trying (after 1, 2, 4, 8, then every 15 seconds, only while the page
   is on screen). Once connected it stops checking in every 10 seconds.

Cost: nothing added for a connected phone; a stuck one now reaches its normal, cheaper state.

It sits on top of CR1.1 on its own branch; it has to join the main Crowd Sourced branch before the next fix. Nothing else
needs you for this phase.

## For the next agent

### Next: CR1.2, points (Opus 5.5 / high). Needs Andrew's OK
Plan §11 "CR1.2". Also awaiting his OK: CR1.3 (Sonnet 5.5 / high) and CR1.5 (Opus 5.5 / high). Not waiting: Phase 13.

**First:** in `.claude/worktrees/crowd-sourced`, if `git status` is clean, run
`git merge --ff-only feat/crowd-sourced-cr14`.

### Starting state
Worktree `.claude/worktrees/crowd-sourced-cr14`, branch `feat/crowd-sourced-cr14`: one commit on top of `0dbe9f3a` (CR1.1).
Not pushed. No migration, data, env var, flag, deploy or paid call.

Built beside CR1.1, then rebased onto it. The only conflicts were three in `server/service.ts`; both sides are kept
(`enforceLimit` here, `firstMs` and the timed retry loop from CR1.1, `useFirstClock` gone).

Phase 13 is being built in another worktree. Its uncommitted `service.ts` on 2026-12-01 merged without conflicts with this
branch's change made on `6b9f2bc1`; not rechecked against CR1.1.

### Files
- `lib/crowdSourced/server/service.ts`: `opened(load, enforceLimit)`; `act` passes false for `leave` only.
- `components/crowd-sourced/useCrowdSourcedGame.ts`: a game message with a numeric version clears `offline`, newer or not.
- `components/crowd-sourced/usePrivateChannel.ts`: `REOPEN_AFTER_MS`, retry of a failed open, half-made channel removed.
- Tests: `tests/api.crowd-sourced.test.ts` (F9; the older limit test no longer expects `leave` to be refused),
  `tests/components.crowd-sourced-game.test.ts` ("a bad connection", five new).

### Facts and traps
- `@supabase/realtime-js` 2.95.3 rejoins a channel by itself after a refused or timed-out join and after a socket drop.
  Adding a retry there would join twice. Recheck on a library upgrade.
- Not handled, and not part of F10: a channel the **server closes** (`CLOSED`) is dropped by the library and not rejoined;
  that phone polls every 10 s until the channel's name changes or the page reloads. By reading; never seen.
- `subscribe()` can throw (the browser refusing a socket), so the channel is stored before it is subscribed.
- The CR1 probes file stays until CR1.2 and CR1.3 are done.
- A new worktree needs `node_modules/server-only` linked to the main checkout's, and `npx next typegen`.

### Verified
- Written first and seen failing: F9, "a failed request, then a message", both retry tests, the throwing `subscribe`.
- On top of CR1.1: `npm run test` 640 files, 8,733 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` clean; the browser
  check below passed again, 26 of 26.
- Browser, scratch copy with no `.env.local`, real hooks and realtime library, fake API and socket, Chromium and WebKit:
  a socket that throws once connects 1 s later and polling stops; a refused join is rejoined once by the library; a failed
  request then a message clears "Reconnecting" with no new request (390 px; WebKit also 289 px). No page errors.
- F9 was checked against the real SQL in PGlite only, not in a browser.
- **Not verified:** real phones, real Supabase channels.
