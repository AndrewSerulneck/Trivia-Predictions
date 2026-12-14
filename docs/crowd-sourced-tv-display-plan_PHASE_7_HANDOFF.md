# Crowd Sourced TV display — Phase 7 handoff (join path and idle invite)

## For Andrew

Three things now work, all on a local branch, not live:

1. **Scanning a lobby QR always ends in the lobby.** Before, a player who wasn't signed in lost the lobby code at sign-in and
   landed on the bar's home page. Now: scan → sign in → pick the bar → the lobby, with the code filled in. A scan of the TV's
   "Play Crowd Sourced" QR (no code) ends on the game's start screen the same way. Checked in a browser.
2. **No "Get the app" banner during a lobby or a game.** Nothing slows a new player down. The app is offered on the phone's
   result screen instead, as one store button, and only where the banner would have shown. It stays invisible until the
   store links are switched on (`NEXT_PUBLIC_APP_STORE_LINKS_ENABLED`, still off).
3. **A "Play Crowd Sourced" slide on the TV's idle screen**, only at bars where the game is open (today: none publicly; on
   rehearsal, hidden bars only). It has its own QR "Scan to start a game", a little crowd running into spotlights, and hides the
   corner "Get the app" QR while it shows. Where it shows, the idle loop is six slides (90 s) instead of five (75 s). It is
   built from the Phase 1 mockup's "Idle slide"; if you mark that one "Change", it gets adjusted then.

**Has the app?** The app-link files are live on `play.hightopchallenge.com` for iPhone and Android, and the app opens the exact
page scanned, so with the app installed a lobby QR opens the lobby in the app. **Needs you:** one real-phone try (scan a lobby
QR with the camera, app installed, then with it deleted). No database change, no deploy, no cost change.

## For the next agent

### 1. Scope
Plan Phase 7 (`docs/crowd-sourced-tv-display-plan.md` §4, §9): keep `?code=` through sign-in; no app banner on the game;
app offer on the result screen; idle invite slide (D11); Universal Links status. Out of scope: the lobby on TV, the TV
channel (Phase 3, running in parallel in this worktree), TV game screens (4–5), sound (6).

Note: the user's request called this "Phase 7 — guess log" and the guess log "Phase 2"; the labels were swapped. Another
session had already started the guess log (plan Phase 2, done, `94cb0898`). Andrew chose: this session does plan Phase 7.

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch `feat/crowd-sourced-tv-display`, **not pushed**. Phase 7 is two local
  commits: `93bcf014` (part 1, shared files committed early for Phase 3: `server/tv.ts`, `venueScreen.ts`, carousel rules)
  and the commit that adds this note (everything else).
- **Phase 3 is uncommitted in the same worktree** (another session): migrations `20261214011217_crowd_sourced_tv_lobby.sql`,
  `20261214011219_crowd_sourced_tv_channel.sql`, `live.ts`, `tv.ts`, `service.ts`, `store.ts`, `rules.ts`, `venueScreenTiming.ts`,
  `venueScreenCrowdSourced.ts`, `useCrowdSourcedTvChannel.ts`, `VenueScreenClient.tsx`, more edits to `server/tv.ts`,
  `venueScreen.ts` and `venueScreenDebug.ts` (its `channel`/`joinCode` lines). I committed only my own hunk of
  `lib/venueScreenDebug.ts` (written to the index from HEAD plus my edit), so its lines stay in the working tree for it.
- No data changed. No migration in this phase.

### 3. Decisions made here
- **Return param `cs`**, not `code`, on `/` and Venue Home: the value is a cleaned join code, or `play` for the no-code QR.
  Anything else is dropped (a junk code becomes `play`: the player still lands on the game, nothing typed is echoed).
- **proxy.ts only adds the param to its existing signed-out redirect**, and only while the game is reachable
  (`isCrowdSourcedReachable()`). The gate, its default and its public paths are unchanged (`tests/proxy.behavior.test.ts` green).
