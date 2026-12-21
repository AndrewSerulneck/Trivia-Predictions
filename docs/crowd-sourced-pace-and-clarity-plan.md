# Crowd Sourced — pace, big clock, switched-off questions, and "Steal"

**Status (2026-12-21): all phases and CR1.1–CR1.4 done. Ship: `main` merged in (its tutorial and lobby work won the
overlaps, on Andrew's answers); PR #106, CI green, merged 2026-12-21. Left: the rehearsal game on a phone and a TV (Andrew).**
[Ship handoff](crowd-sourced-pace-and-clarity-plan_SHIP_HANDOFF.md). Migrations `20261220223430`, `20261220224803` and
`20261221031020` are applied to production.

Owner plan: [crowd-sourced-plan.md](crowd-sourced-plan.md). Read its **Standing rules** (§ "Standing rules") and §4
(originality) before any phase. TV code also follows [crowd-sourced-tv-display-plan.md](crowd-sourced-tv-display-plan.md).

## For Andrew

Your four asks, and what was found:

1. **Pace.** Every answer clock goes to 60 s (Tip-Off, turns, Steal, Closing Time). The full answer list stays up 20 s at
   the end of each round and 15 s after each Closing Time question. A typical game grows from about 18 to about 27
   minutes; if everyone used every second, the worst case is about 80 minutes (today about 40). A 3-team game night no
   longer fit its 90-minute limit, so **game nights now play until every team has played its games** (your call, D138;
   Phase 2b). The owner's calendar blocks 3 hours for a night, and a running night keeps the TV.
2. **Big clock.** A large countdown in the middle of the phone and the TV. You pick a look from mockups first (Phase 3),
   because on a phone the keyboard covers the lower half while someone types.
3. **Switched-off questions: not safe today.** The survey never asks them, but the game picks rounds from its own list,
   which nothing updates when a question is switched off. **8 of the 44 game rounds are questions switched off on
   Dec 18–19** (cs-112, cs-120, cs-123, cs-129, cs-137, cs-164, cs-184, cs-737). The game isn't public yet (its switch
   isn't on in production), so only rehearsal games could have shown them. Phase 1 fixes it so "off" means off in the
   survey and the game, and back on brings the round back.
4. **Clarity and "Steal".** "The Swing" becomes **"Steal"** on every screen (your call, D128, lifting that one word from
   the originality ban). Phase 5 writes one plain line for each moment of the game (who is answering, what is at stake,
   what happens next) for you to approve before it is built.

Added later the same day:

5. **See the teams before picking one.** Today a player who opens a game sees only figures on each side, not names,
   until they sit down (an early choice, D32). Phase 6 shows the names straight away, the same names the TV already
   shows. Needs a small database change.
6. **Tip-Off wording:** "The more popular answer plays" becomes "The player who gives the more popular answer plays
   first" (Phase 5b).
7. **Make the Steal obvious.** Every screen during the Steal says it: the team stealing sees that one right answer takes
   the round's points, the other team sees its points are at risk, the TV says the same, and the misses before it count
   down to it (Phase 5a/5b).

8. **Teams name themselves (D144).** The first player on a team is asked to name it; every screen then uses that
   name. Steal lines on a phone never name a team: they say "your team" and "the other team" (D143). The TV, which
   has no "your", uses the chosen names. Phases 7a, 7b (pick-up games) and 8 (game nights).

Nothing here needs you until Phase 3 (pick a clock look) and Phase 5a (approve the wording).

## Decisions (Andrew, 2026-12-20)

Numbered in the owner plan's series; Phase 1 copies these rows into its decision table.

| # | Decision |
|---|---|
| D128 | **"Steal" replaces "the Swing"** on every screen, tutorial card, TV and store text. "steal" leaves the §4 banned list; every other banned word stays. Internal ids (`swing`, `swing_result`, `swingResult`) keep their names, as Group Games did. Andrew chose this knowing it moves the game closer to the show; counsel may want to look before public launch |
| D129 | **Every answer clock is 60 s:** `tipOff`, `turn`, `swing`, `closing` |
| D130 | **Reveals stay up longer:** `boardReveal` 20 s, `closingReveal` 15 s |
| D131 | **A switched-off survey question is never a game round.** `crowd_survey_questions.ask = false` is the one switch, read when a game or night picks its rounds; switching it back on restores the round. A round whose question was deleted (D112) or never was a survey question still plays |
| D132 | **The clock is big and centred** on phone and TV (look chosen in Phase 3) |
| D133 | **A player who opens a game sees who is on each side before picking one.** Replaces D32's "before sitting down a side shows how many are on it, not who". Names only (the same ones the seated lobby and the TV show, D119), only to players the lobbies read already serves (this bar, presence-checked) |
| D136 | **Phone clock: look A** (large ring, number centred under the question; score bar loses its clock), chosen 2026-12-20 |
| D137 | **TV clock: look A** (large ring centred over the stage; bottom ring goes), chosen 2026-12-20 |
| D134 | **Tip-Off line:** "The more popular answer plays" → "The player who gives the more popular answer plays first" (Andrew's words, "player" confirmed), everywhere that line appears |
| D138 | **A game night plays until it's finished:** no time limit on starting the next round (replaces the 90-minute rule in the owner plan's D71). A night still ends when every team has played its games, when a team owed a game doesn't come back (`noShowMs`), or when everyone has gone (new: Phase 2b) |
| D139 | **The owner's calendar blocks 3 hours** for a Crowd Sourced night (was 90 min): no other game can be scheduled at that bar in that time. Owner sees "up to 3 hours" |
| D140 | **A running night keeps the TV** past its 3 hours: a game scheduled after it (e.g. Live Trivia) shows on the TV once the night ends. Phones work either way |
| D135 | **The Steal is spelled out at every step:** players are told before it (the misses count down to it), during it and after it (stolen or kept), on phone and TV. **Every Steal line says "points" and which team gets them.** The stealing team's line is Andrew's: **"One answer steals all [N] points for your team!"** |
| D141 | **A team alone waits an hour** for a second (`firstRoundWithinMinutes: 60`), then the night is called off as `no_show`; an evening with no night under way isn't offered after that. Andrew: "60 minutes is fine" |
| D143 | **A phone never names a team in the game's lines:** it says "your team" and "the other team" (Andrew: "Don't call them Walk-Ins. Just say the other team"). The TV, seen by both teams, uses each team's name |
| D144 | **The first player to join a team is asked to name it**, and every screen (phone, TV, Results) then shows that name. Pick-up games and game nights. Replaces "the team names come from a fixed list" (owner plan §5) and D74's fixed list for nights. Internal ids (`regulars`, `walk_ins`, night `t1`…) stay |
| D145 | **Decided (Andrew, 2026-12-20):** the box opens filled with today's name (Regulars / Walk-Ins; a night team's list name), so one tap keeps it; 1–16 characters; letters, numbers, spaces and `' & - !`; checked by the game's word list (`checkContent`) and the username blocklist (`checkUsernameStatic`), no AI call; not the same as the other team's name; only the player who named it can change it, until the game starts; it stays if they leave; a Rematch box opens filled with the team's last name; a name is erased with the game's other typed text a day after it ends (D30) |
| D142 | **`forfeitAfterMs` stays 75 s** (was 45 s; Phase 2). Andrew: "keep the 75 second forfeit" |

## Phases

