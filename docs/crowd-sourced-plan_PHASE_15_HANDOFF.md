# Crowd Sourced — Phase 15 handoff (the TV board)

## For Andrew

**What changed:** a Crowd Sourced game can now be shown on the bar's TV (the Hightop Challenge TV app and the Display URL alike).
The TV shows the question, the crowd of 100 on its stage with the answers found so far, both teams with their players and
scores, whose turn it is and the clock, then halftime and the result with a confetti burst. During a game night it shows
the teams' standings instead of any one table.

**Your three choices are built in:**
- **Order when games overlap:** Live Trivia > Live Trivia's last 15 minutes of pre-game > Crowd Sourced > Category Blitz >
  the rest. A Crowd Sourced game in play keeps the TV during the earlier 45 minutes of Live Trivia's pre-game.
- **Risqué questions show on the TV**, as on the phones.
- **Pick-up games go on the TV unless whoever opened the lobby turns "Show on TV" off** (a switch only they see, in the
  lobby). A game night is always on the TV. If two pick-up games are going, the one that started first keeps the TV
  until it ends; the result stays up for a minute.

**Is it live?** No player can see it yet: the game itself is still switched off for the public. On rehearsal (hidden venues
only) it works as soon as this code is deployed. The database change is applied to production (2026-12-05) and checked there without writing anything; it changes nothing anyone sees until the new code is deployed.

**Cost:** small. An idle TV makes one more tiny read about every 20 s. While a game is on a TV, the TV asks every 2 s,
about 450 requests per 15-minute game (Live Trivia asks every second during a question). Figures in the plan, §8.

**What's left / needs you:** nothing for this phase. Look at it on a real TV when you next rehearse (it was checked in a
desktop browser only). It ships with batch B's pull request.

---

## For the next agent

### 1. Next phase, scope

