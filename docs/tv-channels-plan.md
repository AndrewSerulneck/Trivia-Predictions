# TV channels: Crowd Sourced channel, switching between groups' games, no more warnings

**Status (2026-12-25):** Phases 1–9 done: shipped in the PR from `feat/tv-channels`. **Next: Phase 10** (real-TV check,
`docs/tv-display-physical-device-checklist.md` §H3, §H4), then Phase 11 (cost compare, due one week after the merge).
Handoffs:
[Phase 1](tv-channels-plan_PHASE_1_HANDOFF.md), [Phase 3](tv-channels-plan_PHASE_3_HANDOFF.md),
[Phase 4](tv-channels-plan_PHASE_4_HANDOFF.md), [Phase 5](tv-channels-plan_PHASE_5_HANDOFF.md),
[Phase 6](tv-channels-plan_PHASE_6_HANDOFF.md), [Phase 7](tv-channels-plan_PHASE_7_HANDOFF.md),
[Phase 8](tv-channels-plan_PHASE_8_HANDOFF.md), [Phase 8.1](tv-channels-plan_PHASE_8.1_HANDOFF.md),
[Phase 8.1.1](tv-channels-plan_PHASE_8.1.1_HANDOFF.md),
[Phase 8.2](tv-channels-plan_PHASE_8.2_HANDOFF.md).
[Mockups](https://claude.ai/artifact/6eKoLLNWZn81edZf84oDN9).

Builds on `docs/tv-remote-control-plan.md` (the TV menu), `docs/crowd-sourced-tv-display-plan.md` (Crowd Sourced on the
TV) and `docs/crowd-sourced-plan.md`. Read each one's **Standing rules** before any phase. This plan replaces some of
their decisions; the list is under "Decisions this plan replaces".

## Summary for Andrew

- **Crowd Sourced gets its own channel** in the TV menu. When nobody is playing, it shows "Play Crowd Sourced" with the
  QR to start a game.
- **When two or more groups are playing, you choose whose game is on the TV**, in two ways:
  - Pick Crowd Sourced in the menu and the TV lists the games by team and player names.
  - While a game is on the Crowd Sourced channel, Left and Right flip to the next group's game.
- **The TV stays with the group you picked**, including their rematch. When they're done, it goes back to the game that
  started first.
- **No more warnings.** The Live Trivia pop-ups, the corner countdown and the "Category Blitz is on" / "Snatchphrase is
  on" pop-ups all go.
- **A TV stays on the channel you set.** It no longer jumps to Live Trivia. A TV left on Leaderboard will not show a
  scheduled Live Trivia game unless someone changes the channel.
- **Auto stays as it is.** It still shows Live Trivia's countdown and game by itself. New TVs start on Auto.
- **Future team games get the same switching**, because it is built once and shared.
- **Cost:** no new scheduled jobs and no extra regular requests. A TV on another channel during Live Trivia will make
  far fewer requests than today.
- **No store release.** The menu is a website screen, so TVs get this when the site updates.

**Needs you:** try it on a real TV with two groups playing (Phase 10).

## Decisions

| # | Decision | Source |
|---|---|---|
| C1 | **Crowd Sourced is a channel** in the TV menu (`TvView` `"crowd-sourced"`), after Live Trivia. | Andrew, 2026-12-25 |
| C2 | **A TV on any channel except Auto never changes by itself.** The switch to Live Trivia 15 minutes before a game goes, and so does Live Trivia taking over a set channel. | Andrew, 2026-12-25 |
| C3 | **Auto is unchanged**, including the Live Trivia countdown and D121's order. (Since 2027-01-02 a newly scheduled game's slide shows at once: `docs/tv-live-game-polish-plan.md` G11.) | Andrew, 2026-12-25 |
| C4 | **Every pop-up goes:** Live Trivia at 60 and 30 minutes, the corner countdown, the 15-minute title card, and the Category Blitz and Snatchphrase pop-ups. Crowd Sourced never gets one. | Andrew, 2026-12-25 |
| C5 | **Two ways to switch between groups' games:** a "Which game?" list in the menu, and Left / Right while a game is on screen. | Andrew, 2026-12-25 ("Let's do both") |
| C6 | **Every future team game with a limited number of players works the same way.** Switching is one shared feature; a game joins it with one registry entry. | Andrew, 2026-12-25 |
| C7 | **With no pick, the game that started first shows**, as today. One game on: no list, the channel opens straight to it. | Planner, today's rule |
| C8 | **The TV follows the picked group into its rematch.** While their result is up (60 s), a newer game or lobby at the bar that shares at least one player with it takes over the pick. Otherwise the pick ends and C7 applies. | Planner. Reason: a group that asked for the TV shouldn't lose it by tapping Rematch. |
| C9 | **The list shows games in play and open lobbies**, up to 8, oldest first. Only games with "Show on TV" on: a host who turned it off stays off the TV. | Planner. Reason: the host's choice is a privacy choice (D120). |
| C10 | **A picked lobby shows even while another group is playing.** By itself a lobby still never takes the TV from a game in play (TV display plan D8). | Planner. Reason: here a person asked for it. |
| C11 | **Left / Right flip only on the Crowd Sourced channel with two or more games.** Otherwise they open the menu, as today. The middle button, Up, Down and ☰ always open the menu. A result on screen counts as a game to switch away from. | Planner. Reason: Auto picks for itself, and its answers stay unchanged. |
| C12 | **Nobody playing: the channel holds the "Play Crowd Sourced" slide** (`crowd-sourced` in `TV_CAROUSEL_ORDER`), whose QR starts a game. No new waiting screen. | Planner. Reason: that screen already exists and its QR leads into a game, not to the app store. |
| C13 | **A game night in play** shows on Auto and on the Crowd Sourced channel, not on other channels. While one is on, the channel shows its standings and offers no switching. | Planner, from C2. Game nights are off in production (`NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED` is not set). Before they go on, ask Andrew whether each table should be pickable. |
| C14 | **The picked game is kept on that TV only** and survives a reload. The server decides whether it still counts. | Planner, as D1 and D10 of the remote plan |
| C15 | **A picked game stays for 2 minutes of silence** from all its phones; an unpicked one drops after 45 s, as today. | Planner. Reason: a short Wi-Fi drop shouldn't lose the pick. |
| C16 | **The menu is two rows of four** (frame 1, option A). | Andrew, 2026-12-25 |
| C17 | **The "Which game?" list stays as drawn** (frame 2). | Andrew, 2026-12-25 |
| C18 | **The game shrinks to make room for the flipping bar**; the bar never floats over it (frame 4). | Andrew, 2026-12-25 |
| C19 | **The bar shows team names only**, no players (frame 4's first shrink option). Frames 3 (long names) and 5 (nobody playing) are built as drawn. | Planner. Andrew's answers didn't mention these; the drawn default stands unless he says otherwise. |
| C20 | **A held slide's ticker may still say when the next Live Trivia is.** It is part of that screen, not a warning (C4). | Phase 4. Andrew was told on 2026-12-25 and hasn't asked for it to go. |
| C21 | **While a picked game's result is up, the TV keeps that game as its pick**, and takes the rematch as the pick only once the rematch is on screen. Another group's lobby doesn't cut into that result. | Phase 5. Otherwise the next request would show the rematch lobby and cut the winner's 20 s short. |
| C22 | **In the menu, Left and Right stop at the end of a row.** Down goes to the second row, then to the buttons. | Phase 6. Reason: jumping from the right edge to the far left of the next row loses the eye across a room. |
| C23 | **The list's check means "on this TV now"**, so opened from Leaderboard no row has one. | Phase 6, from frame 2 ("Check = on screen now") |
| C24 | **The bar also shows after a pick from the list**, the game already on screen included: it confirms the choice. | Phase 7. A list pick is a way of switching, as a flip is. |
| C25 | **No bar when the TV app starts or reloads**, nor when a second group starts after the channel was opened. | Phase 7, from frame 4 ("on opening the channel and after each Left or Right"). |

**Which games have several groups at one bar?** Only Crowd Sourced. Live Trivia runs one show per bar, Category Blitz one
shared room, and Snatchphrase one match per bar (a unique index allows one active match per venue).

### Decisions this plan replaces

| Where | What changes | Phase that edits the doc |
|---|---|---|
| `docs/tv-remote-control-plan.md` D4 and its standing rule "A TV set to any screen still shows Live Trivia from 15 minutes before…" | Replaced by C2, C4 | 3 |
| Same plan D5, D19, D21, the pop-up half of D16, and the standing rule about `lib/tvReminders.ts` | Replaced by C4 | 4 |
| `docs/crowd-sourced-plan.md` D140 ("on Auto and picked screens") | Now Auto and the Crowd Sourced channel (C13) | 3 |
| `docs/tv-remote-control-plan.md` D13 ("any button opens the menu") | Left and Right flip instead on a group game's channel with 2+ games (C11) | 7 |
| `docs/tv-display-physical-device-checklist.md` §H3, §H4 | Reminder and auto-switch checks replaced by this plan's checks | 9 |

D121 (Auto's order), D8 and D14 of the TV display plan, and D11 of the remote plan (a channel with nothing to show falls
back to Auto) still hold.

## Phases, model and effort

| Phase | What | Who | Model / effort | Reason | Status |
|---|---|---|---|---|---|
| 1 | Mockups: menu with eight channels, "Which game?" list, the bar shown while flipping | Agent | Sonnet 5.6 / high | UI design read from across a room | Done 2026-12-25 |
| 2 | Mockup review | Andrew | none | His call | Done 2026-12-25 (C16–C19) |
| 3 | Engine: a set channel stays put; the Crowd Sourced channel | Agent | Opus 5.6 / high | Shared display engine, precedence, what gets read | Done 2026-12-25 |
| 4 | Remove the pop-ups, the corner countdown and the title card | Agent | Sonnet 5.6 / medium | Well-specified deletion plus tests | Done 2026-12-25 |
| 5 | Server: list the games, honour a pick, follow a rematch (migration, state API, shared registry) | Agent | Opus 5.6 / high | Migration, public endpoint, design every later team game uses | Done 2026-12-25; migration on production |
| 6 | Menu tile, "Which game?" list, and the pick carried through the poll and preload | Agent | Opus 5.6 / high | Touches the poll loop, preloader and focus store together; a slip shows the wrong game | Done 2026-12-25 |
| 7 | Left / Right flipping and the bar | Agent | Sonnet 5.6 / high | Well-specified UI on Phase 6's plumbing, but remote focus is fiddly | Done 2026-12-25 |
| 8 | Code review of Phases 3–7 (`/code-review high`); findings become 8.x | Agent | Opus 5.6 / high | One review per plan; shared engine and a public endpoint | Done 2026-12-25 |
| 8.1 | Poll pace after a switch, the error text on the TV, one stale rule (F1, F6, F7) | Agent | Opus 5.6 / high | The poll loop every display shares; a slip freezes a screen or multiplies requests | Done 2026-12-25 |
| 8.1.1 | The TV's live connection survives a switch (F9) | Agent | Opus 5.6 / high | A few lines, but in the connection hook players' phones share | Done 2026-12-25 |
| 8.2 | Remote fixes: no bar when leaving the channel, switching away from a finished game, the bar confirms every list pick, no browser error text on the TV (F2, F3, F4, F8, F10) | Agent | Sonnet 5.6 / medium | Small, fully specified UI fixes with their tests | Done 2026-12-25 |
| 9 | Ship: baseline numbers, docs, push, one PR, CI, merge | Agent | Sonnet 5.6 / medium | Scripted, but CI and the live check need care | Done 2026-12-25 |
| 10 | Real-TV check with two groups | Andrew + agent | Sonnet 5.6 / medium | Checklist and small fixes | Next; waits on Andrew at a TV |
| 11 | Cost compare, one week after 9 | Agent | Haiku 5.5 / low | Read counters, compare, report | 9 + 7 days |

**Batch:** Phases 3–8.x are one batch on one branch, pushed once in Phase 9. Each phase commits locally with
`npm run test`, `npm run lint` and `npx tsc --noEmit` green. Phase 5's migration goes to production before the merge; it
only adds a function, so the live site is unaffected.

**Branch:** `feat/tv-channels`, from `origin/main` (`0af4aa4e` on 2026-12-25). Andrew's main folder may be on another
branch, so use a worktree: `git worktree add .claude/worktrees/tv-channels -b feat/tv-channels origin/main`. This plan
file was written uncommitted in the main folder; copy it into the worktree and commit it with the first phase.

## Cost estimate

| | Today | After |
|---|---|---|
| TV on Leaderboard during a Live Trivia question | 1 request a second (≈ 3,600 an hour), uncached | 1 every 20 s (≈ 180 an hour), cached 15 s |
| Crowd Sourced channel, nobody playing | no such channel | ≈ 180 an hour, cached 15 s, as Auto when idle |
| Crowd Sourced channel, game on | ≈ 360 an hour on Auto with the live connection up | the same |
| List of games | none | rides on the same answer: ≈ 200 bytes a game, at most 8 (≈ 0.6 MB per TV-hour worst case) |
| Opening the list | none | at most one request, the menu's existing preload |

These are worked out from the code's poll intervals (`lib/venueScreenTiming.ts`, `CROWD_SOURCED_TV`), not measured. No
cron, no new realtime channel, no paid API. Phase 9 records a baseline and Phase 11 compares.

## How it fits together

### Key files

- **Channels:** `lib/tvView.ts` (`TV_VIEWS`, `parseTvView`). The choice is stored by `rememberTvView` in `lib/tvApp.ts`
  (`tp_tv_view`). Neither native shell knows the list, so no release is needed.
- **Engine:** `lib/venueScreen.ts`: `selectVenueScreenState`, `selectScreen` (set channels), `selectAutoScreen`,
  `HELD_SLIDE`, `snatchphraseCouldShow`, `getVenueScreenState` (what gets read), `venueScreenWillBeIdle`.
- **State API:** `app/api/venue-screen/state/route.ts` (public, no sign-in; cache headers by mode).
- **Crowd Sourced for the TV:** `lib/crowdSourced/server/tv.ts` (`readCrowdSourcedTv`, `tvFrom`, `tellTv`), `readTv` in
  `lib/crowdSourced/server/store.ts`, types in `lib/crowdSourced/tv.ts`. SQL function `crowd_sourced_tv`, latest version in
  `supabase/migrations/20261214130753_crowd_sourced_tv_rematch.sql`.
- **Display:** `components/venue-screen/VenueScreenClient.tsx` (poll loop, `ScreenLayer` fade), `useTvMenu.ts` (every
  remote press), `TvMenu.tsx`, `useTvScreenPreload.ts`, `lib/tvScreenPreload.ts` (`venueScreenStateUrl`).
- **Game night marker:** `lib/tvNightKeep.ts` (`keep=night`).

### The shared part (C6)

New pure module `lib/tvGroupGames.ts`:

```ts
/** Games where several groups can play their own game at one bar. A new team game adds itself here. */
export const TV_GROUP_GAME_VIEWS = ["crowd-sourced"] as const satisfies readonly TvView[];

export type TvGroupGame = {
  id: string;
  teams: { name: string; players: string[] }[];
  status: "lobby" | "playing";
};

/** On a group game's channel only. */
export type TvGroupGames = {
  games: TvGroupGame[];      // oldest first, at most 8
  shownId: string | null;    // the game on screen
  pickedId: string | null;   // the pick the server still honours; null = first come, first served
};
```

`VenueScreenState` gets an optional `groupGames?: TvGroupGames`. The menu list, the arrows and the bar read only this field
and never mention Crowd Sourced, so the next team game needs a registry entry, a server list and its own screen.

## Phase details (for the agents)

Each phase ends with a handoff `docs/tv-channels-plan_PHASE_<N>_HANDOFF.md` (global CLAUDE.md format) and updates the
Status line above.

### Phase 1 — Mockups (Sonnet 5.6 / high)

**Done.** Review page: https://claude.ai/artifact/6eKoLLNWZn81edZf84oDN9 (handoff
`docs/tv-channels-plan_PHASE_1_HANDOFF.md`). Frame 4 recommends shrinking the game to make room for the bar: a bar floating
over it covers a score during Closing Time.

