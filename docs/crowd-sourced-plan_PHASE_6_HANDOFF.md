# Crowd Sourced: Phase 6 handoff (lobby and teams, done 2026-11-30)

## For Andrew

The lobby is built: see the open games at your bar, start one, join by tapping it, typing a 4-letter code or scanning
its QR, pick or switch sides, and (as host) press Start. It matches your approved mockups, checked in Chrome and
Safari's engine at 289, 350 and 390 px wide.

- **Not live.** It's switched off, nothing links to it, and nothing is pushed.
- **After Start there is only a "Game on" screen.** The game screens are Phase 7.
- **"How to play" isn't there yet**; it arrives with the tutorial (Phase 9).
- Two small choices to change if you like: before you pick a side you see how many people are on it, not their names;
  and a signed-out friend who scans a lobby's QR reaches sign-in and then has to enter the code.
- Nothing needs you for this phase.

## For the next agent

### 1. Next: Phase 7, game screens (Opus 5.5 / high). Needs Phase 5 merged here first
Goal and tests: plan §11 Phase 7. Out of scope: animation and sound (8), tutorial and rules (9), points (10), Venue Home
wiring (11), survey answers (never, D9), questions and scoring (D26, D27).

### 2. Starting state
Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Local commits, oldest first: `3b4be6e6` (0),
`8146107a` (3), `6d1a811a` (2), `faa24662` (4), then this phase's. Not pushed; no PR (Batch A pushes once, after CR1).
Phase 5 runs in `.claude/worktrees/crowd-sourced-judge` on `feat/crowd-sourced-judge`, cut from `faa24662`. Merge it
into this branch; expect conflicts in the plan, maybe `package.json` and the originality contract. Plan decisions D31
and D32 are this phase's. Phase 5's session said on 2026-11-30 that you approved the two Phase 4 migrations and that it
is applying them and running the channel test: read its handoff for the result. This phase wrote no data, ran no
migration and changed no env var.

### 3. Decisions
Plan §2: D31 (own shell instead of `GameLandingExperience`, a departure from the plan's Phase 6 step 1) and D32.

### 4. Files
- `app/crowd-sourced/page.tsx`: 404 unless a switch is on; passes `?code=` on.
- `components/crowd-sourced/`: `CrowdSourced.tsx` (identity, presence gate), `CrowdSourcedScreens.tsx` (which screen:
  start, code, pick, game; arrival and resume), `GameRoom.tsx` (lobby, and the `Game on` placeholder Phase 7 replaces),
  `Lobby.tsx`, `TeamColumn.tsx` (card flight, one pulse when a side fills), `LobbyCode.tsx` (code and QR),
  `LeaveSheet.tsx`, `StartScreen.tsx`, `CodeScreen.tsx`, `Screen.tsx` (frame, notice, main button), `CrowdStage.tsx`
  (still picture; Phase 8's engine replaces it), `useOpenGames.ts`, `useCrowdSourcedGame.ts`.
- `lib/crowdSourced/client.ts` (the only calls to the routes; never throws) and `lobby.ts` (words and states, QR link).
- Changed: `lib/crowdSourced/live.ts` (`CODE_LETTERS`, `CODE_LENGTH`, `cleanCode` moved here from `service.ts`),
  `lib/nativeQrScan.ts` (`parseLobbyQr`, `scanLobbyQr`; the join scanner behaves as before), `lib/themeTokens.ts`
  (`GAME_THEME.crowdSourced`), `AuthNavigationGuard.tsx` and `AppShell.tsx` (the route),
  `tests/crowd-sourced-server-contract.test.ts` (one hook may listen on a channel; phones never send).
- Tests: `tests/components.crowd-sourced-lobby.test.ts` (screens, jsdom, real engine),
  `tests/crowd-sourced-lobby-flow.test.ts` (two phones on the real routes and SQL, and the page's switch),
  additions to `tests/native-qr-scan.test.ts`.

### 5. Facts and traps
**`useCrowdSourcedGame` is the base of Phase 7's hook.** It does the private channel, version checks, a heartbeat after
20 s without a move or heartbeat, resync on return, and a 10 s poll only while the channel is down. Add to it:
- the deadline `advance` with `phaseKey`, staggered by seat, and the server clock offset;
- the **team channel**: a message carries no channels, so the hook reads the game once when the lobby ends;
- `me` after a message keeps the old `canSubmit`, `suggestions`, `suggestionsLeft` and `myAnswer`: only `team` and
  `isHost` are recomputed (`seatFrom`). Work the rest out or reread;
- `take` accepts a read at the same version, so a read replaces `me`.
- Reads deliberately don't put the heartbeat off. A read marks a player present but saves nothing about who is.

**Found in Phase 4 code, from reading it, not tested:** `action: return` from a player who is away but never left is
refused as `no_change` (the engine clears `away` before judging the join), so nothing is saved until another event. The
lobby sends a heartbeat instead, which works there. In a running game a heartbeat that isn't due saves nothing either,
so a returning player may show as away until the next commit. Check this early in Phase 7.

**Ads:** `MobileAdhesionAd` treats an unknown route as `global`, so a global banner could cover the lobby's Start
button. Phase 7 step 6 must exclude `/crowd-sourced`, lobby included. Not seen in a browser (no ads there).

**Not wired yet (Phase 11):** no `VenueGameKey`, Venue Home tile, analytics session or app-bar entry. Back on the first
screen goes to the venue home without the game transition.

**Styling traps:** global button rules set a 600 weight and a border, so game buttons need `!font-black`, `!border-…`,
`!rounded-…`; on touch screens inputs are forced to 16 px unless the size is `!text-[…]`. The screens avoid rem text
sizes because phones ≤380 px have a 13 px root.

**Tooling:** the shell jumps back to the main checkout; use `cd <worktree> &&`. For a browser copy, `rsync` with
anchored excludes (`--exclude '/native'`; a bare `native` also drops `components/native`) and `cp -cR` the main
`node_modules`. In `page.evaluate` under `tsx`, add `window.__name = (f) => f` as an init script.

### 6. Verified / not verified
- Commands: `npm run test`, `npm run lint`, `npx tsc --noEmit`. On 2026-11-30: 630 files and 8,350 tests passed, 13
  skipped; lint and tsc clean.
- Browser: `next dev` on :3417 in a scratch copy with no env file, every API mocked, Chromium and WebKit at 289×568,
  350×667 and 390×844: start, pick, new lobby, uneven and armed start, full sides with long names, leave, bad code,
  typed code, started. No text under 12 px, nothing off screen, tap targets 44 px or more. The one scroll: asking for
  the QR on a phone 667 px tall or shorter pushes Start below the fold. The pulse ran once, and not with Reduce Motion.
- **Not verified:** the live channel with real Supabase (jsdom stands in for it), real phones, the app's camera scan, a
  lobby QR opening the installed app, the venue presence overlay on this page in a browser, a production build.
- **Cost:** a channel-connected phone sends 3 requests a minute (heartbeats), as Phase 4 estimated. New: the open-games
  list, 4 reads a minute while that screen is looked at, at most 20 per untouched visit (about 3,000 a day at 100
  ten-player games, if each player spends 30 s there). With the channel down, 9 requests a minute per phone.

### 7. Open questions
None. D32's two player-facing choices are Andrew's to change.

### 8. First steps
Merge `feat/crowd-sourced-judge`; run the three commands; read plan §11 Phase 7, §5 above, `lib/crowdSourced/view.ts`
and the game mockups (`Game`, `MyTurn*`, `TipOff*`, `Swing*`, `Closing*`, `Reconnecting`).