| Phase | What | Model / effort | Why |
|---|---|---|---|
| 1 | Switched-off questions never reach a game (migration, build script, tests) | Opus 5.5 / high | Migration that redefines two live SQL functions on production |
| 2 | 60 s clocks, longer reveals, night-window check | Sonnet 5.5 / medium | Numbers in `rules.ts` plus the tests and TV timings that follow them |
| 2b | Nights play to the end (D138–D140): no round-start cut-off, an "everyone's gone" ending, 3-hour calendar block, night keeps the TV | Opus 5.5 / high | Shared night engine, the Prize sweep's safety net and the TV's one precedence rule; a mistake leaves nights open forever or pays Prizes wrong |
| 3 | Big-clock mockups, phone and TV, two looks each | Sonnet 5.5 / medium | Design-only HTML; Andrew picks |
| 4 | Build the chosen clock (phone + TV) | Sonnet 5.5 / medium | Well-specified UI once the look is chosen |
| 5a | Wording table: every moment, every screen, with "Steal" | Sonnet 5.5 / medium | Copy proposal for Andrew; doc only |
| 5b | Build the approved wording and the Steal rename; lift "steal" from §4 | Sonnet 5.5 / medium | Copy across `words.ts`, tutorial, TV; contract test edit |
| 7a | Team names, server: pick-up games (D144, D145) | Opus 5.5 / high | Shared engine event, free text players type that the TV shows, and a migration redefining the live `crowd_sourced_lobbies` again |
| 7b | Team names, screens: the naming box, and every place a team's name is drawn (phone + TV) | Sonnet 5.5 / medium | Well-specified UI once 7a's helper exists |
| 8 | Team names in game nights: first member names the night team; night games show night names (D144) | Opus 5.5 / high | Night state shape change, Prize winners on the partner Results page, TV night view |
| 6 | Names on each side before picking a team (D133) | Opus 5.5 / high | Migration that redefines a live security-definer function; reverses a privacy-shaped decision (D32) |
| CR1 | Whole-plan code review | Opus 5.5 / high | Reviews a migration and shared engine timings |
| CR1.1 | Team names: only letters the word lists can read (finding 1) | Sonnet 5.5 / medium | Two small pure functions and their tests, fully specified |
| CR1.2 | Switched-off questions stay published (finding 2) | Sonnet 5.5 / medium | One script filter and its test; no data change |
| CR1.3 | The TV remembers a game night on screen (finding 3) | Opus 5.5 / high | The TV state loop every screen shares, and D140's precedence |
| CR1.4 | A TV switched on late checks once for a game night (CR1.3 step 5) | Opus 5.5 / high | Same session as CR1.3, same read gate; one line, but on the TV page every screen loads |
| Ship | One PR, CI, merge; rehearsal game on a phone and a TV | Sonnet 5.5 / medium | Mechanical, with one real-device check |

Order: 1 → 2 → 2b; 3 (done) → 4; 5a can run any time after 1 (wait for Andrew) → 5b; 6 can run any time after 1.
Team names: cherry-pick Phase 6 first (7a redefines the same `crowd_sourced_lobbies`) → 7a → 7b → 8. 5b's TV lines read
team names through 7a's one helper, so do 7a before the rest of 5b, or have 5b use `teamName` and let 7b switch it.
CR1 reviews everything through Phase 8; its fixes CR1.1–CR1.4 come before Ship.
All on one branch, one PR at
Ship (CLAUDE.md "Batch pushes"). Phase 1's migration is applied to production in Phase 1 (CLAUDE.md "Database changes");
it works with the live code because function signatures don't change.

**Cost.** No new cron, poll or paid call. Phase 2b: a 3-team night may run ~2 h instead of stopping at 90 min, so its
TV polls (every 2 s) and phone heartbeats (every 20 s) run longer: ~+900 TV polls and ~+90 heartbeats per phone on such a
night. The Prize sweep re-ticks a night still being played 3.5 h after its start once per 5-minute run (one small read and
write); that's rare. Longer games mean more of the existing requests per game: the TV polls every 2 s
during a game (`CROWD_SOURCED_TV.pollMs`), so a typical game goes from ~540 to ~810 TV polls (+~50%); phones heartbeat
every 20 s (`HEARTBEAT_MS`), +~27 per phone per game. The game isn't public, so today's real cost change is near zero; at
launch it scales with games played. Phase 1 adds one indexed lookup per game start. Phase 6 adds up to 10 names per open
game to the open-games read the phone already makes every 15 s (a few hundred bytes), plus one extra read when a player
opens a game; it does **not** poll faster on the pick screen (that would triple those reads while someone decides).
Phases 7a/8 (team names): one extra write per team per game (the name), through the existing action route; up to two
short names more per game in the open-games read and the TV view; word lists only, no AI call. Near zero.

## Phase details

### Phase 1 — Switched-off questions never reach a game (D131)

Goal: `ask = false` keeps a question out of every new game and night, at once, without a rebuild. Out of scope: the
admin page's look; the survey path (already correct, see below).

Facts found in planning (2026-12-20, read-only on production):
- Survey path is already safe: the picker reads only `where q.ask` (`20261211163736_crowd_survey_questions.sql` ~line
  1086) and `crowd_survey_answer` refuses an off question (~line 1221).
- The game's pool is `crowd_sourced_boards where active`, read in two SQL functions, each defined once:
  `crowd_sourced_start_data(p_game_id uuid, p_days integer)` (`20261130132017_crowd_sourced_games.sql` line 326, pool at
  ~354) and `crowd_sourced_night_boards(p_night_id uuid, p_tables jsonb, p_days integer)`
  (`20261201150000_crowd_sourced_nights.sql` line 257, pool at ~285). Nothing links them to `crowd_survey_questions.ask`.
- 44 active boards; 193 questions off; 8 overlap (listed above). All 8 were switched off by "marc" on 2026-12-18/19 and
  have 11–15 survey answers each.
- `lib/crowdSourced/server/admin.ts:23` counts "rounds ready" from active boards: it must use the same rule.
- The build (`scripts/crowd-sourced-build-boards.cjs`, `buildBoards(sheet.rows, …)`) builds from every sheet row,
  `ask = no` included; only the survey answers it adds are limited to asked questions (`withSurvey`).
- `data/crowd-sourced/boards.json` is untracked in git on this machine. Don't commit or delete it; ask Andrew if it matters.

Steps:
1. Branch `feat/crowd-sourced-pace-clarity` exists with this plan. Copy D128–D135 into the owner plan's decision table.
2. Write the failing test first: a contract test that reads both functions' latest definitions and fails unless each pool
   excludes boards whose id has a `crowd_survey_questions` row with `ask = false`. Also a SQL test in the style of
   `scripts/test-crowd-survey-sql.cjs` if that harness can load both functions.
3. New migration (`supabase migration new crowd_sourced_rounds_skip_off_questions`): `create or replace` both functions
   copied exactly from their current definitions, with the pool's `where b.active` becoming
   `where b.active and not exists (select 1 from crowd_survey_questions q where q.id = b.id and not q.ask)`. Keep each
   function's grants/revokes as they are (`tests/security-definer-execute-contract.test.ts`). A view or helper function is
   fine if it's simpler, provided it's granted to `service_role` only.