One HTML file, `docs/tv-channels-plan_PHASE_1_MOCKUPS.src.html`, 1920×1080 frames, using `lib/venueScreenBrand.ts` tokens
and the look of the existing `TvMenu`. Publish it as a private artifact and give Andrew the link. Frames:

1. **Menu with eight tiles.** One row of eight leaves about 200 px a tile, and "Snatchphrase" at today's 32 px doesn't fit.
   Draw two rows of four (recommended) and one row with smaller tiles. Change venue and Reload stay below.
2. **"Which game?" list** with 2 games and with 8. Each row: both team names, player names, and "Waiting for players" for a
   lobby. A check on the game now showing, the focus ring on one row.
3. **Same list with default team names.** Two games can both be "Regulars vs Walk-Ins", so player names must tell them
   apart. Include long names, cut with "…".
4. **The flipping bar** over a game: team names, "Game 2 of 3", a left and a right arrow. It shows for 4 s on opening the
   channel with 2+ games, and after each flip. It must not cover the clock, the question or the scores; check it over a
   round, a lobby, halftime and a result (`?mode=crowd-sourced-<scene>`).
5. **Nobody playing:** the existing "Play Crowd Sourced" slide, held.

Rules: fewest words, no text too small to read across a bar, never "OK" on screen (remote plan D16).

