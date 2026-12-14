# Crowd Sourced TV display — CR1.1 handoff (the TV's QRs name the bar, done 2026-12-14)

## For Andrew

**Fixed: a regular from another bar can now join from this bar's TV.** Before, someone still signed in at the bar they
last played at got "No game with that code" when they scanned this bar's TV. The "Play" QR was worse: it opened a game at
their old bar. Now every QR on the TV (the lobby, the idle "Play Crowd Sourced" slide and "Run it back?") says which bar
it's at. A phone saved at another bar goes through the usual bar switch first, with the usual location check, and then
lands in the game here. The lobby QR on players' phones names the bar too, and so does the app's own "scan" button on the
code screen.

Checked in a browser and by tests. **Not live:** committed on the local branch only. No database change, no deploy, no cost
change (one more short hop for a player at the wrong bar, nothing else).

**Needs you:** nothing for this phase. At the real-TV rehearsal (Phase 8), scan from a phone signed in at another bar.

## For the next agent

### 1. Next phase
**CR1.2** (Sonnet 5.5 / medium): "Game sounds" card only where Crowd Sourced is on, and real route tests for its save. Spec
in the plan §9 "CR1.2". Then **Ship** (Sonnet 5.5 / low): one PR for Phases 0–7 and CR1.1–CR1.2, CI once, merge. No
migration left to apply. Out of scope: screen design, game nights' TV (D12), the TV clock (F5, Phase 8 checklist).

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. CR1.1 is one local commit on top
  of `816c4895` (CR1). Nothing pushed; no PR.
- Production: untouched by CR1.1. One read-only query (all 13 venue ids fit `^[A-Za-z0-9_-]{1,64}$`).
- The main checkout (`feat/tv-remote-control`) still has an untracked, stale copy of the plan. Use the worktree's.

### 3. Decisions (D16 in the plan)
- **Andrew's OK:** given 2026-12-14 ("Execute CR1.1").
- **Compare `v` with the bar saved on the phone (`getVenueId()`), not with the server's first read** as the spec suggested:
  at the old bar that read can fail before it answers (`not_available` in rehearsal at a non-hidden bar, or the presence
  check), so nothing would hop. No extra request either. `LobbiesPayload` is unchanged.
- **The page hops with `location.replace`**, so Back from the bar list never lands on `/crowd-sourced?v=…` and hops again
  (checked in the browser). The code screen's scanner hops with `location.assign`: Back returns to `/crowd-sourced`
  without `v`, which doesn't hop.
- **`v` must look like a venue id** (`cleanVenueId`, `^[A-Za-z0-9_-]{1,64}$`, the shape `lib/nativeQrScan.ts` already
  used); anything else is dropped. It grants nothing: codes still work only at the player's own bar
  (`crowd_sourced_find` unchanged), and the bar switch is JoinFlow's, unchanged.
- **Extended past the spec:** the in-app scanner on the code screen (`scanLobbyQr` → `CodeScreen`) had the same F1 failure
  inside the app, so it now returns the bar and hops too. The phones' `LobbyCode` QR names the bar (from `getVenueId()`).

### 4. Files
- `lib/crowdSourced/joinReturn.ts`: new `cleanVenueId`, `crowdSourcedVenueForPath` (proxy), `crowdSourcedVenueHop`
  (`/?v=<bar>&cs=<code|play>`, or null when same bar / no or bad `v`).
- `lib/crowdSourced/lobby.ts`: `lobbyJoinUrl(code, venueId?)` adds `&v=`; new `crowdSourcedStartUrl(venueId)`.
  `CROWD_SOURCED_START_URL` (was in `TvCrowdSourcedSlide.tsx`) is gone.
- `proxy.ts`: inside the existing `if (gameReturn)` only, sets `v` before `cs`. Gate, default and public paths unchanged.
- `app/crowd-sourced/page.tsx` reads `v` → `initialVenueId={cleanVenueId(...)}`; `components/crowd-sourced/CrowdSourced.tsx`
  hops in its storage effect before setting `userId` (page stays blank while it goes).
- `lib/nativeQrScan.ts`: `parseLobbyQrTarget` (private) → `{ code, venueId }`; `parseLobbyQr` unchanged in result;
  `LobbyScanOutcome` "scanned" now has `venueId`. `components/crowd-sourced/CodeScreen.tsx` hops on a scan for another bar.
- TV: `TvCsLobby` and `TvCsRematch` take `venueId` (from `state.venue.id` in `CrowdSourcedTvScreen.tsx`);
  `TvCrowdSourcedSlide` takes `venueId` (from `TvCarousel.tsx`). `components/crowd-sourced/LobbyCode.tsx` passes `getVenueId()`.
- Tests: `tests/crowd-sourced-join-return.test.ts` (proxy `v`, URLs, `cleanVenueId`, `crowdSourcedVenueHop`, source pins for
  the three TV QRs, the page and the code screen), `tests/native-qr-scan.test.ts` (scan returns the bar),
  `tests/crowd-sourced-lobby-flow.test.ts` (page props), `tests/venue-screen-crowd-sourced-invite.test.ts`,
  `-finale.test.ts`, `-round.test.ts` (new prop).
- Docs: plan (status, CR1.1 row, F1 "done", D16, a Standing rule), `docs/join-flow-location-error-plan.md` Standing rules
  (one line on `v`).

### 5. Facts and traps
- `/venue/<id>/screen` in a dev server with no Supabase 404s unless the id is a fallback venue (`lib/defaultVenues.ts`,
  e.g. `venue-uptown`).
- Longer production ids (up to ~40 chars) make the TV QR denser (about version 6–7 instead of 5 at 380 px). It still
  decoded at 1080p; Phase 8's "scan from 3 m" covers it on a real TV.
- A phone whose saved bar (`tp_venue_id`) differs from `users.venue_id` would not hop and still see "No game with that
  code". The join flow writes both together; not seen in practice.

### 6. Verified
- `npx tsc --noEmit` exit 0; `npm run lint` exit 0; `npm run test` 708 files passed, 1 skipped (9,982 tests);
  `npm run test:god-mode-join` 59/59. New tests failed first (9 + 3), then passed.
- Browser (headless Chromium, `next dev --webpack -p 3117` in the worktree, no `.env.local`, Supabase pointed at a dead
  port, `/api/**` mocked; script `/private/tmp/claude-501/s/937746030849/scratchpad/cr11.mjs`), all 9 pass: saved at A +
  lobby QR for B → `/?v=venue-b&cs=BCDF`; Back → `/venue/venue-a` (no loop); start QR for B → `/?v=venue-b&cs=play`; saved
  at B → stays in the game; junk `v` → stays; signed out → `/?v=venue-b&cs=BCDF`; TV lobby, rematch and idle-slide QRs
  decoded from 1920×1080 screenshots, each with `v=venue-uptown`.
- **Not verified:** a real phone and TV (Phase 8); the full JoinFlow bar switch with real accounts after the hop (each hop is
  tested; Phase 7 pinned JoinFlow's exits); the in-app scanner on a device.

### 7. Open questions for Andrew
None new. Still open: keep or drop sound; Phase 8 venue and time.

### 8. First steps for CR1.2
Read the plan §9 "CR1.2"; write `tests/api.owner.venues-sound.test.ts` and the card-gate test first; wrap the card in
`isCrowdSourcedEnabled()`. CR1.1 ran on Opus 5.5 / high, as planned.