4. `admin.ts` "rounds ready": exclude the same boards (one `.in()` read of off ids among the board ids, or an RPC).
5. Build script: leave `ask = no` rows out of `buildBoards` input so `boards.json` and the import agree with the game. Run
   `npm run crowd-sourced:build` before and after; the only differences must be the off ids. Never `--write` or
   `--import` without Andrew (the script's own rule).
6. Apply: `supabase migration list` and `supabase db push --dry-run` show only this file; `supabase db push`. Then, read
   only: call `crowd_sourced_start_data` logic's pool query by hand (or a dry select) and confirm 36 boards, none of the 8.
7. `npm run test`, `npm run lint`, `npx tsc --noEmit`. Commit. Handoff.

### Phase 2 — 60 s clocks and longer reveals (D129, D130)

Goal: the new times everywhere they are used. Out of scope: the clock's look (Phase 4), wording (Phase 5).

1. `lib/crowdSourced/rules.ts` `ms`: `tipOff`, `turn`, `swing`, `closing` → `seconds(60)`; `boardReveal` → `seconds(20)`;
   `closingReveal` → `seconds(15)`. Update the pinned numbers in `tests/crowd-sourced-originality-contract.test.ts`
   ("the rules are the plan's") and the owner plan's §5 to match.
2. Follow the numbers: `npx vitest run tests/*crowd* tests/venue-screen-crowd-sourced*`. Expect engine tests that wait a
   turn, TV plays timed inside a reveal (`lib/venueScreenCrowdSourcedRound.ts`, `lib/venueScreenCrowdSourcedFinale.ts`,
   `tests/venue-screen-crowd-sourced-finale.test.ts:151`), phone plays (`components/crowd-sourced/fx/plays.ts`) and
   `lib/venueScreenDebug.ts` fixtures. Lengthen a play only if it now ends far too early to read well; never past its phase.
3. Check the reveal shows the answers nobody found, distinct from the found ones, on phone and TV (that's why Andrew wants
   it longer). If it doesn't, stop and tell Andrew; that's new design, not this phase.
4. Presence: a player typing for 60 s still heartbeats every 20 s (`lib/crowdSourced/live.ts`), so `awayAfterMs` (45 s)
   is fine. Confirm with one engine test: a seat that heartbeats but submits at 55 s isn't marked away.
5. **Night window:** measure game length with the engine (typical: answers at ~25 s; worst: every clock runs out) and
   check a 3-team night still fits `CROWD_SOURCED_NIGHT.windowMinutes` (90) and `overdueMinutes`. If it doesn't, **stop
   and ask Andrew** (nights carry Prizes); don't change the window yourself.
6. Tutorial/how-to text that names seconds, if any: update from `rules.ts`, never a typed number.
7. Tests, lint, typecheck. Commit. Handoff.

### Phase 2b — Nights play to the end (D138–D140)

**As built (2026-12-20, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_2b_HANDOFF.md)):** as the steps below, with
three differences. (1) The "everyone's gone" ending (`quietEndMs`, 15 min) applies **between rounds only**; a night still
waiting is covered by the 60-minute rule instead, so phones pocketed before the start can't end it early. (2) The
60-minute rule doesn't call off a night whose two teams are there and whose round is settling or held. (3) After that hour,
an evening with no night under way isn't offered to newcomers (`nightFor`), so nobody sits in a night that ends at once.
The TV (step 6) reads Crowd Sourced under Live Trivia only when it is already showing a night in play (`keep=night` on its
poll): no extra reads anywhere else.

Goal: a game night never stops starting rounds because of the clock; it ends only when it's done, when a team owed a game
doesn't come back, or when everyone has gone. Owner plan: [crowd-sourced-plan.md](crowd-sourced-plan.md) §9, D70–D77.

**What the 90 minutes does today (all must keep working):**
- `lib/crowdSourced/nights/night.ts` `betweenRounds`: `nowMs >= state.endsAt` ends the night between rounds, and in
  `waiting` (one team waiting alone ends at 90 min as `no_show`). `holdFor` won't hold past `endsAt`. A game in play is
  never cut off (D71 already).
- **The safety net for abandoned nights.** The Prize cron (`settleDueNights` in `lib/crowdSourced/server/nights.ts`,
  via `lib/nightPrizeAwards.ts`) ticks nights whose `ends_at` is 30 min past (`crowd_sourced_nights_due`,
  `overdueMinutes`), with no phone. With nobody there, **only the `endsAt` check ends them**: `missingSince` restarts its
  count whenever no phone asked for `noShowMs + awayAfterMs` (165 s), and the sweep asks every 5 min, so `noShowMs` never
  fires. Removing the time check alone would leave every abandoned night open forever and its Prize never paid. This is
  the main trap of this phase.
- `ends_at` is stored per night (`crowd_sourced_night_open`) and derived from the schedule's `window_minutes`
  (`lib/crowdSourced/server/schedules.ts:53` writes `NIGHT.windowMinutes`); `calendar.ts` offers a night until `endsAt`;
  the owner overlap guard (`lib/ownerSchedule.ts` `schedulesCollide`) and the owner form ("up to 90 min",
  `lib/ownerScheduleForm.ts` `durationMinutesFor`, `lengthLabel`) read it; Prize retirement (`RETIRE_AFTER_MS`) counts
  from it.
- Production has **0** `crowd_sourced_schedules` and **0** `crowd_sourced_nights` rows (read 2026-12-20), so no stored
  window needs changing. Check again before building; if rows exist, stop and plan a data change (top model).

**Steps:**
1. `rules.ts`: `windowMinutes` 90 → 180 and rename its comment: it is now **the calendar block** (D139), not a cut-off.
   Add `quietEndMs` (proposed 15 min): a night nobody in it has been heard from for this long ends (D138).
2. `night.ts`: remove the `endsAt` cut-off from `betweenRounds` for a night that has played a round; drop `endsAt` from
   `holdFor` (the hold is once a round, so it stays bounded). Add the "everyone's gone" ending: between rounds or while
   waiting, if no member has been seen within `quietEndMs`, `finish(state, facts, "played")` (`no_show` if no game was
   played, as `finish` already does). Use the facts the engine already has (`seenWithin`); no new read.
3. **Waiting alone** (open question 1 below): today a lone team waits up to 90 min. Without a rule it would wait 3 h.
   Default unless Andrew says otherwise: the first round must start within 60 min of the scheduled start, or the night
   ends as `no_show`. Constant `firstRoundWithinMinutes: 60`. This is not a limit on a night that has started.
4. The sweep needs no change: it still lists nights 30 min past `ends_at` (now start + 3 h 30) and ticks them; an
   abandoned night ends by step 2. Confirm a night still being played at that point is left alone and isn't logged as
   failed (`settleDueNights` counts only `phase === "over"` as settled; a running night is neither settled nor failed).
   Note: an abandoned night's Prize is now paid up to ~2 h later than before (at the sweep), unless a phone ends it.
5. Prize retirement (`lib/nightPrizeAwards.ts`, F24): retires only a night that is "over and checked", so a night running
   past `ends_at` keeps its Prize. Prove it with a test, don't assume.
6. **TV (D140):** in `selectVenueScreenState` (`lib/venueScreen.ts`, the one precedence home; read
   `docs/live-trivia-pregame-and-display-cleanup-plan.md` Standing rules first), a Crowd Sourced **game night in
   play** (not a pick-up game, not a lobby) goes above Live Trivia and the pre-game's last 15 minutes. Auto and picked
   views both. Update the precedence comment and its test.
7. Owner form: "up to 3 hours" from `windowMinutes` (no typed number). The overlap guard follows automatically; test a
   Live Trivia at start + 2 h now collides and one at start + 3 h doesn't.
