# Crowd Sourced TV display — Phase 6 handoff (sound)

## For Andrew

The bar's TV can now play four short sounds during a Crowd Sourced game: a soft whoosh when an answer is found, a low thud
for a miss, a rising tone when a team gets the Swing, and a short fanfare for the winner. The browser makes them from
tones; there are no sound files.

**They are off.** A partner turns them on with a new **Game sounds** switch on Venue Display. The dashboard's small preview
never makes sound. If a TV's browser won't play sound without someone pressing a button first, the TV stays silent. It never
shows a "tap to enable" message.

**Listen:** https://claude.ai/artifact/68QU4jGdkNSUj2VNYuFcNo (private to you; it runs the same sound code the TV uses).

**Not live.** It's committed on the local branch and ships with the rest of this plan. **Database:** one new setting per
venue, off by default, **applied to production 2026-12-14**. All 13 venues read "off". Nothing else changed.

**Cost:** nothing. The sounds aren't downloaded, and the TV reads the switch in a request it already makes.

**Needs you:** after listening, say whether to keep sound or drop it (plan §8 question 2). A real TV is heard in Phase 8.

## For the next agent

### 1. Next phase
**CR1** (Opus 5.5 / high): review Phases 0–7. Phase 6 added two items to its scope (plan §9 CR1). Then **Ship** (Sonnet
5.5 / low): there's no migration left to apply. Out of scope here: screen changes, game nights' TV (D12).

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. Phase 6 is one local commit on
  top of Phase 5's `d5352abc`. Nothing pushed or deployed.
- Production: `supabase/migrations/20261214132910_crowd_sourced_tv_sound.sql` applied 2026-12-14 (`supabase migration list`
  showed it as the only pending file; `--dry-run` listed only it). After applying it, I checked with a read-only service-key
  select: 13 venues, 0 on. Undo: `alter table public.venues drop column screen_sound_enabled;` as a new migration (only after
  the code that reads it is gone, or every TV read falls back to no branding).
- The main checkout (`feat/tv-remote-control`) still has an untracked, stale copy of this plan. Ignore it.

### 3. Decisions
- **D15** (plan §2): column on `venues`, owner route, read with the TV's existing branding select, cue timing, claim-always
  gate, silent fallback, thumbnail never.
- Sounds are synthesized at runtime (no files), so §7's 50–150 KB estimate is now 0.
- The forfeit screen gets no fanfare. A tie gets the fanfare.

### 4. Files
- `lib/crowdSourced/synth.ts` (new): the shared synthesizer (`tone`, `hiss`, `wood`, `tap`, `thump`, `note`, `makeKit`,
  `contextMaker`), moved out of `components/crowd-sourced/fx/sound.ts`, which now imports it and re-exports `makeKit`/`Kit`.
  The phones' sounds didn't change.
- `lib/venueScreenCrowdSourcedSound.ts` (new, pure): `tvCsSound(view)` → `{ key, lengthMs, cues }` or null;
  `fitTvCsCues(sound, leftMs)` hurries cues with the play (same `fitTvPlay`); `WIN_CUE_AT`.
- `lib/venueScreenCrowdSourcedRound.ts`: `CARD_DOWN_AT` exported.
- `components/venue-screen/crowdSourced/tvSound.ts` (new): `TV_SOUNDS` (hit, miss, swing, win), `createTvSound()`, singleton
  `tvSound`.
- `components/venue-screen/crowdSourced/useTvCsSound.ts` (new): claims `cs:<gameId>:<key>` through `useFx().moment` on every
  new moment, and plays only if the claim says "play" and `on`.
- `components/venue-screen/CrowdSourcedTvScreen.tsx`: `sound` prop; `GameScreen` calls the hook.
  `components/venue-screen/VenueScreenClient.tsx`: `sound={intro && state.venue.screenSound === true}`.
- `lib/venueScreen.ts`: `VenueScreenVenue.screenSound?: true` (present only when on, so other payloads and tests are
  unchanged); `screen_sound_enabled` added to `getVenueScreenBranding`'s select.
- `lib/ownerVenueList.ts`: with `withDisplayCode`, also `screenSound`. `app/api/owner/venues/sound/route.ts` (new):
  `PATCH { venueId, on }`. `app/owner/display/page.tsx`: "Game sounds" switch card above the Preview (optimistic, reverts
  on failure with "Couldn't save. Try again.").
- Tests: `tests/venue-screen-crowd-sourced-sound.test.ts` (new, 17), `tests/lib.ownerVenueList.test.ts` (updated).

### 5. Traps
- `tests/crowd-sourced-server-contract.test.ts` forbids any file outside `components/crowd-sourced/` from even
  *mentioning* the path `components/crowd-sourced/fx/`, comments included. That's why the synth moved to `lib/`.
- `tests/crowd-sourced-originality-contract.test.ts` bans words like "buzzer" and "strike" anywhere in Crowd Sourced code,
  comments included.
- In Chrome an `AudioContext` made without a tap stays `suspended`, and `resume()` neither resolves nor rejects until a
  gesture. `createTvSound` gives it 300 ms, then goes silent for the page's life. It also drops a sound that would start
  late, so a later remote press can't set off a backlog.
- `screenSound` arrives with the poll, not the channel. A switch change takes ≤ 10 s mid-game, or ≤ 20 s idle (CDN-cached
  15 s).
- If `screen_sound_enabled` were missing, `getVenueScreenBranding` would fall back to **no branding**. It's applied now, so
  don't drop the column while this code is live.

### 6. Verified
- `npx tsc --noEmit` clean, `npm run lint` clean, `npm run test`: 708 files passed, 1 skipped (9,971 tests).
- `npm run test:crowd-sourced-sql` wasn't re-run (no SQL function changed).
- Listening page built from the same `tvSound.ts` via esbuild. I can't hear, so whether the sounds are pleasant is for
  Andrew to judge.
- **Not verified:** a browser run of `/owner/display` (needs owner sign-in; the switch is covered by source and route tests
  only), and sound on a real TV, Fire TV app WebView or Silk (Phase 8: whether the Fire TV app allows audio without a tap
  is unknown).

### 7. Open questions
Keep or drop sound (plan §8 question 2). Any change to D13–D15.

### 8. First steps for CR1
Read plan §9 CR1 and the standing rules. `git log --oneline main..HEAD` for the commits. Review Phase 6's route first (auth
before write), then the rest per the CR1 scope.