### Phase 2 — Review (Andrew)

**Done 2026-12-25.** Andrew's answers, given in the Phase 4 session: "Two rows, keep the list, and shrink the game for the bar."
Recorded as C16–C19.

### Phase 3 — A set channel stays put; the Crowd Sourced channel (Opus 5.6 / high)

**Done.** Three things beyond the steps below, with reasons in the handoff: slide data read under Live Trivia is shared for
15 s per bar; a failed Crowd Sourced read on its own channel fails the request, so the TV keeps its screen; TVs on a set
channel no longer wake early for the pre-game.

**Scope:** engine and reads. No new UI, no migration.

1. Add `"crowd-sourced"` to `TV_VIEWS` after `"live-trivia"`. TypeScript then requires a `TV_MENU_TILES` entry; add a plain
   one so the build passes (Phase 6 does the final look and layout). Check `TvWaitingGame` and `HELD_SLIDE` still fit.
2. `selectScreen`: delete the block that sends a set channel to Live Trivia or its pre-game (the "D4" comment). Then:
   - `live-trivia`: a live game or its final standings, else the pre-game, else the held "next" slide, else Auto.
   - `crowd-sourced`: whatever `input.crowdSourced` holds (night, game, result or lobby), else the held `crowd-sourced`
     slide, else Auto when the game isn't open at this bar.
   - `category-blitz` / `snatchphrase`: their game or waiting screen, even while Live Trivia is live.
   - `pickem`, `leaderboard`, `prizes`: their slide, or Auto when they have nothing to show (D11).
