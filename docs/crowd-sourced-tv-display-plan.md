# Crowd Sourced on the bar's TV — Display Plan

**Status (2026-12-14): Phase 0 done** (Phase 15's TV board merged with `main` on `feat/crowd-sourced-tv-display`, committed
locally, not pushed; [handoff](crowd-sourced-tv-display-plan_PHASE_0_HANDOFF.md)). **Phase 1 done** (mockups published
privately, https://claude.ai/artifact/4oJTqBjR5Gnq6yYoEUzxEm; awaiting Andrew's Keep/Change; [handoff](crowd-sourced-tv-display-plan_PHASE_1_HANDOFF.md)).
**Phase 2 done** (guess log and MVP in `tvView`, which the TV read now returns; committed locally, not pushed;
[handoff](crowd-sourced-tv-display-plan_PHASE_2_HANDOFF.md)). **Phase 7 done** (a scanned lobby QR survives sign-in; no app
banner on the game page, app offer on its result screen; idle "Play Crowd Sourced" slide; committed locally, not pushed;
[handoff](crowd-sourced-tv-display-plan_PHASE_7_HANDOFF.md)). **Phase 3 done** (lobbies on the TV, applied to production
2026-12-14; each change of a game sent on its own private TV channel; 10 s / 2 s poll; committed locally, not pushed; the
channel's listen policy **applied to production 2026-12-14** on Andrew's OK; [handoff](crowd-sourced-tv-display-plan_PHASE_3_HANDOFF.md)).
**Phase 4 done** (2026-12-14: the TV's lobby and round screens, mockups built as drawn, D13; committed locally, not pushed;
[handoff](crowd-sourced-tv-display-plan_PHASE_4_HANDOFF.md)). **Phase 5 done** (2026-12-14: halftime, Closing Time, winner /
tie / forfeit, MVP and best answer, rematch; D14; one database fix applied; committed locally, not pushed;
[handoff](crowd-sourced-tv-display-plan_PHASE_5_HANDOFF.md)). **Phase 6 done** (2026-12-14: four synthesized sounds on the TV,
"Game sounds" switch on Venue Display, off by default; its column **applied to production 2026-12-14**; committed locally, not
pushed; listen at https://claude.ai/artifact/68QU4jGdkNSUj2VNYuFcNo; D15; [handoff](crowd-sourced-tv-display-plan_PHASE_6_HANDOFF.md)).
**CR1 done** (2026-12-14: review of Phases 0–7; nothing secret on the TV, no open redirect, grants and the Phase 6 route
correct; two fix phases added, **CR1.1–CR1.2**; [handoff](crowd-sourced-tv-display-plan_PHASE_CR1_HANDOFF.md)).
**CR1.1 done** (2026-12-14: the TV's three QRs name the bar; a phone saved at another bar goes through the bar switch first;
D16; committed locally, not pushed; [handoff](crowd-sourced-tv-display-plan_PHASE_CR1.1_HANDOFF.md)).
Decisions D1–D16 below, plus D3a, D3b, D8a from Phase 3.
**CR1.2 done** (2026-12-14: "Game sounds" shows only where Crowd Sourced is on; its save route has real tests; committed
locally, not pushed; [handoff](crowd-sourced-tv-display-plan_PHASE_CR1.2_HANDOFF.md)).
**Ship** (2026-12-14: `main` with TV remote control merged in; one PR; [handoff](crowd-sourced-tv-display-plan_PHASE_SHIP_HANDOFF.md)).
Next: Phase 8, the real-TV rehearsal.
Parent plan: [crowd-sourced-plan.md](crowd-sourced-plan.md) (its "Phase 15 — TV board" is the starting point; its Standing rules
apply to every phase here).

---

## 1. Summary for Andrew

The bar's TV becomes the scoreboard for Crowd Sourced, so the whole room can follow a game: the teams forming in the lobby,
the question, every guess each team makes (misses crossed off, hits joining the crowd on stage), the pot, the scores, Closing
Time, and a big winner moment with the game's MVP. Then it invites both teams to run it back.

**What already exists:** a first version of the TV board was built on 2026-12-05 (Phase 15 of the game's plan) but **never
merged**. Its database change is already on production; its code sits on the unpushed branch `feat/crowd-sourced-tv`, nine
files behind `main`. It shows the question, the crowd of 100, both teams with their players and scores, whose turn it is,
halftime and a confetti result. This plan lands it first, then builds the rest on it.

**What's new:** the lobby on the TV with a join QR; each team's list of guesses; a proper miss moment and Swing moment;
the pot paying out into the score; Closing Time answers side by side; a winner celebration with MVP and best answer; a
rematch invite; an idle-screen "Play Crowd Sourced" slide; optional sound; and a live connection so the TV moves at the same
moment as the phones.

**Your question about the join QR.** What happens when someone scans the TV's lobby QR:
- **Has the app:** if the app's link handling is switched on, the phone camera opens the app straight into the lobby; inside
  the app, its own scanner already understands lobby QRs. Phase 7 checks this on a real phone.
- **No app:** they play in the phone's browser. Nothing makes them download the app first. The "get the app" banner is off
  today (no store links set); when it goes on it is a small dismissible banner, not a gate.
- **Recommended (built into Phase 7):** no app banner during a lobby or a game, so nothing slows a new player down. The app
  is offered on their phone's result screen, after the game, when they've just had fun.
- **A gap I found:** a first-timer who isn't signed in gets sent to sign in, and **the lobby code is lost**: after signing in
  they land on the venue's home page, not in the lobby. Phase 7 fixes that so a scan always ends in the lobby.

**Needs you:** approve the mockups (Phase 1); watch one rehearsal game on a real TV (Phase 8); decide whether sound is worth
keeping after hearing it (Phase 6). The game itself stays switched off for the public until its own launch (parent plan
Phase 12), so everything here can be built and tried on hidden venues first.

**Cost:** small, and the TV gets cheaper per game than the version already built (≈ 90 requests a game instead of ≈ 450).
Details in §7.

---

## 2. Decisions

| # | Decision | Source |
|---|---|---|
| D119–D124 | From the parent plan's Phase 15 (numbered D89–D94 on its branch; renumbered in Phase 0 because `main` had used D89–D118), unchanged: the TV gets the public view and names only, risqué questions shown; "Show on TV" is on unless the lobby's opener turns it off; order Live Trivia > pre-game's last 15 min > Crowd Sourced > Category Blitz > Snatchphrase > the rest; crowd moments through the display's effects gate; a game night shows standings, never one table. | Andrew, 2026-12-05 |
| D1 | **Lobby join QR replaces the "Get the app" QR** on the TV's lobby screen and rematch screen, in the same fixed corner, larger. Still one QR per screen. Amends the "one QR, the Get the app QR" rule (fire-tv plan, `lib/tvCarousel.ts`) for these two screens only. | Andrew, 2026-12-13 |
| D2 | **Misses show the words** under the team that guessed them, crossed off. Text goes through the existing filter (`shownText` in `lib/crowdSourced/view.ts`): a crude answer or a "no" no AI read shows as a dash, never as text. | Andrew, 2026-12-13 |
| D3 | **Live channel plus a slow poll**, like Snatchphrase (its D16): every change to a game that is on TV is also sent to the venue's TV channel; the TV polls every 10 s while the channel is up, every 2 s while it isn't. | Andrew, 2026-12-13 |
| D4 | **Extras in scope:** idle carousel "Play Crowd Sourced" slide; sound effects (off unless the partner turns them on); MVP and best answer on the final screen; rematch invite screen. | Andrew, 2026-12-13 |
| D5 | **Guesses never seen on the TV:** teammates' suggestions (team-private), the active player's typing, and any Closing Time answer before the reveal. | Plan (fairness; the other team can see the TV) |
| D6 | **The guess log lives only in the TV's payload**, not in the phones' public view, and holds the current round only. Phones pay nothing extra. Built in `view.ts` (`tvView`), which stays the only builder of what anyone may see. | Plan (cost, §7) |
| D7 | **MVP is a shout-out only**: the player whose answers scored the most crowd points in the game (hits plus Closing Time best answers, before multipliers; ties share it). It pays nothing and is never stored; points still move only in `pay_crowd_sourced_points`. | Plan (standing rule) |
| D8 | **A lobby on TV ranks below any game in play** (Crowd Sourced, Category Blitz, Snatchphrase) and above the pre-game's 60→15 min and the idle carousel. A lobby never takes the TV from people mid-round. Only a lobby with "Show on TV" on; the oldest open one; a stale lobby (10 min, `staleLobbyAfterMs`) drops off. | Plan; tell Andrew at Phase 3, change if he disagrees |
| D9 | **The lobby screen also explains the game** to the room: a three-step loop under the teams (few words, pictures first). Spectators who never played can follow from round 1. | Plan (Andrew: "understand what is happening") |
| D10 | **Sound** is a partner switch in the existing display settings, default off. Sounds are synthesized originals (parent plan §4: no buzzer or "ding" imitation). If the TV's browser blocks audio, the TV plays silently; it never shows a "tap to enable" prompt. | Plan, from D4 |
| D11 | **The idle invite slide** shows only where Crowd Sourced is open at that bar (`isCrowdSourcedOpenAt`: public, or a hidden venue in rehearsal; built in Phase 7 from the TV's existing read, no new request), carries its own QR to start a lobby, and hides the corner app QR while it shows (one QR per screen), like the "Get the app" slide. It sits before "Get the app", so where it shows the carousel is six slides, a 90 s loop (amends fire-tv D20's five / 75 s for those bars only). Not in the Try demo. | Plan, from D1/D4 |
| D12 | **Game nights' TV stays as Phase 15 built it** (standings). Nights are off (prize switch). Their waiting room on the TV is out of scope until nights go on. | Plan |
| D3a | **The TV channel is private, listen only**, not public as §6 first said: on a public Realtime channel any visitor can send, so anyone could put words on a bar's TV. A policy on `realtime.messages` (`crowd_sourced_tv_listen`, like the phones' `crowd_sourced_listen`) lets anon/authenticated listen to `crowd-sourced:tv:<24 chars>` and nobody but the server send. It carries only what the venue screen's read already shows anyone. It adds an RLS read rule, so it waited for Andrew's OK; **applied to production 2026-12-14** and checked with real clients (`scripts/test-crowd-sourced-channels.cjs`). | Plan (Phase 3); Andrew, 2026-12-14 |
| D3b | **One channel per game, not per venue**: `crowd-sourced:tv:<sha256(gameId) first 24 base64url>` (`tvChannelOf`), named in the TV's read. The TV hears only the game it shows, so it never sorts out other games' messages; the service needs no venue id at commit time. Never derived from the game's secret channel keys. | Plan (Phase 3) |
| D8a | **"Open lobby" on the TV = somebody in it was heard from in the last 45 s** (`seenWithinMs`, the window the phones' own open-games list uses), not the 10-minute `staleLobbyAfterMs`, which is when a deserted lobby gets closed. A lobby is looked for only while no game is in play; a finished game's result (60 s) comes before it. The read returns the lobby beside a finished game so Phase 5 can follow a rematch sooner by changing only `getCrowdSourcedTv`'s pick. | Plan (Phase 3) |
| D13 | **The Phase 1 mockups are built as drawn**, D8 included (a lobby waits its turn). Andrew gave the go-ahead for Phase 4 without Keep/Change answers; he may still change any screen. | Plan (Phase 4), Andrew to change if he disagrees |
| D15 | **Sound as built (Phase 6):** the switch is `venues.screen_sound_enabled` (default false), "Game sounds" on `/owner/display`, saved by `PATCH /api/owner/venues/sound`. The TV reads it in the venue read it already makes (no new request) and picks a change up on its next poll. Sounds are made in the browser (`lib/crowdSourced/synth.ts`), so nothing is downloaded (§7's 50–150 KB is now 0). Cues: hit and miss land with the guess card, the Swing once per board, the fanfare with the winner's headline (a tie too, a forfeit none). Every moment is claimed through the fx gate whether sound is on or not, so turning it on never plays a moment gone by. A TV that wants a tap stays silent for the page's life. Never on the dashboard thumbnail (`intro=0`). | Plan (Phase 6), Andrew to keep or drop after listening |
| D14 | **The end of a game on the TV:** the winner has the screen for 20 s (`CROWD_SOURCED_TV.celebrateMs`), then "Run it back?" until the result's 60 s are up. That QR opens the game's start screen: no rematch lobby (so no join code) exists until somebody taps Rematch. Once one is open the TV moves to it, with its code and join QR, and once a newer game starts the old result never returns. A tie reads "Both teams win". | Plan (Phase 5), Andrew to change if he disagrees |
| D16 | **A QR that names a bar (CR1.1):** the TV's lobby, idle-slide and "Run it back?" QRs carry `v=<venue id>` (the phones' lobby QR too). `/crowd-sourced` compares `v` with the bar saved on the phone (`getVenueId()`), not with the server's first read: at the old bar that read can fail before it answers (not open there in rehearsal, or the presence check), so nothing would hop. When they differ the page `location.replace`s to `/?v=<v>&cs=<code or play>` (replace, so Back from the bar list can't hop again); the join flow's bar switch and its location check decide the rest. `v` must look like a venue id (`^[A-Za-z0-9_-]{1,64}$`, as the in-app scanner checks; all 13 production ids fit on 2026-12-14) and grants nothing: codes still work only at the player's own bar. Signed out, `proxy.ts` adds the same `v` to its existing redirect. The app's own scanner on the code screen (`scanLobbyQr`) returns the bar too and hops the same way, with `location.assign` (Back returns to the game, which doesn't hop). | Plan (CR1.1) |

---

## 3. What exists (read before Phase 0)

- **Branch `feat/crowd-sourced-tv`**, one commit `8c6d2dd1` on top of the game-nights work (which is on `main`). Handoff:
  `git show feat/crowd-sourced-tv:docs/crowd-sourced-plan_PHASE_15_HANDOFF.md`. `main`'s copy of the parent plan marks
  Phase 15 "done" but the code is not on `main`.
- **Migration `20261205130000_crowd_sourced_tv.sql` is applied to production** (2026-12-05): `show_on_tv` column,
  `crowd_sourced_set_tv`, `crowd_sourced_tv(p_venue_id, p_away_ms, p_final_ms, p_nights)`. The file is also on `main` since commit `152fee72`, byte for byte.
- `git merge-tree main feat/crowd-sourced-tv` (2026-12-13) shows conflicts in: `app/api/crowd-sourced/games/[id]/action/route.ts`,
  `components/venue-screen/VenueScreenClient.tsx`, `lib/venueScreen.ts`, `lib/venueScreenBrand.ts`, `lib/venueScreenDebug.ts`,
  `lib/venueScreenTiming.ts`, `tests/venue-screen-reliability.test.ts`, `docs/crowd-sourced-plan.md`,
  `docs/live-trivia-pregame-and-display-cleanup-plan.md`. Since Phase 15, Category Blitz (fire-tv D44) and Snatchphrase
  (snatchphrase D9, D17) went on TVs, so the precedence must be re-merged by hand.
- **The public view** (`lib/crowdSourced/view.ts`, `PublicView`) has the latest `turnResult` / `swingResult` and
  `tipOffResult` only, no history of a round's guesses. `BoardPlay.revealed` (`lib/crowdSourced/types.ts`) records who found
  each hit (`seatId`, `team`), which is enough for the hits half of the log and for MVP; misses need a new log.
- Moments: every guess resolves through a phase (`tip_off_reveal`, `turn_result` 3 s, `swing_result` 4 s, `board_reveal` 6 s,
  `closing_reveal` 6 s), and `view.moment` changes once per phase, so each one is a TV moment keyed `cs:<gameId>:<moment>`.
- **Lobby join link:** `lobbyJoinUrl(code)` → `https://play.hightopchallenge.com/crowd-sourced?code=XXXX`
  (`lib/crowdSourced/lobby.ts`). Signed out, `proxy.ts` redirects to `/` and keeps only `v`, so `code` is dropped.
  The in-app scanner already parses lobby QRs (`parseLobbyQr`, `lib/nativeQrScan.ts`).
- **App banner:** `PlayerAppStoreBanner` (`components/native/AppStorePromotion.tsx`), off until
  `NEXT_PUBLIC_APP_STORE_LINKS_ENABLED` and both store URLs are set; paths it skips: `PLAYER_PROMOTION_PATH_PATTERN`.
- **Snatchphrase's TV channel** is the model for D3: `components/venue-screen/useSnatchphraseTvChannel.ts`,
  `lib/snatchphraseTransport.ts`, snatchphrase plan D16 (public channel, hashed name, already-public content only).

---

## 4. Phases

Models are Claude's. Branch for every phase: **`feat/crowd-sourced-tv-display`**, made in Phase 0 from `feat/crowd-sourced-tv`
merged with `main`. Commit after every phase, locally; push once per batch (CLAUDE.md §Batch pushes).

| Phase | What | Who | Model / effort | Why | Needs |
|---|---|---|---|---|---|
| 0 | Land Phase 15: new branch, merge `main`, resolve the nine conflicts, re-place Crowd Sourced in today's TV precedence, all tests green | Agent | Opus 5.5 / high | Shared display precedence (`selectVenueScreenState`) and an already-applied migration; a wrong merge breaks every bar's TV | Nothing |
| 1 | Animated mockups of every TV screen and moment at 1920×1080, for Andrew's OK (**done 2026-12-13**, awaiting his answers) | Agent, then Andrew | Opus 5.5 / high | The look and motion are the point of this plan and every later phase builds from them | Nothing (beside 0) |
| 2 | Engine and view: the round's guess log and MVP in a TV-only view (`tvView`) (**done 2026-12-13**) | Agent | Opus 5.5 / high | Shared engine and the hidden-answer boundary (`view.ts`) | 0 |
| 3 | Server: lobbies on the TV (migration replacing `crowd_sourced_tv`), the venue TV channel (D3), poll pace (**done 2026-12-13**; lobby read and channel policy applied 2026-12-14; [handoff](crowd-sourced-tv-display-plan_PHASE_3_HANDOFF.md)) | Agent | Opus 5.5 / high | Migration, a new public channel, display precedence | 0, 2 |
| 4 | TV screens A: lobby (teams forming, QR, how-to loop), round intro, Tip-Off, turns, hits, misses with guess rails, Swing, round reveal, pot paid (**done 2026-12-14**, [handoff](crowd-sourced-tv-display-plan_PHASE_4_HANDOFF.md)) | Agent | Sonnet 5.5 / high | Specified by Phase 1; high because the animations must hold frame rate on a Fire TV Stick under the fx rules | 1 approved, 3 |
| 5 | TV screens B: halftime, Closing Time and its reveal, winner / tie / forfeit, MVP and best answer, rematch invite (**done 2026-12-14**, [handoff](crowd-sourced-tv-display-plan_PHASE_5_HANDOFF.md)) | Agent | Sonnet 5.5 / high | Same as 4 | 4 |
| 6 | Sound: synthesized original cues, partner switch (default off), silent fallback | Agent | Opus 5.5 / medium | One small migration (a display setting) and the owner settings page; medium because the sounds and switch are small, top model because of the migration | 4 |
| 7 | Join path and idle invite: keep `?code=` through sign-in; no app banner during a lobby/game, app offer on the phone's result screen; idle "Play Crowd Sourced" slide (**done 2026-12-13**, [handoff](crowd-sourced-tv-display-plan_PHASE_7_HANDOFF.md)) | Agent | Opus 5.5 / high | Touches the sign-in redirect next to `proxy.ts`'s auth gate and the join flow's standing rules | 0 |
| CR1 | Code review of Phases 0–7 (**done 2026-12-14**, [handoff](crowd-sourced-tv-display-plan_PHASE_CR1_HANDOFF.md)) | Agent | Opus 5.5 / high | Public channel content, migration, auth redirect, shared display engine | 7 |
| CR1.1 | The TV's QRs name the bar: a signed-in player whose saved bar is another one still lands in this bar's lobby (F1) (**done 2026-12-14**, [handoff](crowd-sourced-tv-display-plan_PHASE_CR1.1_HANDOFF.md)) | Agent | Opus 5.5 / high | Touches `proxy.ts`'s redirect and the join flow's venue switch (geofence), under their standing rules | Andrew's OK (given 2026-12-14) |
| CR1.2 | "Game sounds" switch only where Crowd Sourced is on (F2); real tests for its save route (F3) (**done 2026-12-14**, [handoff](crowd-sourced-tv-display-plan_PHASE_CR1.2_HANDOFF.md)) | Agent | Sonnet 5.5 / medium | One UI gate and route tests, fully specified below | Andrew's OK (given 2026-12-14) |
| Ship | One PR for Phases 0–7 and CR1 fixes; CI once; merge; no migration left to apply (Phases 3, 5 and 6's are applied) | Agent | Sonnet 5.5 / low | The usual batch steps | CR1.1, CR1.2 done |
| 8 | Real-TV rehearsal: a full game on a hidden venue on a Fire TV Stick and a Display URL TV; frame rate, readability from 10 ft, QR scan from across the room, sound; Andrew watches | Andrew + agent | Sonnet 5.5 / medium | Checklist and small fixes | Ship (the TV loads the live site) |
| 9 | Two-week cost check after Crowd Sourced launches: TV requests and channel messages per game against §7 | Agent | Haiku 5.5 / low | Reads numbers, writes one paragraph | Parent plan Phase 12 launched + 14 days |

Phases 0 and 1 run side by side. Phase 7 needs only Phase 0 and can run beside 2–6.

---

## 5. The design

**Principles.** One focal point per moment. The crowd of 100 is the hero; everything else frames it. Few words, big type
(readable from 10 ft at 1080p: question ≥ 56 px, team and player names ≥ 32 px, guess rail ≥ 28 px; nothing under the
12 px floor). Team colours carry the story: left team, right team, always on the same side. Every moment has a
reduced-motion version and degrades `full → lite → off` (display standing rules). Originality rules (parent plan §4)
apply everywhere: no red X, no "strike", no flipping numbered tiles, no buzzer, no host.

**Layout during a round (16:9).** Top: the question, round `2 of 5` and its multiplier. Centre:
the crowd stage, answer slots as dim spotlights (4–7), found answers standing in their spotlight with label and points.
Left and right: each team's **dugout**: team mark and name, score, players (the active one lit), and under it that team's
**guess rail** for this round. Bottom centre: the pot, the three miss lights, the clock ring.

**Screens and moments** (Phase 1 mocks all of them; each moment is a `useFx` / `useFxMoment` key, never a poll tick):

| Screen / moment | What the room sees |
|---|---|
| Lobby | Two dugouts fill as people join: each name drops in with a bounce in team colour; a switch slides the name across. Join QR (D1; its code isn't shown, parent plan D127). Under it the three-step how-to loop (D9). "Ready" lights when both teams have a player. Starting: a 3-2-1 that fills the screen. |
| Round intro | The question slams in word by word; the hidden answers' spotlights flick on one by one. |
| Tip-Off | Split screen, both openers' names facing off, "locked" lights as each answers; both cards flip together; the winning card rises, its team's dugout glows: "Lime holds the round". |
| Turn | A spotlight sweeps to the active player's name; clock ring counts down; last 5 s edge glow (state cue, not a moment). |
| Hit | The answer card bursts up from the stage; people run into the spotlight (Phase 15's crowd engine); points count up and fly into the pot; the guess lands on the team's rail, lit. Clearing the round: all spotlights flare. |
| Miss | The guess card drops onto the team's rail and is crossed off with one stroke (D2); the crowd shrugs; one miss light snaps dark. Already-said: the card wobbles and fades, no light lost. |
| Swing | The whole stage tilts toward the other team; their dugout lights; banner "One answer for all 240". Then hit (they take the pot) or miss (holder keeps it). |
| Round reveal / pot paid | Remaining answers rise least to most popular; the pot pours into the winning team's score as a stream; the score odometers roll. |
| Halftime | A tug-of-war bar between the team colours, leader's side pulled; both rosters; "3 rounds to go". |
| Closing Time | A neon "Closing Time" sign flickers on. "Everybody answers": each player's lamp lights as they lock in (never their words). Reveal: both teams' answers side by side, each team's best answer lifted and ×2 counting into the score. |
| Winner | The winning colour floods the screen; team name slams in; roll call of the players; MVP card (D7); best answer of the game; confetti in team colours (Phase 15's burst). Tie: split screen, both colours, "Both teams win". Forfeit: "The Pink team left", short. |
| Rematch | After the result: "Run it back?" with the join QR (D1); when someone on a phone starts the rematch, the TV moves to its lobby. |
| Idle invite slide | In the carousel: a looping mini-crowd, "Play Crowd Sourced", QR that opens a new lobby (D11). |

**Sound (Phase 6, off by default):** a soft whoosh for a hit, a low muted thud for a miss, a rising tone for the Swing, a
short fanfare for the winner. All synthesized, under 2 s each, cached once per device.

**Suggestions beyond the ask (already folded in):** the how-to loop in the lobby (D9) so spectators understand; the TV as
a recruiting tool (lobby QR, rematch, idle slide); nothing secret ever on the TV (D5); the log only in the TV payload to keep
phones as they are (D6). **Not folded in, for later:** a "next game starting" chip on other games' screens when a lobby is
forming (would add to every display mode; worth it only if lobbies prove hard to fill).

---

## 6. Architecture

- **Engine (Phase 2, built):** `BoardPlay.log?: GuessEntry[]` — `{ seatId, team, kind: "tip_off" | "turn" | "swing", outcome:
  "hit" | "miss" | "timeout" | "repeat", text, unsafe?, unchecked?, answerId }`, written only by `logGuess` in `engine.ts`
  (from `finishTipOff`, `finishTurn` and the duplicate branch of `settle`); reset to `[]` by `startBoard`; optional so games
  in flight without it read as an empty log. `repeat` = an answer already on the stage that cost a retry, not a light; the
  third repeat is a `miss` (no answer id). A retry because the judge was down is not a guess and is not logged. A Tip-Off
  opener who didn't answer is a `timeout`. MVP needs a tally across rounds (the board is replaced each round), so each
  `Seat` carries `found?`: crowd points of answers it put on the stage, plus its team's best Closing Time answer when it
  gave it, before multipliers. A count, not an award: nothing reads it but `mvpOf`.
- **View (Phase 2, built):** `tvView(state)` in `lib/crowdSourced/view.ts`: `publicView` plus `log` (`ViewGuess`: text
  through `shownText`, `label` only for an answer on the stage, `points` for a hit) and `mvp` (`mvpOf`: `{ seatIds, points }`
  at `complete`, ties share, null when nobody found anything; also on a forfeit, the screen decides). `getCrowdSourcedTv`
  already returns it (moved forward from Phase 3: a one-line swap). Tests: `publicView` deep-equal with and without the new
  fields; the simulation scans `tvView` after every event for hidden labels and unjudged or unsafe words, and checks the MVP
  against its own count.
- **Server (Phase 3, built):** `20261214011217_crowd_sourced_tv_lobby.sql` replaces `crowd_sourced_tv` in place (same
  arguments, `service_role` only) and adds `lobby` beside `game` (D8a). `CrowdSourcedTvGame` gained `channel` (D3b) and
  `joinCode` (a lobby's code for the QR, D1; null once started). One builder, `tvGame` in `lib/crowdSourced/server/tv.ts`,
  makes both the read's game and the channel's message. The service's `tellEveryone` also calls `tellTv` (skipped when
  `show_on_tv` is off), awaited beside the phones' send; turning "Show on TV" off sends `{ kind: "off", gameId }`
  (`tellTvOff`). Event `TV_EVENT` ("tv"). Private channel with a listen-only policy,
  `20261214011219_crowd_sourced_tv_channel.sql` (D3a). Lobby joins and team switches are commits, so the lobby is live too.
  Creating a lobby is not a commit: an idle TV finds a new lobby on its next poll (idle 20 s, CDN-cached 15 s).
- **Display (Phases 3–5):** mode `crowd-sourced` in `lib/venueScreen.ts` (one place for precedence); lobby rank per D8
  (built: `crowdGame` before Category Blitz, `crowdLobby` after Snatchphrase and before the pre-game hour);
  `lib/venueScreenTiming.ts` poll 10 s with channel / 2 s without (built: `tvPollMs(tv, listening)`, `channelPollMs`);
  merge polls and broadcasts by `view.version` (built: `lib/venueScreenCrowdSourced.ts`, hook
  `components/venue-screen/useCrowdSourcedTvChannel.ts`; an "off" or abandoned message makes the TV poll at once);
  `components/venue-screen/CrowdSourcedTvScreen.tsx` routes to small per-screen files in
  `components/venue-screen/crowdSourced/`, loaded only through `next/dynamic`.
- **After the rounds (Phase 5, built):** pictures and plays in `lib/venueScreenCrowdSourcedFinale.ts`;
  `20261214130753_crowd_sourced_tv_rematch.sql` retires a finished game's result once a newer game has started (D14).
- **Join path (Phase 7):** carry the lobby code through sign-in by the existing return mechanism in the join flow
  (read `docs/join-flow-location-error-plan.md` Standing rules first; never change `proxy.ts`'s cookie gate default);
  add `/crowd-sourced` to the banner's skip list only while a lobby or game is open; app offer on the phone's result screen.

---

## 7. Cost

Estimates for a 15-minute, 10-player game with one TV (rechecked in Phase 5; nothing measured live yet). Phase 9 measures.

| Item | Phase 15 as built | This plan, without the channel | This plan |
|---|---|---|---|
| TV requests per game | ≈ 450 (2 s poll) | ≈ 450 | ≈ 95 (10 s safety poll) |
| Realtime messages per game | 0 | ≈ 270 (the server sends anyway) | ≈ 540 (≈ 270 sent + ≈ 270 delivered) |
| Per game, at list prices | ≈ $0.003 | ≈ $0.0035 | ≈ $0.002 |

- Supabase bills a broadcast once when sent and once per listener ($2.50 per million past 5 M a month included on Pro,
  shared with every game). Phase 3's figure counted one per change; it is two with a TV on.
- At 100 games a day with one TV each: ≤ ≈ $6 a month (≈ $1.80 Vercel requests, ≤ $4 messages), against ≤ ≈ $10
  without the channel. At 10 a day: under $1.
- A poll is assumed ≤ 50 ms CPU and ≈ 0.3 s. A message is 1–2.5 KB, so egress is ≈ 2 GB a month at 100 games a day.
- A game whose venue has no TV still sends its ≈ 270 messages; skipping them would need a "TV seen recently" read per
  change, which costs more than it saves at this scale.
- Server work per change: one more channel send, beside the phones'. Phones' broadcasts are unchanged (D6). Phase 5 adds
  no request. Idle invite slide: no request. Sound (Phase 6, as built): 0 bytes and no request (made in the browser; the
  switch rides the venue read the TV already makes).
- Today it costs nothing: the TV code isn't deployed and the game is off for the public.

---|---|---|
| TV requests per game | ≈ 450 (2 s poll) | ≈ 90 (10 s safety poll) + a few on reconnect |
| Realtime messages per game | 0 | ≈ 270 per listening TV (one per commit) |
| Server work per commit | — | one more channel send (a few ms, awaited) |
| Phones' broadcasts | unchanged | unchanged (log is TV-only, D6) |
| Idle TV | one tiny read ≈ 20 s, CDN-cached 15 s | same read, now also returns an open lobby; no new request |
| Idle invite slide, mockups | — | no request (static, flag read at build) |
| Sound | — | nothing: made in the browser, the switch rides the existing venue read (Phase 6) |

At 100 games a day with one TV each: ≈ 0.27 M TV requests a month instead of ≈ 1.35 M, plus ≈ 0.8 M Realtime messages
(well inside Supabase Pro's included 5 M). A game whose venue has no TV still sends its ≈ 270 channel messages to nobody;
skipping them would need a "TV seen recently" read per commit, which costs more than it saves at this scale.

---

## 8. Open questions for Andrew

1. D8 (a lobby never takes the TV from a game in play) is my call; say if a forming lobby should rank higher.
2. Keep sound or drop it? Listen at https://claude.ai/artifact/68QU4jGdkNSUj2VNYuFcNo (the exact TV code). A real TV is
   heard in Phase 8.
3. Phase 8: which hidden venue and TV to rehearse on, and when.

---

## 9. Phase details

Every phase: read `SYSTEM_CONTEXT.md`, this plan, the parent plan's Standing rules, the display plans' Standing rules
(`docs/venue-display-hype-and-intro-stinger-plan.md` §8, `docs/live-trivia-pregame-and-display-cleanup-plan.md` §7,
`docs/fire-tv-app-plan.md`) and the previous handoff. Keep copy minimal. Prove with `npm run test`, `npm run lint`,
`npx tsc --noEmit` (never alongside `npm run build`), and `npm run test:crowd-sourced-sql` when SQL changes. Commit
locally; write `docs/crowd-sourced-tv-display-plan_PHASE_<N>_HANDOFF.md`; update this status line. Browser-check from a
scratchpad clone with no `.env.local`, using `?mode=crowd-sourced&intro=0` fixtures (`lib/venueScreenDebug.ts`).

### Phase 0 — Land Phase 15
1. `git switch -c feat/crowd-sourced-tv-display feat/crowd-sourced-tv`, then `git merge main`. Commit this plan on it.
2. Resolve the nine conflicts (§3). Precedence must become: Live Trivia > pre-game's last 15 min > Crowd Sourced game >
   Category Blitz > Snatchphrase > pre-game 60→15 > Squares > Bracket > idle (check Snatchphrase's current place in
   `selectVenueScreenState` first and keep it relative to Category Blitz). Update the precedence line in
   `docs/live-trivia-pregame-and-display-cleanup-plan.md` §7 and `docs/fire-tv-app-plan.md`.
3. Keep `supabase/migrations/20261205130000_crowd_sourced_tv.sql` byte for byte (applied). `supabase migration list`
   must show it as applied, nothing pending from this branch.
4. Parent plan: fix its Phase 15 row to "built 2026-12-05, merged in this plan's batch" and point to this plan.
5. Tests: all suites, plus `tests/lib.venueScreen-crowd-sourced.test.ts` extended for Snatchphrase and Category Blitz order.
   Screenshot the two fixtures at 1920×1080.

### Phase 1 — Mockups (Andrew's OK)
One self-contained animated HTML page per screen of §5 (or one page with a screen picker), 1920×1080, real team colours
and theme from `lib/venueScreenBrand.ts` / `lib/crowdSourced/rules.ts` (`CROWD_SOURCED_TEAMS`), a realistic question from
the practice set (never a real survey question, D52), every moment playable with a button. Show the reduced-motion version
of each. Publish privately as an artifact and give Andrew the link; record his choices as D13+ here. No repo code.

### Phase 2 — Guess log and MVP
Test first: a reduce sequence (tip-off both miss, turn hit, two misses, a repeat, timeout, Swing hit) yields the log in
order; an unsafe miss shows `text: null`; `publicView` is deep-equal to before for the same state; `tvView` never contains
an unrevealed answer's label (fuzz over boards). Then `GuessEntry`, `tvView`, `mvpOf` (D7) with ties. Add `tvView` to the
allowed callers in `tests/crowd-sourced-server-contract.test.ts`. No migration (state is JSON).

### Phase 3 — Lobby on TV, TV channel, poll pace
Test first in PGlite: `crowd_sourced_tv` returns the oldest open lobby with `show_on_tv` when no game qualifies, never a
stale or hidden-venue lobby, never one with "Show on TV" off; grants unchanged (anon refused). Write the migration
(`supabase migration new crowd_sourced_tv_lobby`), the channel name helper and send, the display hook (copy the Snatchphrase
pattern), D8 precedence, timing. `getCrowdSourcedTv` already returns `tvView` (Phase 2); the channel must send that same
object. Apply per §Database changes (dry run lists only this file; the old function's callers on
`main` don't exist). Tell Andrew D8.

### Phase 4 — TV screens A
Build from the approved mockups: lobby, round intro, Tip-Off, turn, hit, miss and rails, Swing, round reveal, pot paid.
Every moment via `useFx` / `useFxMoment` keys `cs:<gameId>:<moment>`; nothing replays on reload or poll; reduced-motion
and tier fallbacks; one QR (D1) in the dock's corner on the lobby. Fixtures for every screen in `lib/venueScreenDebug.ts`.
Check frame rate with the fx watchdog in a throttled Chrome (6× CPU) as a Fire TV stand-in.

### Phase 5 — TV screens B
Halftime, Closing Time and reveal, winner / tie / forfeit, MVP and best answer, rematch invite (QR, then follow the new
lobby when the rematch opens it). Same rules and checks as Phase 4.

### Phase 6 — Sound
Synthesize the four cues (record how in the handoff; parent plan §4). Find where display settings live today
(`/owner` display page); add one boolean, default off, by a new migration with grants per the checklist. Play only through
the fx gate, once per moment; if `play()` rejects, stay silent for the session. Never on the dashboard preview iframe.

### Phase 7 — Join path and idle invite
Test first: a signed-out visit to `/crowd-sourced?code=BCDF` ends, after sign-in and location, at `/crowd-sourced?code=BCDF`
(cookies set before navigating, per CLAUDE.md Manual Testing); a code that isn't valid by `cleanCode` is dropped, never
echoed. Then the banner rule and the phone's result-screen app offer (copy minimal; only when the banner itself would show).
Idle slide in `lib/tvCarousel.ts` (D11), skipping itself when Crowd Sourced isn't reachable. Check Universal Links status on
a real phone (native plan §6) and record it.

### CR1 — Review
Review Phases 0–7 at high effort: channel payload equals what the TV shows and nothing more; `tvView` boundary; migration
grants; redirect can't be turned into an open redirect; precedence; fx keys; Phase 6's owner route (`PATCH
/api/owner/venues/sound`: owner auth and venue check before the write) and its sound gate. Findings become CR1.x phases
here (CLAUDE.md §Code review).

**Done 2026-12-14** (`git diff 6f38c102..2c0496ad`, 112 files; `npx tsc --noEmit`, `npm run lint` clean; `npm run test`
708 files passed, 1 skipped). Checked and sound, no finding:
- **Channel = read, nothing more.** One builder (`tvGame`, `lib/crowdSourced/server/tv.ts`) makes both the read's game and
  the channel's message, from `tvView` only. `tvView` = `publicView` + `log` + `mvp`; a log label only for an answer on the
  stage (`onStage`), text through `shownText` (unsafe, and unchecked "no", are null); a started game's code is null. Names
  are `users.username` in the read, the channel and the phones alike. Logged guesses are written after judging, never
  before the phones see the result; no suggestion, typing or Closing Time answer reaches the log.
- **Channel policy** (`20261214011219`): select only, broadcast only, `crowd-sourced:tv:` + 24 chars; no insert policy, so
  no browser can send. The name needs the game id, which only the TV read (open venues only) and the game's own players have.
- **Migrations:** `crowd_sourced_tv` (both replacements) stays `security definer`, `search_path` set, `service_role` only;
  the rematch rule's `not exists` is correct; `screen_sound_enabled` is a column on an existing table (grants unchanged).
- **Redirect:** `?cs=` is only a `cleanCode` result or `play`, and leads only to `/crowd-sourced`; `proxy.ts`'s gate is
  unchanged; every JoinFlow venue exit (incl. passkey enrolment's `venueTarget`) carries it. Not an open redirect.
- **Precedence** (`selectVenueScreenState`): matches D8/D121 and the doc comment; `wouldBeIdle` skips the carousel reads
  when a lobby is up; the Crowd Sourced read is skipped with Snatchphrase's gate; state responses for `crowd-sourced` are
  `no-store`.
- **fx keys:** every play is `cs:<gameId>:<moment>` (or `rematch`), sounds `cs:<gameId>:sound:…`, so none collide; the
  gate swallows what was on screen at load; turning sound on mid-game replays nothing (claimed whether on or not).
- **Phase 6 route:** `requireOwnerAuth` → body check → `auth.venueIds.includes(venueId)` → write, `no-store`; the
  update is scoped `.eq("id", venueId)`; the page reverts on failure. Sound never on `intro=0`; a TV that wants a tap stays
  silent.

| # | Finding | File:line | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | The TV's three QRs don't name the bar, and the game finds a code, and opens Play, only at the player's **saved** bar (`users.venue_id`) | `lib/crowdSourced/lobby.ts:10`; `components/venue-screen/TvCrowdSourcedSlide.tsx:30`; `components/venue-screen/crowdSourced/TvCsRematch.tsx:51`; `supabase/migrations/20261130132017_crowd_sourced_games.sql:307` (`crowd_sourced_find`) | Introduced (the TV QRs; the lookup is the parent plan's) | Medium | A regular who last played at bar A, still signed in, scans bar B's TV lobby QR: `proxy.ts` lets them straight through to `/crowd-sourced?code=…`, which looks at bar A: "No game with that code." The idle slide's and "Run it back?" QR open bar A's lobbies, and a game started there goes on bar A's TV. Phase 7 fixed only the signed-out path. | TV QRs carry `v=<venueId>`; `/crowd-sourced` with a `v` that isn't the player's bar goes through the existing bar switch `/?v=<v>&cs=<code or play>` (JoinFlow's geofence, then Venue Home forwards, Phase 7's path); signed out, `proxy.ts` keeps that `v` on its redirect | CR1.1 (done) |
| F2 | "Game sounds" shows to every partner, though nothing plays a sound until Crowd Sourced is on | `app/owner/display/page.tsx:232` | Introduced (Phase 6) | Low | After Ship, all partners see a switch on Venue Display that changes nothing anywhere and doesn't say what it is for | Show the card only when `isCrowdSourcedEnabled()`; Phase 8 sets the rehearsal venue's column directly | CR1.2 (done) |
| F3 | The sound route's only test is a source-text order check | `tests/venue-screen-crowd-sourced-sound.test.ts:307` | Nit (test coverage) | Low | A refactor that writes before the venue check in another way, or accepts `on: "yes"`, still passes | Route tests like `tests/api.owner.venues-location.test.ts`: 401, 400, 403, 500, 200 with the update scoped to that venue | CR1.2 (done) |
| F4 | `listOwnerVenues`'s 42703 fallback now drops display codes too if `screen_sound_enabled` is missing | `lib/ownerVenueList.ts:48` | Nit | — | Only if the column were dropped; it is applied on production | None: the handoff already says never drop the column while this code is live | — |
| F5 | The TV's clocks (`tvSecondsLeft`, `tvRunItBack`) mix the TV's clock with the server's, like the other display screens: a TV whose clock is fast cuts the turn clock and the winner's 20 s short; a slow one freezes the ring between messages | `lib/venueScreenCrowdSourcedRound.ts:481`, `lib/venueScreenCrowdSourcedFinale.ts:233` | Pre-existing pattern (plausible, unverified) | Low | A Display URL TV with a wrong clock | Look in Phase 8: note the TV's clock offset; fix only if a real TV is off by more than ~2 s | Phase 8 checklist |

### CR1.1 — The TV's QRs name the bar (F1)
Read first: this plan's Standing rules, `docs/join-flow-location-error-plan.md` Standing rules, the parent plan's Standing
rules, CLAUDE.md on `proxy.ts` (never change the cookie gate's default). Branch `feat/crowd-sourced-tv-display`.
1. **Tests first** (must fail before the fix), in `tests/crowd-sourced-join-return.test.ts`:
   - `lobbyJoinUrl(code, venueId)` → `https://play.hightopchallenge.com/crowd-sourced?code=BCDF&v=<venueId>`; the TV lobby,
     the idle slide and "Run it back?" all pass the venue (render or source test).
   - A pure helper in `lib/crowdSourced/joinReturn.ts`, e.g. `crowdSourcedVenueHop({ currentVenueId, v, code })`: returns
     `/?v=<v>&cs=<code|play>` when `v` is a valid venue id and differs from `currentVenueId`; null when equal or missing; a
     code that `cleanCode` rejects becomes `play`; `v` is checked with the same shape `proxy.ts` uses for venue ids and is
     URL-encoded.
   - `proxy.ts`, signed out, `/crowd-sourced?code=BCDF&v=<venueId>` → `/?v=<venueId>&cs=BCDF` (extend the Phase 7 test).
2. Fix: add the `venueId` argument to `lobbyJoinUrl` (the phones' own `LobbyCode` QR may pass it too: the lobby payload
   knows its bar); `CROWD_SOURCED_START_URL` becomes a function of the venue id; the TV already has `state.venue.id`.
3. `/crowd-sourced`: the page reads `v`; `CrowdSourcedScreens` (or the page) compares it with the bar the first read
   returns (`Lobbies.venueId`) and, when different, `window.location.assign`s the hop. Never trust `v` for anything else:
   the bar switch is JoinFlow's, with its geofence, unchanged.
4. Check `parseLobbyQr` (`lib/nativeQrScan.ts`) still reads a code from a URL that also has `v`.
5. Prove: `npm run test`, `npm run lint`, `npx tsc --noEmit`, `npm run test:god-mode-join`. Browser-check from a scratchpad
   clone (cookies for bar A, scan URL for bar B, mocked routes). No migration.

### CR1.2 — "Game sounds" only where it does something; its route's tests (F2, F3)
1. Tests first: `/owner/display` renders no "Game sounds" card when `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` is off (stub the
   env, or a source test that the card sits behind `isCrowdSourcedEnabled()`), and does when on.
2. New `tests/api.owner.venues-sound.test.ts`, modelled on `tests/api.owner.venues-location.test.ts` (mock
   `@/lib/requireOwnerAuth` and `@/lib/supabaseAdmin`): no session → 401 and no update; `on` not boolean or no `venueId`
   → 400; another owner's venue → 403 and no update; update error → 500 "Couldn't save. Try again."; success → 200
   `{ ok: true, on }` with `update({ screen_sound_enabled: on })` and `.eq("id", venueId)`.
3. Fix: wrap the card in `isCrowdSourcedEnabled()` (`lib/crowdSourced/flags.ts`, build-time). Phase 8 rehearses on a hidden
   venue with the public flag off, so it turns sound on there with one update of that venue's `screen_sound_enabled`
   (record it and its undo in Phase 8's handoff).
4. Prove with `npm run test`, `npm run lint`, `npx tsc --noEmit`. No migration.

### Phase 8 — Real-TV rehearsal
Hidden venue, `CROWD_SOURCED_REHEARSAL_ENABLED`, four phones, one Fire TV Stick (TV app) and one Display URL TV. Checklist:
every screen of §5 appears; moments land within 0.5 s of the phones; frame rate holds (fx tier stays `full` or `lite`);
names readable from 10 ft; join QR scans from 3 m, also from a phone signed in at another bar (CR1.1); sound on/off; reload
mid-game replays nothing; each TV's clock against the server's (CR1 F5: a turn clock or winner screen cut short). Fix
small things; record.

### Phase 9 — Cost check
Two weeks after launch: TV requests and channel messages per game from logs (no Observability Plus; use log counters),
against §7. One paragraph to Andrew.

---

## Standing rules (add as phases land)

- Nothing secret on the TV: no suggestions, no typing, no Closing Time answer before the reveal, no unrevealed answer (D5).
- The TV's game data comes only from `tvView` in `lib/crowdSourced/view.ts`; the TV channel carries exactly that payload.
- One QR per screen; the lobby and rematch screens' QR is the join QR (D1). Every other Crowd Sourced screen has the
  corner app QR (`docs/tv-live-game-polish-plan.md` G3, G4): in the bottom-right corner, except during a round, where it
  sits just left of the Walk-Ins' panel with its words above (`lib/venueScreenQr.ts`). Lay screens out around it
  (`scripts/verify-venue-screen-qr.mjs`).
- A lobby never takes the TV from a game in play (D8). Precedence lives only in `selectVenueScreenState`. A game night in
  play keeps an Auto TV even from Live Trivia (parent plan D140; `docs/tv-channels-plan.md` C13); that TV says it is showing one with `keep=night`, and
  remembers it across a reload or a menu pick only through `lib/tvNightKeep.ts` (pace plan CR1.3). The TV page's first
  render checks once for a night (pace plan CR1.4), never a poll that isn't keeping one.
- TV sound (D10, D15): off unless the venue's `screen_sound_enabled` is on; never on the dashboard thumbnail (`intro=0`);
  only through `useTvCsSound`, which claims every moment through the fx gate whether sound is on or not; made in the browser
  from `lib/crowdSourced/synth.ts`, never a sound file; a TV that won't play without a tap stays silent and never asks
  (`tests/venue-screen-crowd-sourced-sound.test.ts`). The TV never imports the phones' `components/crowd-sourced/fx/`.
- `/owner/display` shows "Game sounds" only when `isCrowdSourcedEnabled()`: nothing else on the TV makes a sound. A second
  game with sound widens that gate (`tests/app.owner-display-sound.test.ts`).
- MVP pays nothing and is never stored (D7): `mvpOf` works it out from each seat's `found` count on every read.
- The guess log is written only by `logGuess` (`engine.ts`) and reaches only the TV, through `tvView`; `publicView` and the
  phones' broadcasts never carry it (D6; `tests/lib.crowdSourced.engine.test.ts`, `tests/crowd-sourced-server-contract.test.ts`).
- A Crowd Sourced QR's return rides sign-in only as `?cs=` (a cleaned join code or `play`) through `lib/crowdSourced/joinReturn.ts`:
  proxy.ts adds it to its existing redirect (never changes the gate), every `JoinFlow` venue exit carries it, Venue Home
  forwards it (`ScanReturnFromUrl`, shared with Pick 'Em's `?go=` through `lib/scanReturn.ts`). It can lead only to `/crowd-sourced`; nothing typed is echoed (Phase 7).
- Every QR that opens Crowd Sourced at a bar names it (`lobbyJoinUrl(code, venueId)`, `crowdSourcedStartUrl(venueId)` in
  `lib/crowdSourced/lobby.ts`). A `v` on `/crowd-sourced` only ever hops through `/?v=` (`crowdSourcedVenueHop`), never
  grants a bar or a game (D16; `tests/crowd-sourced-join-return.test.ts`).
- No app banner on `/crowd-sourced` (`PLAYER_PROMOTION_PATH_PATTERN`); the app is offered on its result screen only, and only
  where a banner would show (`PlayerAppOffer`, `appOfferStore`).
- The TV channel is private and listen-only (D3a); the server sends with `tellTv` / `tellTvOff` in
  `lib/crowdSourced/server/tv.ts`, called only from `service.ts`. Its name comes from the game id (`tvChannelOf`), never from
  the game's own channel keys (`tests/crowd-sourced-tv.test.ts`, `tests/crowd-sourced-server-contract.test.ts`).
- A started game's join code never reaches the TV; a lobby's does, for its QR (D1).
- The TV's lobby and round play each moment once, claimed in `useTvCsPlay` as `cs:<gameId>:<moment>`; the settled picture
  (`tvShot`) must be right on its own, for reloads, reduced motion and fx `off`.
- No TV text under 28 px on these screens. Transitions that reduced motion must stop are classes, never inline styles.
- After the rounds (Phase 5): the finale's pictures and plays live in `lib/venueScreenCrowdSourcedFinale.ts`; the winner
  holds the TV for `CROWD_SOURCED_TV.celebrateMs`; a finished game never returns once a newer one has started (the TV
  read, `20261214130753_crowd_sourced_tv_rematch.sql`); only the lobby and "Run it back?" carry a join QR (D14).