8. Owner plan: mark D71's 90-minute rule replaced by D138; update §9 bullet and open question 1 ("90 minutes (D71)").
9. **Tests that must fail first:** (a) a 3-team night whose round 4 is due at start + 100 min starts it (today: ends);
   (b) a night where every phone goes quiet in a break ends after `quietEndMs` when ticked with no user, also at 5-minute
   tick spacing; (c) a lone team waiting 61 min ends as `no_show`; (d) the TV shows the night over a Live Trivia that
   started during it; (e) a running night past `ends_at` + 30 min isn't settled, retired or reported failed. Update
   `tests/api.crowd-sourced-nights.test.ts:578,590` and `tests/lib.crowdSourced.night.test.ts` cases that rely on the cut-off.
10. Tests, lint, typecheck. Commit. Handoff.

### Phase 3 — Big-clock mockups (D132)

Goal: two looks for the phone and two for the TV; Andrew picks one of each. Design only, no app code.

1. Today: phone clock is 24 px between the scores (`components/crowd-sourced/ScoreBar.tsx`, `Countdown.tsx`); TV clock is
   a ring in the bottom bar (`TvCsBottom.tsx` → `TvCsClockRing.tsx`, at top 880 of 1080) plus a last-5-seconds overlay
   (`TvCsRound.tsx:93`); Closing Time uses the same ring (`TvCsClosing.tsx`).
2. Phone, at 390 px and 289 px wide, each shown on: a turn with the keyboard **up** (the hard case: the centre is the
   question and answers, the keyboard covers the bottom), a turn for someone not answering, Tip-Off, Closing Time.
   Suggested looks: (A) a large ring around a 48–64 px number, centred above the answer box, the score bar losing its
   clock; (B) a full-width draining bar under the question with a 48 px number, staying visible over the keyboard.
3. TV at 1920×1080: (A) a large ring centred over the stage between the dugouts; (B) the number in the header beside the
   question at question size. Both must not cover the found answers or the crowd's spotlights.
4. Follow the design system (one accent, few elements; `design-system/hightop-challenge-design-system/project/README.md`),
   the low-time colour (`THEME.clockLow`), and the 12 px text floor. HTML in `docs/crowd-sourced-mockups/`, published as a
   private artifact for Andrew. Record his pick as a decision. Commit. Handoff.

### Phase 4 — Build the chosen clock

1. Phone: per Phase 3's pick. Tailwind only, no inline styles (phone components aren't exempt). `Countdown` stays the
   only thing that redraws each tick. Check 350 px and 289 px, light and dark theme, keyboard up (iOS and Android sizes).
2. TV: per the pick, inside `TvDesignFrame` (inline styles allowed in `components/venue-screen/*`). No replays on a poll
   tick (D122). Keep the last-5-seconds overlay unless the pick replaces it.
3. Tests: update snapshot/contract tests that pin the clock's place; `tests/text-size-floor-contract.test.ts` must pass.
4. Browser check from a scratchpad clone with mocked routes (CLAUDE.md "Manual Testing"); screenshots in the handoff.
   Tests, lint, typecheck. Commit. Handoff.

### Phase 5a — Wording table (D128)

Goal: one plain line for every moment, so a newcomer knows what's happening. Doc only; Andrew approves before 5b.

1. List every phase (`board_intro`, `tip_off`, `tip_off_reveal`, `turn`, `turn_result`, `swing`, `swing_result`,
   `judging`, `board_reveal`, `halftime`, `closing_intro`, `closing`, `closing_reveal`, finish) × each viewer: the player
   answering, a teammate, the other team, the TV. Today's words come from `lib/crowdSourced/words.ts` (`boardWords`,
   `turnSaid`, `swingSaid`, …) and the TV's `lib/venueScreenCrowdSourcedRound.ts` (`swingBanner`, `bannerFor`).
2. Write today's line beside the proposed one. Rules: fewest words (CLAUDE.md product copy); say who acts and what's at
   stake; "round", never "board"; "in 100", never "people" for a share (D12). The Steal moment must say it's the chance to
   take the round's points: every Steal line says "points" and which team gets them (D135); a bare number ("all 48") or
   a vague verb ("swipes") is not enough.