3. `getVenueScreenState`: the Snatchphrase and Crowd Sourced reads are skipped today while Live Trivia is on or 15 minutes
   away. **The channel's own game must be read regardless**, or it goes blank during Live Trivia. Auto keeps today's gate
   exactly, so it pays for nothing new.
4. Game nights (C13): honour `keep=night` on Auto only. In `VenueScreenClient`, send it only on Auto. **Trap:** the client
   forgets the marker when it asked to keep a night and got none back. If it keeps asking from Leaderboard, one pick would
   erase the marker and Auto would lose the night. On the Crowd Sourced channel the night is read anyway.
5. Update the docs named for Phase 3 under "Decisions this plan replaces".

**Tests:** rewrite the set-channel table in `tests/lib.venueScreen-view.test.ts` so each channel × (live game, final
standings, pre-game at 60 / 30 / 14 minutes, night in play) stays put. `tests/fixtures/venue-screen/auto-golden.json` must
pass **unedited**: it proves C3. Add read tests: Live Trivia live + `view=crowd-sourced` reads Crowd Sourced; + `auto` and
+ `leaderboard` don't. Add a night test: Auto → Leaderboard → Auto still keeps the night.

### Phase 4 — Remove the warnings (Sonnet 5.6 / medium)

**Done** (handoff `tv-channels-plan_PHASE_4_HANDOFF.md`).

Delete `lib/tvReminders.ts`, `components/venue-screen/useTvReminders.ts`, `components/venue-screen/TvReminders.tsx` and
their tests (`tests/lib.tvReminders.test.ts`, `tests/venue-screen-tv-reminders.test.ts`). Remove their use in
`VenueScreenClient.tsx` (pop-up, chip, `TvSwitchCard`, `tvReminders.view` → `tvMenu.view`) and `popupRef` in `useTvMenu.ts`.

- With no pop-up, the middle button always opens the menu and Back always leaves the display, as when none was showing.
- Remove `upcoming` from `VenueScreenState` once nothing reads it (`lib/venueScreen.ts`, `lib/venueScreenDebug.ts`,
  `lib/venueScreenTiming.ts`; `lib/venueScreenIdleLine.ts` uses the word for something else, so check). TVs still running
  the old page read it as `state.upcoming?.`, so dropping it is safe.