- **Next:** batch B's PR: Phases 13, 14, CR2, CR2.1–CR2.5 and now Phase 15, one PR from `feat/crowd-sourced-tv` (it contains
  `feat/crowd-sourced-prize`). Push, open one PR, `gh pr checks <n> --watch` once, merge when green (Andrew's standing OK to
  merge verified batches). `main` already has batch A (PR #74, 2026-12-03) and later commits; expect conflicts in
  `docs/crowd-sourced-plan.md` (the status block at the top and the phase table): keep both sides' facts.
- Then Phase 12 (playtest and launch) is waiting on Andrew (survey answers, playtest).
- **Out of scope here:** Category Blitz, Squares and Bracket stay off TVs (`VENUE_SCREEN_RESERVED_GAMES_ENABLED = false`,
  reserved R2). No "We're live" takeover for Crowd Sourced (D123). No QR on the Crowd Sourced TV screens.

### 2. Starting state

- Branch `feat/crowd-sourced-tv`, worktree `.claude/worktrees/crowd-sourced-tv`, made from `feat/crowd-sourced-prize` at
  `392ab472` (CR2.5). One commit on top (Phase 15). **Not pushed.** `feat/crowd-sourced-prize` itself is unpushed too.
- The worktree's `node_modules` is a symlink to the main checkout's; `supabase/.temp` was copied from the main checkout so the
  CLI is linked (both gitignored).
- Migration `20261205130000_crowd_sourced_tv.sql`: **applied to production 2026-12-05** (`supabase db push`; the dry run listed only this file).
  Checked read-only with the service key: `crowd_sourced_tv` answers `{ night: null, game: null }` for three real venues
  and null for an unknown one; the anon key is refused (42501) for `crowd_sourced_tv` and `crowd_sourced_set_tv`;
  `crowd_sourced_games.show_on_tv` exists (the table had no rows). It works with the code live now: `main`'s
  `crowd_sourced_load` callers ignore the extra field. **Undo**, if ever needed: a new migration that drops the two
  functions, re-creates `crowd_sourced_load` from `20261130132017` and drops the column.

### 3. Decisions (don't re-ask)

D119 public view + names only, risqué shown (Andrew: "Show everything"). D120 Show on TV on by default, host can turn it off in
the lobby only (Andrew: "On unless turned off"). D121 the order above (Andrew: "After pre-game"). D122 the TV plays the crowd's
moments, people only, through the display's effects gate; crowd engine loaded only by `next/dynamic`; twinkles off this mode.
D123 polls 2 s in a game, 4 s on halftime/result/night; no go-live takeover. D124 a night is standings, never one table; called
off / nobody came isn't shown; prize switch only. Also `docs/fire-tv-app-plan.md` D21a and the precedence line in
`docs/live-trivia-pregame-and-display-cleanup-plan.md` §7.

### 4. Files

- `supabase/migrations/20261205130000_crowd_sourced_tv.sql`: `show_on_tv` column; `crowd_sourced_load` replaced with the same
  body plus `show_on_tv` (it was defined only in `20261130132017`, checked on every branch); `crowd_sourced_set_tv`;
  `crowd_sourced_tv(p_venue_id, p_away_ms, p_final_ms, p_nights)`: the open or just-ended night first (with `p_nights`), else
  the oldest `started_at` game with `show_on_tv`, not a night's game, and either live with a live seat seen within
  `p_away_ms` or `complete` within `p_final_ms`. Server-only grants.
- `lib/crowdSourced/server/store.ts`: `LoadedGame.showOnTv`, `readTv<Night>()`, `setShowOnTv()`.
- `lib/crowdSourced/server/tv.ts`: `getCrowdSourcedTv(venueId)`: zero I/O unless `isCrowdSourcedReachable()`; hidden venue
  only on rehearsal; night only with `areNightsOpenAt`; builds `publicView` or a night of names/totals.
- `lib/crowdSourced/server/service.ts`: `showOnTv(userId, gameId, show)`; `payloadOf` adds `showOnTv`.
  `app/api/crowd-sourced/games/[id]/action/route.ts`: `{ type: "tv", show }`.
- `lib/crowdSourced/tv.ts` (client-safe): `CrowdSourcedTv` types, `tvWords` (no "you"), `tvFinish`, `tvPollMs`, `tvScreenKey`.
- `lib/crowdSourced/rules.ts`: `CROWD_SOURCED_TV` (finalMs 60 s, seenWithinMs 45 s, pollMs 2 s, slowPollMs 4 s).
- `lib/venueScreen.ts`: mode `crowd-sourced`, precedence, read skipped under live LT / pre-game's last 15 min, a failed read
  is ignored. `lib/venueScreenTiming.ts` (pace, debug modes `crowd-sourced`, `crowd-sourced-night`),
  `lib/venueScreenDebug.ts` (fixtures), `lib/venueScreenBrand.ts` (wine/lime theme).
- `components/venue-screen/CrowdSourcedTvScreen.tsx` (game; default export for `next/dynamic`), `TvCrowdSourcedNight.tsx`,
  `VenueScreenClient.tsx` (dynamic import, label, transition key, twinkles off).
- `components/crowd-sourced/CrowdStage.tsx`: `fit="tv"` (container-sized groups, 40 px labels hung below each group's box
  because `LABEL_H` in `fx/layout.ts` is 20 px unscaled). `Screen.tsx`: `Switch`. `GameRoom.tsx`: the host's switch.
  `lib/crowdSourced/client.ts`: `LobbyAction` `tv`.

### 5. Facts and traps

- The contract tests pin who may call `publicView(`, `nightView(`, the store's RPC names and the crowd engine; Phase 15
  added the TV files to those lists on purpose (`tests/crowd-sourced-server-contract.test.ts`,
  `tests/crowd-sourced-nights-contract.test.ts`). `store.ts` may not import anything from `nights/`, hence `readTv<Night>`.
- `service.ts` may not spread `...game` (tripwire): the saved switch rides in `payloadOf`'s `extra.showOnTv`.
- Two display tests match `VenueScreenClient.tsx` text exactly (`venue-screen-carousel`, `venue-screen-pregame-components`):
  the twinkle line is wrapped (`state.mode === "crowd-sourced" ? null : …`) so their regexes still match.
- `wordsFor` with `me: null` still says "you Swing", "your team keeps it", "Locked in"; `tvWords` replaces those lines.
- Idle display answers are CDN-cached 15 s, so a game can take up to ~35 s to reach an idle TV.
- Games move only when phones ask; the TV shows the stored state.

### 6. Build, run, test

`npm run test` (all), `npm run lint`, `npx tsc --noEmit`; `npm run test:crowd-sourced-sql` runs the migrations on PGlite
(`scripts/test-crowd-sourced-sql.cjs` now applies the TV migration too). New tests: `tests/crowd-sourced-tv.test.ts` (13, real
SQL: which game, Show on TV, nothing hidden leaks, nothing written, room-wide words, switches, a night first),
`tests/lib.venueScreen-crowd-sourced.test.ts` (7: precedence and when the read happens), one in
`tests/components.crowd-sourced-lobby.test.ts`. Preview: `/venue/<id>/screen?mode=crowd-sourced&intro=0` and
`?mode=crowd-sourced-night&intro=0`. **Verified:** `npm run test` (652 files, all pass), `npm run lint`, `npx tsc --noEmit`,
`npm run test:crowd-sourced-sql`; the fixtures were screenshotted at 1920×1080 from a dev server in this worktree with no
`.env.local` (`next dev --webpack -p 3117`; Turbopack refuses the symlinked `node_modules`), plus Tip-Off reveal, halftime,
the result and Closing Time by editing the fixture temporarily (put back byte for byte). **Not verified:** a real TV or Fire
TV stick (the crowd canvas's frame rate there), and a real game end to end on production (no questions loaded yet).

### 7. Open questions

None for this phase.

### 8. First steps for the next agent

Read `CLAUDE.md` §Batch pushes, then push `feat/crowd-sourced-tv`, open batch B's PR (title along the lines of "Crowd Sourced
batch B: game nights, Prize, Share to social, TV"), resolve the plan-doc conflicts with `main`, watch CI once, merge.
Model / effort: Sonnet 5.5 / medium (a merge and a PR; the code is done and tested).