- **Forward from Venue Home, not straight from the sign-in page to the game:** Venue Home does the arrival work (entry handoff,
  identity recovery, watchdogs). `CrowdSourcedReturnFromUrl` reads the URL on its first render (Venue Home's entry effect cleans
  the URL before it's ready), waits for `contentReady`, drops `cs` from the URL, then **pushes** `/crowd-sourced?code=…`, so
  Back from the lobby is Venue Home and can't loop.
- **All four `JoinFlow` venue exits** carry it (`forceNavigateToVenue`, `navigateToResolvedVenue`, the passkey sign-in, the
  username/PIN `createProfile`). `?panel=` only covers one of them; that's unchanged. Held in a ref so no `useCallback` deps
  changed. `signInListPath` (every Venue Home bounce back to sign-in) keeps `cs` too.
- **Banner:** the whole `/crowd-sourced` path is skipped (one pattern drives Android's bar and Safari's head-script banner).
  The pick-a-lobby screen counts as "starting a game", so it's skipped too. The result-screen offer (`PlayerAppOffer`) uses
  the banner's own switch, host, app and PWA checks, plus `appOfferStore`: Android unless the bar was dismissed, iOS only in
  Safari (where Safari's banner would have shown).
- **D11 gate:** "open at this bar" (`isCrowdSourcedOpenAt`), not "reachable anywhere": in rehearsal only hidden bars may
  advertise it. It comes from the read the TV already makes (`readTv` returns `hidden` even with no game), so **no new request**.
  `readCrowdSourcedTv` returns `{ tv, openHere }`; `getCrowdSourcedTv` stays as a wrapper.
- Slide sits **before "Get the app"** (which must stay last, as the always-present slide). Fire-tv D20 got an amendment line.
  The Try demo (`lib/tvAppDemo.ts`) leaves it out (the game isn't public). The `?mode=carousel` fixture shows it only in a build
  with `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` on.

### 4. Files
- New: `lib/crowdSourced/joinReturn.ts` (the only owner of `cs`: `crowdSourcedReturnFrom`, `crowdSourcedReturnForPath`,
  `withCrowdSourcedReturn`, `crowdSourcedReturnTarget`; imports only `cleanCode`, and repeats `/crowd-sourced` so Venue Home
  carries none of the game's code, which `tests/crowd-sourced-wiring-contract.test.ts` requires; a test pins it equal to
  `CROWD_SOURCED_PATH`), `components/venue/CrowdSourcedReturnFromUrl.tsx`, `components/venue-screen/TvCrowdSourcedSlide.tsx`,
  `components/venue-screen/crowdSourcedInviteScene.ts` (pure, wall-clock crowd).
- Changed: `proxy.ts`, `app/page.tsx`, `components/join/JoinFlow.tsx`, `lib/pushLanding.ts` (`signInListPath`),
  `components/venue/VenueHubClient.tsx` (mounts the forwarder after `VenuePanelFromUrl`), `lib/appStorePromotion.ts`
  (pattern + `appOfferStore`), `components/native/AppStorePromotion.tsx` (`PlayerAppOffer`),
  `components/crowd-sourced/phases/FinishPhase.tsx`, `components/venue-screen/TvCarousel.tsx`, `lib/tvCarousel.ts`
  (`crowd-sourced` id, `carouselHasOwnQr`), `lib/venueScreenCarouselShared.ts` (`crowdSourced?`), `lib/venueScreen.ts`,
  `lib/crowdSourced/server/tv.ts`, `lib/tvAppDemo.ts`, `lib/venueScreenDebug.ts`.
- Tests: new `tests/crowd-sourced-join-return.test.ts`, `tests/venue-screen-crowd-sourced-invite.test.ts`; extended
  `tests/lib.app-store-promotion.test.ts`, `tests/venue-screen-carousel.test.ts`, `tests/lib.venueScreen-crowd-sourced.test.ts`
  (mock is now `readCrowdSourcedTv`), `tests/crowd-sourced-wiring-contract.test.ts` (Venue Home may name the game only for
  the forwarder).
- Docs: this plan (status, D11, Phase 7 row, two Standing rules), `docs/fire-tv-app-plan.md` D20 amendment,
  `docs/join-flow-location-error-plan.md` Standing rules (new venue exits must carry `cs`).

### 5. Traps
- A **new `JoinFlow` exit to Venue Home must wrap its target in `withCrowdSourcedReturn`**; the test counts template targets
  against wrappers.
- Venue Home's entry effect `router.replace(cleanPath)` strips every param on mount, so anything that must outlive it reads
  `window.location.search` at first render (as `mountSearchRef` does).
- Don't conditionally call `useFxTier()` (`a || useFxTier()` breaks hook order).
- The dev overlay's hydration warning under reduced motion on `?mode=carousel` happens on the Prizes slide too: it's the
  carousel's `useReducedMotion` read, older than this phase.
- `/tmp` writes for the Universal Links check went to `/tmp/claude-501/aasa_*` (public files only).

### 6. Verified
- `npx tsc --noEmit` clean (the only errors seen mid-way were Phase 3's test-first `tests/crowd-sourced-tv.test.ts`, since
  resolved on its side); `npm run lint` on every file touched, clean; `npm run test:god-mode-join` 59/59.
- `npm run test`: all of mine green. Failing at the time, all Phase 3's uncommitted channel work, not this phase:
  `tests/api.crowd-sourced.test.ts` (3, "telling everyone"), `tests/crowd-sourced-server-contract.test.ts` "sent to only by the
  service, only privately". `tests/lib.sportsBingo.win-rate-calibration.test.ts` failed once in the full run, passes alone (flake).
- Browser, `next dev --webpack -p 3117` in this worktree, no `.env.local`, `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true`
  (script `/private/tmp/claude-501/s/775706070215/scratchpad/p7.mjs`): signed-out `/crowd-sourced?code=bcdf` → `/?cs=BCDF`; junk
  code → `/?cs=play`; Venue Home with cookies and `?entryUser…&cs=BCDF` → `/crowd-sourced?code=BCDF`, Back → Venue Home without
  `cs`; slide at 1920×1080: one QR, no corner QR, six dots, crowd runs (screenshots `p7-slide.png`, `p7-slide-2.png`,
  `p7-slide-reduced.png` in that scratchpad, may be cleared).
- Universal Links: `https://play.hightopchallenge.com/.well-known/apple-app-site-association` and `assetlinks.json` both 200
  (iOS app id `2U7HMXGQM3.com.hightopchallenge.app`, claims `/*` minus web-only pages; Android `handle_all_urls`). Both shells
  (`HightopBridgeViewController.openAppLink`, `MainActivity.openAppLink`) load the exact scanned URL.
- **Not verified:** a real phone (Universal Links, camera scan from across a room); the full sign-in UI with real accounts (each
  hop is tested; the JoinFlow exits are pinned by a source test); the result-screen offer with store links on.

### 7. Open questions for Andrew
- Real-phone check of a lobby QR with the app installed and without (above).
- If the mockup's "Idle slide" is marked Change, adjust `TvCrowdSourcedSlide.tsx`.

### 8. Next
Phase 3 (in progress in another session) → Phase 4 after Andrew's mockup answers. CR1 reviews Phases 0–7; for this phase look
at: open-redirect (`crowdSourcedReturnTarget` builds only fixed paths), the four JoinFlow exits, `PlayerAppOffer` hydration.
Phase 7 ran on Opus 5.5 / high, as planned.