- **Keep:** `LIVE_TRIVIA_PREGAME_LEAD_MS` and `LIVE_TRIVIA_PREGAME_PRIORITY_MS` (Auto uses both), the pre-game screen,
  `TvGoLiveTakeover`, `TvRemoteRing` (the menu hint uses it) and the menu hint.
- `grep -rn` for leftovers: `TvPopup`, `tvReminder`, `TvSwitchCard`, `tv-popup`. Update the docs named for Phase 4.
- Add a contract test: a display page has no element that announces another channel's game.

### Phase 5 — List the games and honour a pick (Opus 5.6 / high)

**Done** (handoff `tv-channels-plan_PHASE_5_HANDOFF.md`). Two differences from the steps below: the channel has its own reader,
`readCrowdSourcedChannel`, instead of options on `readCrowdSourcedTv`; and `pickedId` is always the game on screen (C21).

**Migration** (`supabase migration new crowd_sourced_tv_pick`): a **new** function, leaving `crowd_sourced_tv` alone so the
live site and Auto are untouched:

`crowd_sourced_tv_pick(p_venue_id text, p_away_ms integer, p_final_ms integer, p_nights boolean, p_game_id uuid, p_pick_away_ms integer) returns jsonb`

- Starts from `crowd_sourced_tv(...)`'s answer, so first come, first served stays written once. If a night is on, return it
  with no games.
- Adds `games`: at this venue, `show_on_tv`, not a night's game, not ended, with a live seat heard from within `p_away_ms`
  (`p_pick_away_ms` for the picked one). In play or lobby. Order `created_at, id`, so a lobby that starts doesn't move.
  Limit 8. Each: id, phase, the state's `teamNames`, and seats as `{team, name}`. **Never** the join code, channel keys,
  content or user ids.
- With `p_game_id`: replaces `game` / `lobby` with the picked one when it is at **this venue**, `show_on_tv`, not a night's
  game, and either in play or a lobby (heard from within `p_pick_away_ms`), or finished within `p_final_ms`.
- Rematch (C8): if the picked game finished within `p_final_ms`, find the oldest not-ended game here with
  `created_at >= ended_at` and a live seat whose `user_id` is also in the finished game. If started, it becomes `game`; if a
  lobby, it goes beside the result as `lobby`, and `tvFrom` already gives the winner its 20 s first (D14).
- `stable`, `security definer`, `set search_path = public`; `revoke all … from public, anon, authenticated` and
  `grant execute … to service_role`. Undo: `drop function`.

**Server:** `lib/tvGroupGames.ts` as above. `readCrowdSourcedTv(venueId, { gameId, list })` calls the new function only for
the Crowd Sourced channel; Auto keeps `readTv`. Team names come from `teamLabel` / `teamNameOf`, the same filtered names the
TV already shows. `shownId` is the game in the answer. `pickedId` is the pick if honoured, the rematch's id if followed,
else null.

**State API:** `&game=<uuid>`, used only on a group game's channel. Anything that isn't a UUID is ignored, as is a game from
another bar. An idle answer is cached 15 s per URL, which is fine. `venueScreenStateUrl` gains `game`.

**Security:** the endpoint is public. It already shows player names for the game on the TV; this extends that to the other
"Show on TV" games at the same bar. A game hidden by its host must never appear, by list or by id. Test it.

**Contract test** `tests/tv-group-games-contract.test.ts`: every `TV_GROUP_GAME_VIEWS` entry is a channel and has a server
list; the menu and arrow files never name a specific game. Add a CLAUDE.md "Feature rules" row pointing at this plan's
Standing rules.

**Test on local Postgres, not production:** two games plus a lobby; picks of a hidden game, another bar's game and a night's
game; rematch with one shared player and with none; silence at 46 s and 121 s; a finished game at 59 s and 61 s. Then apply
to production under CLAUDE.md §Database changes, and check it there with a read only.

Add fixtures: `?mode=crowd-sourced-games` (two games and a lobby, with `groupGames`) for Phases 6 and 7.

### Phase 6 — Menu tile, list and pick (Opus 5.6 / high)

**Done** (handoff `tv-channels-plan_PHASE_6_HANDOFF.md`). Frame 5 needed no new code: Phase 3 already holds that slide.

Build frames 1–3 and 5 as approved.

- **Focus:** `moveTvMenuFocus` assumes one row; rework it for the approved layout. Change venue and Reload positions derive
  from `TV_VIEWS.length`, so check both. Focus stays in `TvMenuFocusStore`: a press re-renders only `TvMenu`
  (`tests/tv-menu-smoothness.test.ts`).
- **Opening the list:** pressing the middle button on Crowd Sourced opens the list when there are 2+ games. The games come
  from the preload that ran while the focus rested there, or from the state on screen if the TV is already on that channel
  (the preloader skips the current channel). If neither has arrived, go straight to the channel; Left / Right and the bar
  cover it. Never make a press wait.
- **In the list:** Up / Down move, the middle button picks, Back returns to the tiles. Focus starts on the game showing. If a
  game ends while the list is open, drop its row and keep the focus on the same game, not the same position. At one game or
  none, close the list and show the channel.
- **The pick:** `{ view, gameId }` saved on the TV (localStorage; missing or broken storage reads as no pick), cleared when
  another channel or venue is chosen. The poll sends `game=`. After each answer the client saves the server's `pickedId`,
  which is how it follows a rematch or lets a pick go. **Adopting `pickedId` must not restart the poll loop or fade the
  screen**; only a person's pick does.