3. Same for tutorial card 5 (`lib/crowdSourced/howToPlay.ts`, e.g. "Then the other team can steal" / "One right answer
   steals all your team's points for their team"), the first-time hint, the TV how-to (`TvCsHowTo.tsx:65`), the venue game card
   (`lib/venueGameCards.ts` via `CROWD_SOURCED_CARD_RULES`) and any Share-to-social text for this game.
4. **Tip-Off line (D134), fixed, not proposed:** "The player who gives the more popular answer plays first" replaces "The
   more popular answer plays" in `words.ts` (`introSaid` line 98 twice, `tipOffSaid` lines 104–105). Tutorial card 2
   (`howToPlay.ts:16`, "One player from each team answers. The more popular answer wins it for their team.") becomes
   "One player from each team answers. The player who gives the more popular answer plays first." Check the TV's Tip-Off
   banner too. Show these rows in the table as already decided. If the line no longer fits one line at 289 px, say so
   in the table; don't shorten Andrew's words yourself.
5. **The Steal at every step (D135).** The table must have a Steal line for each of these, phone (stealing team, team
   being stolen from, the player typing) and TV:
   - during `turn`, once the team has a miss: the count-down to the Steal (e.g. "2 more misses and Walk-Ins can steal
     your 48 points");
   - `turn_result` on the third miss: the hand-over moment, said big (e.g. "Steal! Walk-Ins can steal all 48 points");
   - `swing`, stealing team: **"One answer steals all 48 points for your team!"** (Andrew's line, fixed, with the
     round's real total); the team being stolen from, e.g. "Walk-Ins can steal your 48 points"; TV banner, e.g.
     "Walk-Ins: one answer steals all 48 points" (`swingBanner` today says "Swing · One answer for all N");
   - `swing_result`: e.g. "Stolen! Walk-Ins get 48 points" / "Safe! Regulars keep 48 points";
   - `board_reveal` after a Steal names who got the points (e.g. "Walk-Ins stole 48 points").
   Also list the moment animations that play here (`components/crowd-sourced/fx/plays.ts`, the TV's `useFxMoment` keys)
   and whether each carries the word; the hand-over is the one moment that should feel like an event.
6. Put the table in this doc under "Wording (Phase 5a)", publish it as a private artifact for Andrew, and wait.

### Phase 5b — Build the wording and the Steal rename

1. Owner plan §4: remove "steal" from the banned list and change the table row to **Steal** (D128). In
   `tests/crowd-sourced-originality-contract.test.ts` remove only `/\bsteal(s|ing)?\b/i` from `BANNED`; add a test that
   no player-visible string says "Swing" (case-sensitive "Swing"/"swing" in copy files: `words.ts`, `howToPlay.ts`, tutorial,
   TV banners and how-to).
2. Apply the approved table exactly. Internal ids stay. Tutorial cards keep the Category Blitz layout rules
   (`tests/tutorial-statement-layout-contract.test.ts`, 350 px and 289 px); `CardArt.tsx`'s `Swing` art can stay as art
   and may be renamed `Steal` in code.
3. TV sound id `"swing"` (`lib/venueScreenCrowdSourcedSound.ts`) is internal; leave it.
4. Tests for D134 and D135: no copy file still says "The more popular answer plays"; for each of `swing` and
   `swing_result`, the words every viewer gets (each phone role from `words.ts`, and the TV banner) contain "steal" or
   "stole(n)" (or "keep" when the Steal fails), **and "points"**, and `turn` with at least one miss names the Steal; the
   stealing team's `swing` line equals "One answer steals all N points for your team!" for the round's N. Write them before the copy so they fail first.
5. Tests, lint, typecheck. Commit. Handoff.

### Phase 6 — Names on each side before picking a team (D133)

Goal: a player who taps an open game (or scans its QR) sees who is on each side at once, before choosing. Out of scope:
the start screen's list rows (they keep "3 on 2"); game nights (`components/crowd-sourced/night/*`) unless the same gap
is there, in which case note it in the handoff and ask Andrew.

How it works today:
- The open games come from one read, `crowd_sourced_lobbies(p_user_id, p_lobby_idle_ms, p_away_ms)`
  (`supabase/migrations/20261130132017_crowd_sourced_games.sql` line 242, defined once; revoke line 594, grant line 606).
  Per game it returns `code`, `host` (`users.username` of the host seat), and only **counts** per side.
- `lib/crowdSourced/server/service.ts` `listLobbies` maps that to `LobbiesPayload` (`lib/crowdSourced/live.ts:76`:
  `{ code, host, regulars, walkIns }`).
- Tapping a game goes to the "pick" screen (`components/crowd-sourced/CrowdSourcedScreens.tsx` ~line 159), which draws
  `pickSides(lobby)` (`lib/crowdSourced/lobby.ts`): taken seats with `name: null`, so `TeamColumn.tsx` shows a figure
  and no name. Once seated, `lobbySides` uses `game.people[seat.id].name`.
- `useOpenGames` re-reads the list every 15 s while the start or pick screen is open (`OPEN_GAMES_POLL_MS`).

Steps:
1. In the owner plan, mark D32's "not who" clause as replaced by D133 (Phase 1 copied D133 into its table).
2. Failing tests first: `pickSides` given names returns named seats in join order with `away` set; a contract test that
   the latest `crowd_sourced_lobbies` definition still has its revoke/grant pair.
3. New migration (`supabase migration new crowd_sourced_lobbies_names`): `create or replace` the function copied exactly,
   adding per game `'seats', [{ 'name', 'team', 'away' }]` ordered by when each sat down (the column the seated lobby
   orders by). `name` must be the **same** name the seated lobby shows: find where `game.people` names come from (the
   seats read in `lib/crowdSourced/server/store.ts`, `seats: { seat_id, name }`) and use that expression, not a guess.
   `away` = `last_seen_at` older than `p_away_ms`, matching `!seat.here`. Keep the counts. Repeat the revoke/grant lines.
   Bounded: ≤ 20 games × ≤ 10 seats.
4. `LobbiesPayload.lobbies[n]` gains `seats: { name: string; team: TeamId; away: boolean }[]`; `listLobbies` maps it;
   `pickSides` uses names when present and falls back to today's nameless figures when absent (the live code must keep
   working before and after the migration). No user id or seat id goes to the phone.
5. Freshness: `onOpen` / `onScanned` call `open.refresh()` once, so names are current the moment the pick screen opens;
   keep the 15 s poll. Don't poll faster (cost note above).
6. Apply: `supabase migration list` and `supabase db push --dry-run` show only this file (and Phase 1's if not yet
   applied — never another branch's); `supabase db push`. Then, read only, call the function for one real user id and
   check the new `seats` field.
7. Browser check from a scratchpad clone with mocked routes: open a game with 2 on one side and 1 on the other; names
   show before tapping a side, at 350 px and 289 px; long names truncate. Tests, lint, typecheck. Commit. Handoff.

### CR1 — Whole-plan code review

`/code-review high` on the branch against `main`. Findings become CR1.x phases in this doc (CLAUDE.md "Code review
findings become remedial phases"). Special attention: both redefined SQL functions match their originals except the pool
line; no hidden answer leaves the server outside `view.ts`; nothing replays on a TV poll.

**Done 2026-12-20** (Opus 5.5 / high) on `e581dbd3^..ce0188e9`, this plan's 19 commits (the branch also carries earlier,
unmerged Crowd Sourced work that other plans own). [Handoff](crowd-sourced-pace-and-clarity-plan_CR1_HANDOFF.md).
Special-attention checks, all clean: `crowd_sourced_start_data` and `crowd_sourced_night_boards` differ from their only
definitions in the pool line alone (`where b.active` → `crowd_sourced_playable_boards`), and both `crowd_sourced_lobbies`
redefinitions add only `seats` (Phase 6) and `names` (7a); the new view fields are names and seat ids, no hidden answer;
the TV's new banners and big clock are worked out from the newest view alone, so a poll replays nothing. Three findings,
each confirmed by running the code. **CR1.1–CR1.3 done (2026-12-20/21, on Andrew's OK).** Ship waits for CR1.1 at least (CR1.1 keeps
swear words off the bar's TV).

| # | Finding | Where | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| 1 | A team name with accented or look-alike letters gets past both word lists | `lib/crowdSourced/server/teamName.ts:19`, `lib/crowdSourced/teamName.ts:19` | Introduced (7a; nights use it from 8) | High | Checked 2026-12-20: `cleanTeamName` accepts "fùck", "shìtheads", "fуck" (Cyrillic у), "Shіt Heads" (Cyrillic і), "ꜰᴜᴄᴋ" (small capitals), "ƒuck". The name then shows on the bar's TV (lobby, dugouts, banners, end). `checkContent` folds look-alikes but allows mild swearing by design; `checkUsernameStatic`, the only check that blocks "fuck"/"shit", drops every letter outside a–z | Keep only letters that fold to a–z; also check the folded form against the username list | CR1.1 |
| 2 | Publishing boards while a question is off switches its board off, so turning the question back on doesn't bring the round back (breaks D131) | `scripts/crowd-sourced-build-boards.cjs:219` | Introduced (Phase 1) | Medium | cs-112 is off; `crowd-sourced:build --write`, then `crowd-sourced:import --write`: `boards.json` lacks cs-112 and the import sets its board `active = false` (script header, line 34). Back on in the admin, `crowd_sourced_playable_boards` still skips it (inactive) until someone rebuilds and imports | Publish switched-off questions' boards as usual; the view already keeps them out of games while off | CR1.2 |
| 3 | A TV forgets that it is showing a game night in play when it reloads, or after a menu pick, and shows Live Trivia for the rest of the night (D140) | `components/venue-screen/VenueScreenClient.tsx:596`; `lib/tvScreenPreload.ts` | Introduced (2b) | Medium (rare: a night running past its 3-hour block with Live Trivia scheduled after it) | During Live Trivia a night is in round 2; the Fire TV app reloads the page (or someone picks a screen in the TV menu, whose preloaded answer is asked without `keep=night`). The next answer is Live Trivia, the screen's memory no longer holds a night, so `keep=night` is never sent again. A second TV at the bar keeps the night: the two screens differ until the night ends | The TV remembers "night on screen" in `localStorage` per venue and sends `keep=night` from it | CR1.3 |

#### CR1.1 — Team names: only letters the word lists can read (finding 1)

**Model / effort:** Sonnet 5.5 / medium: two small pure functions and their tests, fully specified here.
**Gate:** awaiting Andrew's OK. Do before Ship.

**Done 2026-12-20** (Sonnet 5.5, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_CR1.1_HANDOFF.md); Andrew: "Execute
CR1.1"). As below, plus two changes the steps' own test inputs needed: the server refuses any name with a letter the lists
can't read (dropping it left "fck" or "uck"), and it also checks the singular ("shitheads" passed even without accents).

1. **Failing test first** in `tests/crowd-sourced-team-names.test.ts` (where `cleanTeamName` is already tested): each of `"fùck"`, `"shìtheads"`, `"f\u0443ck"`, `"Sh\u0456t Heads"`,
   `"\uA730\u1D1C\u1D04\u1D0B"`, `"\u0192uck"` comes back `{ ok: false }` (`"blocked"` or `"empty"`); `"Café Crew"`,
   `"Niño's Squad"`, `"Team 7"`, `"Rock & Roll!"` and `"Walk-Ins"` stay `ok` with the same text. Run it: it must fail.
2. `lib/crowdSourced/content/contentLine.ts`: export its `latinLetters` (NFKD, marks removed, lower case, its
   `LOOKALIKE_LETTERS` map). Don't change what it does: `checkContent` callers depend on it.
3. `lib/crowdSourced/teamName.ts` `shapeTeamName`: a letter stays only if its NFKD form with marks removed is a–z or A–Z
   (`[...name].filter(...)` after the existing NFC step). Accented Latin letters stay as typed ("é"); Cyrillic, Greek,
   small capitals, "ƒ" and other scripts are dropped. Digits: ASCII `0-9` only (replace `\p{N}`). Keep `' & - !` and
   single spaces. It stays pure (phones and the engine read it), so the engine's `shapeTeamName(name) !== name` check and
   the phone's box agree.
4. `lib/crowdSourced/server/teamName.ts` `cleanTeamName`: check `[text, name, latinLetters(name)]` (was `[text, name]`),
   so "fùck" is read as "fuck" by `checkUsernameStatic`.
5. `npm run test`, `npm run lint`, `npx tsc --noEmit`. Commit locally on `feat/crowd-sourced-pace-clarity`. Short handoff.

#### CR1.2 — Switched-off questions stay published (finding 2)

**Model / effort:** Sonnet 5.5 / medium: one script filter and its test; no data change.
**Done 2026-12-20** (Sonnet 5.5, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_CR1.2_HANDOFF.md); Andrew: "Execute
CR1.2"). As below, plus the matching line of the D131 contract test and the owner plan's "Rounds dealt" rule.

Never run `--write` against the real `data/` files or `crowd-sourced:import` (the
script's own rule: Andrew's call).

1. **Failing test first:** change the D131 test in `tests/scripts.crowd-sourced-boards.test.ts` ("leaves a switched-off
   question …"): after `withAsk({ "cs-902": "no" })` and `--write`, `ids()` is still `["cs-901", "cs-902"]` and the
   output says `off in the survey (the game skips it): cs-902`. Run it: it must fail.
2. `scripts/crowd-sourced-build-boards.cjs` ~line 218: build from every sheet row again (`buildBoards(sheet.rows, …)`),
   drop the `playable` filter and the `changes.removed` rewrite; keep reading `off` only to print that line for the off
   ids that are on a board. Update the header comment so nobody re-adds the filter: the one rule is the view
   `crowd_sourced_playable_boards` (D131), read at deal time and by the admin's "rounds ready".
3. Run `npm run crowd-sourced:build` (dry run, no `--write`) and compare with the Phase 1 handoff's numbers: the 8 off ids
   are listed as off and not as removed.
4. Tests, lint, typecheck. Commit. Short handoff. Tell Andrew: if `boards.json` was imported while any of the 8 were
   off, those boards are inactive in production; one build-and-import (his call) restores them.

#### CR1.3 — The TV remembers a game night on screen (finding 3)

**Model / effort:** Opus 5.5 / high: the TV's one state loop that every screen shares, and D140's precedence.

**Done 2026-12-21** (Opus 5.5 / high, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_CR1.3_HANDOFF.md); Andrew:
"Execute CR1.3"). As below, with one change to step 3: while the TV keeps a night, a menu pick doesn't use the preload
(made without `keep=night`) but asks at once with it, so a pick never flashes Live Trivia for a poll. A debug fixture
(`?mode=`) never reads or writes the marker. Step 5's gap (a TV first switched on after Live Trivia starts) is closed by CR1.4.

1. **Failing test first**, in a new `tests/lib.tvNightKeep.test.ts`, against a new pure helper `lib/tvNightKeep.ts` with
   storage passed in (a `Map`-backed fake): `remember(venueId, nightId, nowMs)` then `shouldKeep(venueId, nowMs)` is true;
   false after `NIGHT_KEEP_MAX_MS` (6 h: longer than any night, a safety net only); `forget(venueId)` clears it; another
   venue's marker never counts; a storage that throws (private mode, quota) reads as false and never throws.
2. `lib/tvNightKeep.ts`: key `hc:tv:night-on-screen:<venueId>`, value `{ nightId, atMs }`; browser storage is
   `window.localStorage` (it survives a reload and the TV app's restart; `sessionStorage` doesn't survive a restart).
3. `components/venue-screen/VenueScreenClient.tsx` ~line 596: `keepNight` = the memory check **or** `shouldKeep(venueId,
   Date.now())`. After each answer: a night in play on screen (`nightInPlay(...)`) → `remember` (refreshes `atMs`);
   an answer to a request that **sent** `keep=night` with no night in play → `forget` (the night is over). An answer to a
   request without it never forgets: that's the menu-pick case. A preloaded answer (`json` from `take`) is then followed
   by a normal poll that carries `keep=night` from the marker, so a menu pick loses the night for one poll at most.
4. Don't change `lib/venueScreen.ts` precedence or the server's read gate (`nightOnScreen`): cost stays as Phase 2b
   estimated (only TVs that showed the night read Crowd Sourced under Live Trivia).
5. Still not covered, and to tell Andrew: a TV switched on for the first time after Live Trivia starts, while a night
   runs late, shows Live Trivia. Covering it needs the server to read "a night in play here" on every Live Trivia poll
   from every TV at the bar (one indexed read per poll): ask him before building that.
6. A component test in `tests/` for the reload case (render with an empty memory and a stored marker; the first request
   URL has `keep=night`). Tests, lint, typecheck. Browser check from a scratchpad clone with mocked routes (reload during a
   night under Live Trivia keeps the night). Commit. Handoff.

#### CR1.4 — A TV switched on late checks once for a game night (CR1.3 step 5)

**Model / effort:** Opus 5.5 / high (done in the CR1.3 session; one line, but on the page every TV loads).

**Done 2026-12-21** (Andrew, 2026-12-21: "Yes, add the check-once-on-load fix before Ship", choosing it over reading
on every Live Trivia poll). `app/venue/[venueId]/screen/page.tsx` asks `getVenueScreenState(venueId, undefined,
DEFAULT_TV_VIEW, true)` (time defaults to now): the server render reads Crowd Sourced once per page load, also under Live Trivia, so a TV
switched on while a night runs late paints the night; its polls then send `keep=night` from the screen it shows and
remember it (CR1.3). Cost: one indexed read per TV page load, and only under Live Trivia or its last 15 minutes (else the
read happens anyway). Polls are unchanged. Tests: `tests/venue-screen-page-night-on-load.test.ts` (failed before the
fix) and a new case in `tests/venue-screen-tv-night-keep.test.ts` (a first paint with a night and no marker asks with
`keep=night` and writes the marker).

### Ship

Push once, open one PR (title "Crowd Sourced: 60 s clocks, big clock, Steal, off questions stay out"), `gh pr checks
<n> --watch`, merge when green. Then a rehearsal game (`CROWD_SOURCED_REHEARSAL_ENABLED` is set in production) on a phone
and a TV: clock visible at a glance, reveal readable for 20 s, Steal words clear at every step, the new Tip-Off line,
names on each side before picking (second phone), none of the 8 off questions appears.
No native release: no `native/` or `native-tv/` change.

## Wording (Phase 5a)

**Approved by Andrew (2026-12-20).** Rewritten for D143: a phone says "your team" / "the other team", never a team's name. The TV
names the team (shown here as **[Name]**: today's fixed name until 7b, then the name the team chose). Example: one team
holds the round with 48 points; Jess answers for it. "Fixed" lines are already decided and built.

Because a chosen name may be singular ("Table Six") or plural ("The Quizzards"), **a TV line never puts a verb that
changes with the number right after [Name]** (no "get/gets", "keep/keeps", "play/plays"); "can steal", "stole" and
"[Name]:" are fine.

| Moment | Who sees it | Today | Proposed |
|---|---|---|---|
| Tip-Off and round intro | Everyone | The player who gives the more popular answer plays first | Fixed (D134) |
| Tip-Off result | Phone | Regulars play this round | Your team plays this round / The other team plays this round |
| Tip-Off result | TV | Regulars play the round | This round: [Name] |
| A turn, no misses yet | Team that could steal | Three misses and you Steal for 48. Start thinking. | 3 misses and your team can steal 48 points. |
| A turn after a miss | Team answering | (nothing until "One miss left") | 2 more misses and the other team can steal your 48 points |
| A turn after a miss | Team that could steal | 2 more misses and you Steal for 48. Start thinking. | 2 more misses and your team can steal 48 points. |
| A turn after a miss | TV | (nothing) | 2 more misses and [Name] can steal 48 points |
| First or second miss | Team answering | Miss · “Pizza” · Two misses left | Miss · “Pizza” · 2 more misses and the other team can steal 48 points |
| First or second miss | Team that could steal | same as above | Miss · “Pizza” · 2 more misses and your team can steal 48 points |
| Third miss | Team answering | Miss · “Pizza” · Now the Steal | **Steal!** · The other team can steal your 48 points |
| Third miss | Team stealing | same as above | **Steal!** · Your team can steal all 48 points |
| Third miss | TV | (nothing) | Steal! [Name] can steal all 48 points |
| The Steal | Team stealing | One answer steals all 48 points for your team! | Fixed (D135) |
| The Steal | Team being stolen from | Jess has one answer for all 48 · A miss and your team keeps it. | The other team can steal your 48 points · A miss and your team keeps them. |
| The Steal | TV | Steal · One answer for all 48 | [Name]: one answer steals all 48 points |
| Stolen | Team stealing | 24 in 100 agree · “Keys” takes the pot for the Walk-Ins | Stolen! · Your team gets 70 points |
| Stolen | Team stolen from | same as above | Stolen! · The other team gets your 70 points |
| Stolen | TV | Walk-Ins take 70 | Stolen! 70 points to [Name] |
| Not stolen | Team answering | Miss · “Keys” · Regulars keep the pot | Safe! · Your team keeps 48 points |
| Not stolen | Team stealing | same as above | Miss · The other team keeps 48 points |
| Not stolen | TV | Regulars keep 48 | Safe! 48 points stay with [Name] |
| Round reveal after a steal | Phone | +70 Walk-Ins · “Keys” won the Steal | Your team stole 70 points / The other team stole 70 points · “Keys” |
| Round reveal, not stolen | Phone | +48 Regulars | Your team keeps 48 points / The other team keeps 48 points |
| Round reveal | TV | (banner from the result) | [Name] stole 70 points / 48 points stay with [Name] |
| Tutorial card 5, heading (superseded: Andrew's five cards, owner plan D126, kept at the Ship merge) | Player | Then it’s the Steal | Then they can steal |
| Tutorial card 5, text | Player | The other team gets one guess at everything your team found. | One right answer steals all your team’s points for their team. |
| Tutorial card 5, picture | Player | 53 points up for grabs · They take it all · You keep it | 53 points to steal · They steal the points · You keep the points |
| First-time hint | Player | One right answer takes the whole pot. | One right answer steals all the points. |
| TV how-to | TV | Three misses, the other team steals | Three misses, the other team can steal the points |

**No change:** "Checking…", "Already said · Try another.", a hit ("24 in 100 agree · “Keys” joins the stage"),
halftime, Closing Time, and the "Pot" count under the stage. The venue game card copies the tutorial cards. No store or
Share to social text names the Steal. The finish ("Regulars win") follows the team-name rule in Phase 7b.

**Animations:** the third miss, the Steal and its result carry no words of their own; the headline (phone) and banner
(TV) are what say "Steal". At the third miss, "Steal!" becomes the big headline.

**Fit (checked in a browser, 2026-12-20):** the phone lines fit at 289 px, wrapping to two lines; the longer TV banners
wrap to two lines.

### Phase 7a — Team names, server: pick-up games (D144, D145)

Goal: a team's chosen name lives in the game, reaches every phone and the TV, and is safe to show. Out of scope: the
screens (7b), game nights (8).

Facts found (2026-12-20):
- Today the names are constants: `CROWD_SOURCED_TEAMS` in `lib/crowdSourced/rules.ts:80` (Regulars, Walk-Ins), read in
  `words.ts` (`teamName`), `lobby.ts`, `ScoreBar.tsx`, `phases/Scores.tsx`, `fx/Takeover.tsx`, and on the TV in
  `venueScreenCrowdSourcedRound.ts`, `venueScreenCrowdSourcedFinale.ts`, `TvCsLobby.tsx`, `TvCsRematch.tsx`,
  `TvCsDugout.tsx`, `TvCsSide.tsx`. The seats table's `team` is checked to `regulars`/`walk_ins`: that stays.
- The game state (`GameState`, `lib/crowdSourced/types.ts:186`, stored in `crowd_sourced_games.state`) is nulled a day
  after the game ends by the cleanup function (`20261201140000_crowd_sourced_new_faces.sql` ~line 193), so a name kept
  in the state is erased with the rest of what players typed (D30). No new column needed.
- Moderation that exists: `checkContent` (`lib/crowdSourced/content/contentLine.ts`, the game's word list) and
  `checkUsernameStatic` (`lib/usernameModerator.ts`). `checkUsernameAI` needs a key that isn't set and sends text to
  Anthropic: don't use it (and see the ChatGPT-first rule before adding any AI check).
- Lobby events go through `app/api/crowd-sourced/games/[id]/action` → `service.ts` → engine `reduce`. The open-games
  read is `crowd_sourced_lobbies`, which Phase 6 redefines (`20261220224803`, on the -p6 branch).

Steps:
1. Cherry-pick Phase 6 (457249d6) onto this branch if not done. Copy D143–D145 into the owner plan's decision table;
   mark §5 "team names … come from a fixed list" and D74 as replaced by D144.
2. Failing tests first (engine): the first seat on a side may `name_team` in the lobby; a later seat may not
   (`not_namer`); after `start` nobody may (`started`); a blocked word, an empty name, 17 characters and the other side's
   name (any case) are refused; the name is in the public view and the TV view; an old state with no `teamNames` reads
   as unnamed. A text test: `lib/crowdSourced/teamName.ts` cleans spaces and keeps `' & - !`.
3. `rules.ts`: `teamNameMaxChars: 16` (the originality test wants every number there). New `lib/crowdSourced/teamName.ts`,
   the one home for the rule: `cleanTeamName(text)` → `{ ok, name } | { ok: false, reason: "empty" | "blocked" | "taken" }`.
4. Engine (`engine.ts`, pure): `GameState.teamNames: Record<TeamId, string | null>` and `teamNamers: Record<TeamId,
   string | null>` (the seat that joined the empty side first; set on `join`/`switch_team` when the side was empty, kept
   if they leave, D145). Event `{ type: "name_team"; seatId; name }` (cleaned by the service before it reaches the
   engine; the engine re-checks length and "taken"). Missing fields on an old state read as null; `schema` stays 1.
5. Service + route: accept `name_team` on the action route; reply `blocked` → "Keep it clean." (exists), `taken` → new
   `playMessage` "The other team has that name.". Rate limit as other lobby events.
6. View: `PublicView.teamNames` (and the TV view). One client helper, `teamNameOf(view, team)` in `words.ts`: the chosen
   name, else `CROWD_SOURCED_TEAMS[team].name`. 7b switches every reader to it.
7. Migration (`supabase migration new crowd_sourced_lobbies_team_names`): `create or replace crowd_sourced_lobbies`
   copied exactly from Phase 6's definition, adding per game `'names', g.state -> 'teamNames'`. Repeat the revoke/grant
   pair. `LobbiesPayload` gains `names`; absent → today's names. Apply under CLAUDE.md "Database changes" (dry run shows
   only this file).
8. Rematch (`lib/crowdSourced/rematch.ts`): pass the team's last name so the new lobby's box opens filled with it.
9. Check the privacy page's Crowd Sourced paragraph covers team names under "what players type is erased"; if it names
   only answers and ideas, add "team names" (copy only).
10. Tests, lint, typecheck. Commit. Handoff.

**As built (2026-12-20, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_7a_HANDOFF.md)):** as the steps above, with
these differences. (1) The word lists are in `lib/crowdSourced/server/teamName.ts` (`cleanTeamName`): the username
blocklist is server-only, so `lib/crowdSourced/teamName.ts` holds only the pure shape, comparison and label rules.
(2) Other characters are dropped, not refused, and a curly apostrophe becomes a straight one. (3) A side never named
passes the box to its next player if its namer leaves or crosses over. (4) Step 8 moved to 7b: the box's starting text
is screen state, so there is nothing to pass until the box exists. (5) Step 9: the privacy line ("what you type…")
already covers team names; no change.

### Phase 7b — Team names, screens

Goal: the naming box, and the chosen name everywhere a team is named. Out of scope: nights (8).

1. **The box:** in the lobby, the player who is their side's namer and whose side isn't named yet sees one line,
   "Name your team", a text box filled with today's name and selected, and "Save" (D145). It doesn't block anything:
   the game can start with the default. After saving, the name is a tap target for the namer only, until the start.
   Minimal copy (CLAUDE.md). 350 px and 289 px, keyboard up, light and dark.
2. The box's starting text after **Rematch** is the team's last name (D145; moved from 7a): `CrowdSourcedScreens.tsx`
   holds the finished game's `view.teamNames` across `rematch(...)`. `LobbiesPayload.names` feeds `pickSides`.
3. Every reader in 7a's list uses `teamNameOf`. Names truncate with an ellipsis where they sit side by side (score bar,
   pick screen columns, TV dugouts). Phone lines follow D143 ("your team" / "the other team"); the TV and the finish
   use the name. **Finish:** phone "Your team wins" / "The other team wins" / "Dead even"; TV "Winner: [Name]".
4. TV lobby shows each name as it is saved (it already redraws from the view; no new poll, no replay on a poll, D122).
5. Tests: `teamNameOf` falls back; no component reads `CROWD_SOURCED_TEAMS[...].name` except `teamNameOf` (contract
   test); text-size floor; tutorial layout unaffected.
6. Browser check from a scratchpad clone with mocked data (a temporary preview page, not committed; see the Phase 5b
   handoff for how): the box at 289 px, a 16-character name in the score bar and on the TV. Commit. Handoff.

**As built (2026-12-20, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_7b_HANDOFF.md)):** as the steps above; the
box selects its text on tap instead of opening the keyboard itself, and the TV forfeit line is "[Name] left".

### Phase 8 — Team names in game nights (D144)

Goal: a night team is named by its first member, and that name is used in the night's games, standings, TV and the
partner's Results page. Out of scope: Prize rules.

Facts found (2026-12-20):
- A night team gets a number into a fixed list (`lib/crowdSourced/nights/names.ts`; `NightTeam.name: number` in
  `nights/shapes.ts:9`; `freeName` in `nights/night.ts:121`). Readers: `nights/show.ts`, `server/tv.ts:24`,
  `server/nightResults.ts:15,39`, `lib/results/adapters/gameNight.ts:33` (the partner Results page's winners).
- Inside a night's game the sides are still Regulars and Walk-Ins (D74, `server/nights.ts:124` maps night teams to the
  two ids): with D144 the game should carry the night teams' names into `teamNames` when `server/nights.ts` starts it.
- Production had 0 `crowd_sourced_nights` rows on 2026-12-20 (Phase 2b). **Check again**; if rows exist, plan a data
  change (top model) instead of a shape change.

Steps:
1. Failing tests first: the member who creates a night team may name it, nobody else; a list name is used until then;
   a night game's view has both night names; the Results adapter shows chosen names; an old night state with a numeric
   `name` still reads.
2. `NightTeam` gains `chosen: string | null` and `namer: memberId` (keep `name: number` as the fallback, so no stored
   state changes shape). One helper `nightTeamLabel(team)` replaces every `nightTeamName(...)` read.
3. A night event or route to name the team, through `cleanTeamName` (7a). Not after the team's first game starts.
4. `server/nights.ts`: start each night game with `teamNames` from the two night teams.
5. Phone night screens (`components/crowd-sourced/night/*`): the same box as 7b for the team's first member.
6. Migration only if a SQL function reads night team names (check `crowd_sourced_night_*` functions first); else none.
7. Tests, lint, typecheck; browser check of the night screen at 289 px. Commit. Handoff.

**As built (2026-12-20, [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_8_HANDOFF.md)):** as the steps above, with
these differences. (1) The event is `{ type: "name" }` on the night route (`POST /api/crowd-sourced/night`, `type: "name"`),
checked by `nameNightTeam` (`server/nights.ts`) with 7a's `cleanTeamName` and the player-at-the-bar check, then by
`reduceNight`; it commits with no member change. (2) As in pick-up games, an unnamed team's namer passes to its next member
if theirs leaves or moves; a named team keeps its namer. (3) **Privacy:** nights are never erased (they are the Results
page), so `finish` nulls every `namer`: the name stays, who typed it doesn't (privacy page: "the record of who typed what"
goes within two days). (4) A new team never gets a list name another team chose, and a team that chose its own name frees
its list name. (5) The view sends `namer` only while the team can be named, and `named`; the TV gets names only.
(6) No migration: no SQL reads night team names. Production still had 0 nights (checked 2026-12-20).

## Open questions

1. ~~**Phase 2b, waiting alone:** how long does a lone team wait?~~ **60 min (D141, Andrew 2026-12-20).**
2. ~~**Phase 2, forfeit time:** keep `forfeitAfterMs` at 75 s?~~ **Yes (D142, Andrew 2026-12-20).**
- ~~Phase 5a: Andrew approves the wording table (rewritten for D143).~~ **Approved (Andrew, 2026-12-20).**
- ~~**D145 (team names):** confirm the naming rules before 7a.~~ **Approved as proposed (Andrew, 2026-12-20).**
- Who is "marc" switching questions off in the admin? Not a blocker; Phase 1 makes their switch work as expected.