- **Fade:** a pick of another game uses the existing 250 ms layer fade. `pickSwapKey` must include the game id.
- **Live connection:** `useCrowdSourcedTvChannel` follows the state's channel, so it moves with the game. Test that a late
  message from the old game is dropped (`applyVenueScreenCrowdSourcedMessage` already checks the id).

### Phase 7 — Left / Right and the bar (Sonnet 5.6 / high)

Build frame 4 as approved.

- In `useTvMenu`'s key handler, with the menu and Change venue closed, on a group game's channel with 2+ games: Left / Right
  pick the previous / next game, wrapping round. Everything else opens the menu (C11). Ignore held-key repeats.
- Presses can outrun answers: step from the last game **asked for**, not the one on screen. The bar shows the new game's
  names at once; the game fades in when its answer lands. Several quick presses must load only the last one (the poll effect
  already aborts the request it replaces).
- If the game on screen has finished, it isn't in the list: Right goes to the first game, Left to the last, and the bar shows
  no "Game x of y" for it.
- The bar runs through `useFxMoment` keys, so a poll never replays it, and it respects reduced motion.

**Check in a browser** from a scratchpad clone with no `.env.local` and mocked routes, `?tvtest=1` (keyboard as remote):
flip through 3 games, end one, follow a rematch, pick from the list, reload.

### Phase 8 — Code review (Opus 5.6 / high)

`/code-review high` over the branch. Look hardest at: Auto unchanged; hidden games never leaking; the pick surviving polls
and never sticking to a dead game; the night marker; focus when the list changes under it. Findings become 8.x phases here
(CLAUDE.md "Code review findings become remedial phases").

**Done 2026-12-25** (handoff `tv-channels-plan_PHASE_8_HANDOFF.md`). F1–F6 were each reproduced with a throwaway test. Nothing
here is live, so nothing is urgent.

| # | Finding | Where | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | After a switch to another game, the next poll waits 10 s instead of 2 s. The wait is chosen before React has moved the live connection, so the old game's "connected" counts for the new one. | `components/venue-screen/VenueScreenClient.tsx:679` | Pre-existing (a rematch or next game reached by a poll); Left / Right make it common | Medium | Two games on, Right pressed. A move lands in game B before the TV has joined B's channel, so that message is missed: the TV shows the old turn and clock for up to 10 s, or until B's next move. | Count a connection only for the channel of the game just received | 8.1 |
| F2 | Leaving the Crowd Sourced channel can flash the bar and shrink the old game | `VenueScreenClient.tsx:734` (`barMoment`) | Introduced (Phase 7) | Medium | Two games on. Menu → Leaderboard pressed before its preload answers: the bar slides in over the old game, then both vanish. On a slow connection it stays up to 4 s. | No bar moment unless the TV is set to a group game's channel | 8.2 |
| F3 | When one of two groups finishes, the TV can't be switched to the other for up to 60 s, and a list open at that moment closes | `components/venue-screen/useTvMenu.ts:124`, `:152`, `:245` | Introduced (Phases 6, 7) | Medium | A and B play, A is on the TV, A finishes. The answer is `games: [B]`, `shownId: A`. Right opens the menu; picking Crowd Sourced there only closes it. The TV stays on A's result until its 60 s end. | One listed game is enough to switch to when it isn't the one on screen | 8.2 |
| F4 | Picking the already picked game from the list shows no bar, against C24 | `useTvMenu.ts:225` (`pick`) | Introduced (Phase 7) | Low | Flip to B, open the list, pick B: the menu closes and nothing confirms it | A pick from the list always counts as a pick | 8.2 |
| F5 | With game nights on, a channel with nothing to show falls back to Auto and shows the night, then loses it to Live Trivia | `lib/venueScreen.ts:992` | Introduced (Phase 3) | Low; can't happen today (nights are off) | TV on Prizes at a bar with no prizes shows a night in play; 15 minutes before a scheduled game it goes to the pre-game, while a TV on Auto keeps the night (D140) | Not built. Decide when game nights go on ("Open questions") | none |
| F6 | A failed read puts code on the bar's TV | `app/api/venue-screen/state/route.ts:58`; the Crowd Sourced channel reaches it from `lib/venueScreen.ts:999` | Pre-existing route; newly reachable (Phase 3) | Low | One `crowd_sourced_tv_pick` call fails: the amber banner reads "crowd_sourced_tv_pick" until the next good poll | The route answers with plain text and logs the real error | 8.1 |
| F7 | One standing rule still says a night in play takes "Auto and picked screens" | `docs/live-trivia-pregame-and-display-cleanup-plan.md:274` (§7) | Introduced (Phase 3 missed it) | Low | An agent follows it and makes a night take over Leaderboard again, breaking C2 | Match C13; say the order is Auto's | 8.1 |
| F8 | `groupGameOnScreen` is a function declaration (CLAUDE.md: arrow functions) | `VenueScreenClient.tsx:415` | Nit | Nit | None at run time | Arrow function, while 8.2 is in that file | 8.2 |
| F9 | After a switch the TV can lose its live connection and not get it back | `components/crowd-sourced/usePrivateChannel.ts:39` (`open`) | Pre-existing; Left / Right make it common. Found in 8.1's browser check | Medium | Two games on, Right pressed. Leaving A's channel leaves the client with none, so it starts closing its socket; B is asked for during that close, and the library ignores it without an error. The TV polls every 2 s (about 1,800 requests an hour instead of 360) until another switch or a reload. | Wait for the close to finish before opening | 8.1.1, done |
| F10 | A browser's own error text can reach the TV | `getRefreshErrorMessage` in `VenueScreenClient.tsx`; `requestVenueScreenState` in `lib/tvScreenPreload.ts` | Pre-existing. Found by reading in 8.1, not reproduced | Low | The host answers with an HTML error page, or the network drops: the banner shows the parser's or fetch's own message | Only the display's two plain sentences ever show | 8.2 |

**Checked and sound:** `auto-golden.json` is unedited and passes (C3). `crowd_sourced_tv_pick` checks bar, "Show on TV" and
game night on the pick, the rematch and the list; it carries no code, key, answer or user id beyond a shown lobby's code (its
QR), and only `service_role` may run it. A pick ends with its game, after 60 s of result or 121 s of silence. An answer asked
for before a pick never undoes it. The night marker is sent, and forgotten, only on Auto.

**Unverified, left to Phase 10:** how smoothly a Fire Stick scales the game while the bar is up, and sounds during quick flips.

### Phase 8.1 — Poll pace after a switch, error text, stale rule (Opus 5.6 / high)

**Done 2026-12-25** (handoff `tv-channels-plan_PHASE_8.1_HANDOFF.md`). No migration, no env var, no new UI.

1. **F1.** In the poll loop's `finally`, `snatchphraseConnected.current || crowdSourcedConnected.current` is read right after
   `setState`, before the channel hooks' effects have run, so it still speaks for the game that just left.
   - `useCrowdSourcedTvChannel` and `useSnatchphraseTvChannel` return a ref holding the **name of the connected channel**, or
     null, instead of a boolean. In both, going down or unmounting sets null.
   - The loop passes `realtimeConnected: true` only when that name equals the channel of the state just received:
     `venueScreenCrowdSourcedChannel(memory.state, …)` or `venueScreenSnatchphraseChannel(memory.state, …)`, never null = null.
   - So a switch polls at 2 s until the new channel is up, then every 10 s as now. Cost: about one more request per switch.
   - **Must fail first** (`tests/tv-which-game.test.ts`): mock `@/components/crowd-sourced/usePrivateChannel` so a channel
     reports connected 1.5 s after it is asked for. Mount on the channel, advance 30 s, make the next channel never connect,
     press Right, advance 2.5 s: expect 2 requests since the press (today 1; the second comes at 10 s). Also assert that once
     the new channel connects the pace is 10 s again, and that a poll which brings a rematch behaves the same.
2. **F6.** In the state route's `catch`: `console.error` the error, and answer 500 with "Unable to refresh venue screen. Keeping
   the last venue screen live." (the text the display already uses). That covers every failed read, not only this one. The
   rethrow in `getVenueScreenState` stays: it is what keeps the TV on its game.
   **Must fail first:** the route with `readCrowdSourcedChannel` throwing `new Error("crowd_sourced_tv_pick")` and
   `view=crowd-sourced` answers 500 without that name in the body.
3. **F7.** In `docs/live-trivia-pregame-and-display-cleanup-plan.md` §7, the order listed is Auto's; a night in play shows on
   Auto and on the Crowd Sourced channel (C13), and `keep=night` is Auto's. Point to this plan for set channels.

### Phase 8.1.1 — The live connection survives a switch (Opus 5.6 / high)

**Done 2026-12-25** (Andrew's OK the same day). No migration, no env var, no new UI. It lowers cost: without it, F1's "one more request per switch"
is really a poll every 2 s from then on.

1. **Cause** (`@supabase/realtime-js` 2.95.3). `removeChannel` calls `disconnect()` when no channel is left. The hook's cleanup
   removes A while B's `open()` is still waiting on `setAuth()`, so for that moment there is none. `connect()` returns silently
   while `isDisconnecting()`, and the channel's rejoin timer never opens a socket. Snatchphrase isn't affected, by reading:
   `subscribeSnatchphraseChannel` makes the new channel in the same tick.
2. **Fix**, in `open` of `components/crowd-sourced/usePrivateChannel.ts`, after `setAuth()` and before the `cancelled` check:
   `while (client.realtime.isDisconnecting()) await` a 50 ms wait. The library ends that state within 100 ms by its own timer.
   Tried in a scratch copy: B joined, polls at 0, 2 and 12 s after the press.
3. **Must fail first:** a jsdom test that renders the real hook with `@/lib/supabase` mocked as a real `createClient(...)` given
   a fake `realtime.transport` that answers joins. Switch the channel name: expect a join for B and `onStatus(true)`.
4. **Phones share this hook** (`useCrowdSourcedGame.ts`, `night/useNight.ts`). By reading they rarely hit F9: a finished game
   closes its channels well before a rematch opens new ones. Run every `crowd-sourced` test. The branch
   `feat/crowd-sourced-phone-clarity` hadn't touched this file on 2026-12-25; check again.

### Phase 8.2 — Remote fixes (Sonnet 5.6 / medium)

**Done 2026-12-25** (Andrew's OK the same day; handoff `tv-channels-plan_PHASE_8.2_HANDOFF.md`). All tests are in `tests/tv-which-game.test.ts`, and each failed before its fix.

1. **F2.** `barMoment` also needs `tvView && isTvGroupGameView(tvView)`. **Test:** on the channel with two games, past
   `FX_ARM_SETTLE_MS`, hold the server's answers (`held = []`), pick Leaderboard at once: `tv-game-bar` isn't shown and
   `tv-game-stage` isn't shrunk.
2. **F3.** One pure helper in `useTvMenu.ts`, used in place of the three `games.length < 2` checks: there is a choice when
   two or more games are listed, or one is and a different game is on screen (`onScreenId` not null and not its id).
   - From another channel `onScreenId` is null, so one game still opens the channel with no list (C7).
   - `flip` reads `onScreenId` from the same `gamesRef` answer. Once the other game is on screen, Right opens the menu again.
   - The bar keeps its own two-game rule: with one game left there is nothing to count, and the game itself fades in.
   - Add to C11: "A result on screen counts as a game to switch away from."
   - **Tests:** with `games = [B]`, `shownId: A`, Right asks for B with no menu; the channel's tile lists B; a list open on
     [A, B] when A finishes stays open with B in focus. "One game left: the list closes on the channel" still passes.
3. **F4.** `selectGame` always counts as a pick, even of the same game: raise `lastPick.count` without changing the stored pick.
   It costs one request, as picking the game on screen already does, and nothing fades. `flip` and `select` keep the early
   return. **Test:** flip to B, wait out the bar, pick B from the list: the bar shows.
4. **F8.** `groupGameOnScreen` as an arrow function, above its first use.
5. **F10.** `getRefreshErrorMessage` returns only its two plain sentences (timed out, or unable to refresh) and logs anything else
   with `console.error`. **Test:** the state API answers 504 with HTML: the banner has the plain sentence.

### Phase 9 — Ship (Sonnet 5.6 / medium)

1. Record the baseline first: state requests by `mode` and `view` for the last 7 days from the `countVenueScreenStateRequest`
   log lines (there is no Observability Plus). `docs/tv-remote-control-plan.md` Phase 12's cost compare was due 2026-12-21
   and has no handoff; do it from the same numbers, because this release changes what it measures.
2. Check that Phase 5's migration is on production.
3. Update `docs/tv-display-physical-device-checklist.md` §H3 and §H4 with Phase 10's steps.
4. Push, one PR, wait on CI once, merge. Then on production, reading only: `view=crowd-sourced` answers at a test bar, Auto
   answers as before, and `game=` with a random UUID is ignored.

**Baseline (2026-12-25, 20:07 UTC, before the merge).** `[tv-state]` lines, production, last 23 h: **none**. Runtime logs
are kept one day on this plan, so 7 days can't be read, and a day with no lines means no TV sent enough requests to log one
(Christmas). The last recorded rates are in `tv-remote-control-plan_PHASE_4_HANDOFF.md`: 2026-12-14, one idle TV, about
2.4 origin requests a minute, avgBytes 2,990–4,950. Phase 11 compares against that, by rate. The remote plan's Phase 12
compare has the same empty day, so it can't be done yet; do it with Phase 11.

### Phase 10 — Real-TV check (Andrew + agent, Sonnet 5.6 / medium)

On a Fire TV, then the core steps on Vega. Needs two groups; each game needs its own phones.

- [ ] Menu: all eight channels read clearly from across the room.
- [ ] Crowd Sourced channel, nobody playing: the QR starts a game and the TV shows its lobby.
- [ ] Two games on: the list tells them apart; picking the later one shows it.
- [ ] Left / Right flip between them; the bar covers nothing that matters.
- [ ] While the bar is up the shrunk game (crowd, spotlights) draws cleanly and moves smoothly; quick flips don't stutter
      or pile up sounds.
- [ ] The picked group plays a rematch: the TV stays with them. They leave: it goes to the other game.
- [ ] "Show on TV" off: that game is in neither the list nor the flip.
- [ ] TV on Leaderboard through a scheduled Live Trivia game: no pop-up, no countdown, no switch.
- [ ] TV on Auto: Live Trivia's countdown and game show by themselves.

### Phase 11 — Cost compare (Haiku 5.5 / low)

Compare requests and bytes by `mode` and `view` with Phase 9's baseline, one week after the merge. Report material
differences to Andrew and close the plan.

## Open questions

None block the build. Before game nights are switched on:

- Ask Andrew whether a night's tables should each be pickable (C13).
- Decide F5: whether a TV that shows the night only because its own channel is empty should keep it over Live Trivia, as Auto
  does. Recommended: no, and say so in C13. It is rare, and that TV wasn't set to show the night.

## Standing rules (from Phase 3 on)

- A TV on any channel except Auto never changes by itself (C2). Only Auto has an order of precedence between games.
- A channel with nothing on says so (`emptyChannel`, `docs/tv-live-game-polish-plan.md` Phase 7, which replaced the fall back to
  Auto). Only a channel whose read failed falls back to Auto: a failed read never says "nothing on". A new channel needs its
  line in `lib/tvEmptyChannel.ts`.
- The TV never announces another channel's game: no pop-up, corner countdown or title card (C4).
- Any game where several groups can play at one bar at once goes in `TV_GROUP_GAME_VIEWS` (`lib/tvGroupGames.ts`) and gets
  the list and Left / Right from the shared code. Never build a second switcher (C6).
- A new team game: add its channel to `TV_GROUP_GAME_VIEWS`, its list to `groupGames` in `getVenueScreenState`, and its screen
  (`tests/tv-group-games-contract.test.ts`).
- The server decides whether a pick still counts; the TV saves the `pickedId` it is given. A game with "Show on TV" off never
  leaves the server for the TV, by list or by id.
- Auto's answers stay pinned by `tests/fixtures/venue-screen/auto-golden.json`.
