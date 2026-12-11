# Super Bowl Squares + March Madness Brackets — phased plan

**Status (2026-10-19):** Phase 6's review step done (code review of Phases 0–5, findings checked, device
checklist written); the fixes, rehearsal and launch are sub-phases **6.1–6.9** (§4 Phase 6). **6.1 is built and
committed locally** (each prize sweep pays only its own kind of prize); it fixes a live problem with the NFL Pick 'Em
prize at Pacific Street (§13 F1) **once Andrew pushes and deploys**. Phases 1–5 + the Phase 6 docs (`0af6f13`) are
committed locally; their migrations are APPLIED to production; flags off; nothing pushed or deployed.
**6.2 is built and committed locally** (Squares event lifecycle); its migration `20261019142642` is APPLIED (seen in
`supabase migration list` on 2026-10-19). **6.3 is built and committed locally** (paying winners; no migration).
**6.4 is built and committed locally** (player screen keeps up with a void; no migration).
6.1–6.4 were pushed and deployed to Production on 2026-10-21 (with the `a9488db` push), so the §13 F1 fix is live.
**6.5 part 1 built 2026-10-21 (no migration; not pushed)**: the Oct 19 WSH @ SF capture showed the live status is
`"14:25 - 2nd"`; the rule now reads it, so each quarter is graded during the next one instead of up to an hour late
(scores were already right). Part 2 = replay Thursday's NE @ CHI capture (recorder PID 10302 running; Mac awake Oct 22
evening). §28 below; handoff `docs/squares-and-brackets-plan_PHASE_6.5_HANDOFF.md`.
**6.6 re-review done 2026-10-21 (docs only)**: `/code-review high` over 6.1–6.5 part 1; 6 findings
confirmed, 3 rejected. Fixes are sub-phases **6.6.1–6.6.4** (no migrations), all before the 6.7 rehearsal. §29
below; handoff `docs/squares-and-brackets-plan_PHASE_6.6_HANDOFF.md`.
**6.6.1 built 2026-10-21 (no migration; committed locally, not pushed)**: in season mode the cron archives a leftover
rehearsal or an old season's event and discovers the Super Bowl in the same run; an old season's Super Bowl can be
archived any time; a rehearsal can't be created during the window. §30; handoff
`docs/squares-and-brackets-plan_PHASE_6.6.1_HANDOFF.md`. **6.6.2 built 2026-10-21** (finished-game screen no longer loops on the board; committed `0517f18`). **6.6.3 built 2026-10-21** (idle settle once an hour; rehearsal points only at hidden venues; handoff `docs/squares-and-brackets-plan_PHASE_6.6.3_HANDOFF.md`). **6.6.4 built 2026-10-21** (tidy-ups; handoff `docs/squares-and-brackets-plan_PHASE_6.6.4_HANDOFF.md`). **6.7 part 1 (setup) done 2026-10-21**: rehearsal on KC @ SEA, Sun Oct 25 8:20 PM ET (Andrew's pick), at `venue-hightop-test`; the 4 Squares commits are pushed and deployed (`92a4aea`); Production `SQUARES_REHEARSAL_ENABLED` on; Preview branch `squares-rehearsal`. Next: 6.7 part 2 (the live run + checks) and Andrew's phone pass (6.8) on Sunday; handoff `docs/squares-and-brackets-plan_PHASE_6.7_HANDOFF.md`.
**Phases 7 + 8 (bracket engine + player screens) committed `baeb6e4`**; migration `20261019203858` APPLIED. Flag off.
**Phase 9 (bracket Prizes, Results, TV) built and committed locally 2026-10-20**; migration `20261019213121` APPLIED
2026-10-20 (`supabase db push`, verified through PostgREST). Flag still off; nothing pushed or deployed. Andrew: no Prize
line on the bracket screen — Prizes only on the Prizes tab and Results. Latest handoff:
`docs/squares-and-brackets-plan_PHASE_9_HANDOFF.md`. §16 below.
**Phase 10's review step done 2026-10-20** (code review of Phases 7–9, findings checked, checklist section B
finished; docs only, nothing committed). Findings §17; fixes are sub-phases **10.1–10.4**, then re-review, replay
rehearsal, Andrew's phone pass, launch by Mar 8, 2027 and the live watch (10.5–10.9). Latest handoff:
`docs/squares-and-brackets-plan_PHASE_10_HANDOFF.md`.
**10.1 built and committed 2026-10-21 (`9f9de25`; migration `20261021035254` APPLIED — in `supabase migration
list` and the RPC answers, checked 2026-10-21)**: admin corrections are paid again at the next cron minute (also after the final), "No result"
holds a game, the sync never overwrites an admin's game columns, the TV refreshes on a flipped winner. §18 below.
**10.2 built 2026-10-21 (no migration)**: a lock can't be moved past its first tip; the championship
override takes the final score, and a final decided without one is read hourly with "Enter the final score". §19
below. Latest handoff: `docs/squares-and-brackets-plan_PHASE_10.2_HANDOFF.md`.
**10.3 built 2026-10-21 (no migration)**: a bracket draft is never dropped — Back, Next, Save and the
tab going to the background all wait for a save already in flight, then send anything newer. §20 below. Latest handoff:
`docs/squares-and-brackets-plan_PHASE_10.3_HANDOFF.md`.
**10.4 built 2026-10-21 (no migration)**: the TV lists only the shown bracket's tournament's games (a
rehearsal only at a hidden venue); one home each for the real-time lock and the 63-seat normalizer; due rounds are paid
in one pass over the entries. §21 below. Latest handoff: `docs/squares-and-brackets-plan_PHASE_10.4_HANDOFF.md`.
**10.5 re-review done 2026-10-21 (docs only)**: `/code-review high` over 10.1–10.4; 9 findings
confirmed, 1 rejected. Fixes are sub-phases **10.5.1–10.5.4** (one needs `supabase db push`). §22 below. Latest
handoff: `docs/squares-and-brackets-plan_PHASE_10.5_HANDOFF.md`.
**10.5.1 built 2026-10-21 (no migration)**: after the first tip an admin lock can still be pulled
EARLIER (never later); Follow feed writes the feed's lock at once; the late-lock warning is logged once. §23 below.
Latest handoff: `docs/squares-and-brackets-plan_PHASE_10.5.1_HANDOFF.md`.
**10.2–10.5.1 committed `a9488db`, pushed and deployed to Production 2026-10-21** (Vercel `hightop-challenge-bgmf8863g`,
Ready; this push also shipped the earlier local commits 6.1–6.4, 7–9 and 10.1). Flags still off.
**10.5.2 committed `fe7aad7` and pushed 2026-10-21 (migration `20261021134157_bracket_feed_scores_keep.sql` NOT applied — Andrew:
`supabase db push`)**: a stale sync never clears an entered final score; the sync and the admin override record the same
total; a championship winner the stored score contradicts needs the corrected score; the panel says "Enter both scores,
or neither". §24 below. **10.5.3 built 2026-10-21 (not committed):** the TV's per-venue cache keeps only which tournaments show, so a rehearsal
`set_clock` reaches the TV on the next 15 s shared read. Latest handoff: `docs/squares-and-brackets-plan_PHASE_10.5.3_HANDOFF.md`.
**10.5.3 + 10.5.4 committed (`caf9dcd`, `0b5c1e7`), pushed and deployed to Production 2026-10-21** (Vercel
`hightop-challenge-ju5inusc5`, Ready); all bracket migrations through `20261021134157` applied.
**10.6 replay rehearsal RUN 2026-10-21** (both March 2026 tournaments, clock walked Selection Sunday → final, on a
Preview + the hidden test venues; both rehearsals archived after). Everything held except ONE failure: in a walked
replay no prize pays and Results dates the brackets weeks early (§25 F1) → fix is sub-phase **10.7.1** (needs `supabase
db push`), then a short re-run of the prize step. §25 below. Latest handoff:
`docs/squares-and-brackets-plan_PHASE_10.6_HANDOFF.md`.
**Production redeployed 2026-10-21 (`1530a61`, Vercel `hightop-challenge-ohyvvlj5a`): `BRACKETS_REHEARSAL_ENABLED` is now
ACTIVE in Production — keep it on until launch (10.8).**
**10.7.1 built, committed `28a5328`, pushed and deployed 2026-10-21** (Vercel `hightop-challenge-kwrih3x7r`; migration
`20261021203544_bracket_lock_passed_at.sql` APPLIED via `supabase db push`): a rehearsal stamps when each lock really
passed, so a walked replay pays its prizes and Results dates it right. Re-run PASSED on the Production cron + the updated
Preview `hightop-challenge-dfmbdbzwb` (branch `brackets-rehearsal` = `main@28a5328`). §26 below. Latest handoff:
`docs/squares-and-brackets-plan_PHASE_10.7.1_HANDOFF.md`.
**10.8 LAUNCHED 2026-10-21 (early, Andrew's call; the 10.7 phone pass was skipped):** Production
`NEXT_PUBLIC_BRACKETS_ENABLED` = true, `BRACKETS_REHEARSAL_ENABLED` = false, `LEGAL_LAST_UPDATED` bumped, redeployed.
The card shows from Mar 1, discovery/sync start Mar 14. §27 below. Latest handoff:
`docs/squares-and-brackets-plan_PHASE_10.8_HANDOFF.md`.
**Next:** 10.9 (Selection Sunday, Mar 14, 2027). Squares: 6.5 part 2 (the Oct 22 capture), then the 6.7 live run (Sun Oct 25);
6.6.1–6.6.4 are done and deployed.

Each phase ends with a handoff note `docs/squares-and-brackets-plan_PHASE_<N>_HANDOFF.md` (global CLAUDE.md
rule). After each phase, update this status line to point at the latest handoff.

Model rule: **never more capable than Opus 5.5** (same as `docs/native-app-store-plan.md`). Models:
`claude-opus-5-5`, `claude-sonnet-5-5`. "Effort" is the Claude Code reasoning level (low / medium / high).

---

## For Andrew (plain English)

We're adding two seasonal games to the Venue Home page:

- **Super Bowl Squares**: one shared 10×10 board per venue. Guests claim up to 2 squares each, and everyone can
  see who holds every square. Shortly before
  kickoff the app draws the numbers at random. Whoever holds the square matching the last digit of each team's score
  at the end of Q1, halftime, Q3 and the final wins venue points (25/25/25/50), plus a Prize if the partner set one
  up. If nobody holds the winning square, nobody wins that moment.
- **March Madness Brackets**: each guest fills out a bracket at each venue. There are four brackets: men's,
  women's, and a second-chance (Sweet 16) bracket for each. Scoring is 10/20/40/80/160/320 points per correct pick
  by round. Each venue has its own standings, and partners can offer Prizes for 1st / 2nd / 3rd.

Both games run at every venue automatically while in season, with no partner setup. Both show on the TV screen and
on the Partner Dashboard's Results page. Both feed the venue points total, scaled down so they don't swamp nightly
games.

**Deadlines that drive the order:**

| Date (confirm in Phase 0) | Event |
|---|---|
| Sun Jan 31, 2027 | Conference championships. Both teams are known, so the Squares board opens. |
| **Sun Feb 14, 2027** | **Super Bowl LXI. Squares must be live (flag on) by Mon Jan 25.** |
| Sun Mar 14, 2027 | Selection Sunday (both tournaments). Brackets open that evening. |
| Tue Mar 16 – Thu Mar 18 | Opening round: **12 games per tournament** (both expand to 76 teams in 2027). |
| **Thu Mar 18, 2027** | **Men's Round of 64 tips off; men's brackets lock. Brackets must be live (flag on) by Mon Mar 8.** |
| Fri Mar 19, 2027 | Women's Round of 64 tips off; women's brackets lock. |
| Sun Apr 4 / Mon Apr 5, 2027 | Women's final (Columbus) / men's final (Detroit). Last scoring. |

Dates confirmed in Phase 0 (NCAA.com 2027 schedules, Super Bowl LXI = Feb 14, 2027 at SoFi). The NFL feed has the
2026 regular season ending Jan 10, 2027; the postseason rows don't exist yet.

**Data cost: no new subscription.** On 2026-10-19 the existing BallDontLie key returned the men's and women's
bracket feeds (the paid "GOAT" tier, $39.99/mo per sport) and NFL quarter-by-quarter scores. Each bracket feed is one
request. Running costs are estimated in §6.

**Needs you:** for Squares, the rehearsal phone pass (6.8) and the launch (6.9) (6.1–6.4 were pushed and deployed
2026-10-21). Brackets launched 2026-10-21 (10.8); nothing needed from you until Selection Sunday, Mar 14 (10.9). Your §7
answers are recorded in §1 (items 9–15).

---

## 1. Decisions already made (Andrew, 2026-10-19) — do not re-ask

| # | Decision |
|---|---|
| 1 | Squares: **one shared 10×10 board per venue**, first come first served, with a per-player cap. Numbers drawn at a set time before kickoff. |
| 2 | Squares: **Super Bowl only** (no playoff or regular-season boards in v1). |
| 3 | Squares win: **venue points per quarter (Q1, half, Q3, final) + an optional partner Prize** through the existing Prizes wizard. |
| 4 | Both games are **automatic at every venue** in season (like Pick 'Em). No partner opt-in setting. |
| 5 | Brackets: **one bracket per player per venue** (not one global bracket). |
| 6 | Bracket scoring: **standard doubling** (10/20/40/80/160/320, max 1,920). Tiebreaker: championship-game total points. |
| 7 | Both games **feed the venue points total, scaled** (scale: decision 11), and each game also has its own standings. |
| 8 | In v1: **TV screen view, Partner Results page, women's tournament, second-chance (Sweet 16) bracket.** |

Answers to the §7 questions (Andrew, 2026-10-19):

| # | Decision |
|---|---|
| 9 | **Names:** use the real names ("Super Bowl Squares", "March Madness") for now; change later if it becomes a problem. Keep every on-screen name in one copy file so a rename is one edit. |
| 10 | **Legal:** venue Prizes for free games are OK in every state we operate in. |
| 11 | **Points:** Squares 25 each for Q1, halftime, Q3, and 50 for the final. Brackets = bracket points ÷ 10 (max 192 main, 128 second chance). |
| 12 | **Card windows:** Squares Feb 1–15, 2027. Brackets Mar 14–Apr 6, 2027, with an "Opens Selection Sunday" teaser card from Mar 1. |
| 13 | **Squares cap: 2 per player** (not 5). |
| 14 | **Empty winning square: nobody wins** that moment (no roll-forward, no reversed digits). |
| 15 | **Every square's owner is visible to everyone** — players see the whole board with usernames, and partners see every owner. |

Implied by existing rules (CLAUDE.md), also not up for debate:
- Free to play. There is no player payment anywhere in the app.
- On-screen wording says **Prize**, never "Reward".
- Text is never smaller than 12px.
- The native app gets both games automatically: they're player pages, not `/owner/*`.
- Each game is behind its own reversible `NEXT_PUBLIC_*` flag, off by default.

## 2. Facts found while planning (verified 2026-10-19)

- **Bracket feed:** `GET /ncaab/v1/bracket?season=2025` and `/ncaaw/v1/bracket?season=2025` each return **67 games in
  one request** (round 0 = First Four ×4, rounds 1–6 = 32/16/8/4/2/1). Fields: `game_id, season, round,
  bracket_location, date, location, status, status_state, status_detail, home_team{id, seed, score, winner, …},
  away_team{…}`. Note: `season=2025` is the **2026** tournament, so the 2027 tournament is `season=2026`.
- **The feed has no region names.** In round 1, `bracket_location` 1–8, 9–16, 17–24 and 25–32 are the four regions
  (1v16, 8v9, 5v12, 4v13, 6v11, 3v14, 7v10, 2v15 in each), and `location` is the host city, not the region. Region
  names (East/West/South/Midwest) and which regions meet in each national semifinal must come from somewhere else.
  Phase 0 decides where: an admin entry on Selection Sunday, or derived from the round-4 site.
- **Unknown until March 2027:** how the feed shows a round-1 slot whose team is still a First Four winner, and how far
  ahead of Selection Sunday the bracket appears. The engine must accept an empty team in a slot, and admins need a
  fix-up tool (Phase 7).
- **NFL feed:** `/nfl/v1/games?seasons[]=2025&postseason=true` has the Super Bowl as `week: 5, postseason: true` with
  `home_team_q1..q4, home_team_ot` and visitor equivalents. **Trap:** a quarter where a team scored 0 comes back
  `null` (2026 SB: Patriots q1–q3 `null`, q4 13, total 13). So `null` means 0 only once a later quarter or the final
  is known. While the game is live, `null` can also mean "not played yet". Phase 0 must capture live snapshots to learn
  how the feed reports the current quarter.
- **The existing BDL webhook** (`app/api/webhooks/balldontlie/route.ts`) handles NBA/MLB player events only. Neither
  game can rely on it.
- **Venue Home today:** every card in `VENUE_HOME_GAME_KEYS` (`lib/venueGameCards.ts`) always shows. Nothing turns a
  card on and off by season, so Phase 1 builds that. Order: `VENUE_HUB_GAME_ORDER` in
  `components/venue/VenueHubClient.tsx`.
- **Venue points** live on the venue-scoped `users.points` row and are credited through RPCs (e.g.
  `claim_pickem_points`). Bracket and Squares credits need the same once-only guarantee.

## 3. Game rules (what Phase 2 / Phase 7 build)

### Squares
- One board per venue for the Super Bowl. Columns = AFC team's last digit, rows = NFC team's last digit. Axis labels
  use the real team names once known.
- Opens when the card window opens (Feb 1). A player claims up to **2** squares and can release a square until
  lock.
- **Lock + draw at kickoff − 30 min.** The server draws two random permutations of 0–9 (`crypto`), stores them and
  shows them. Nobody sees numbers before claiming. Unclaimed squares stay empty.
- **Scoring moments:** end of Q1, halftime, end of Q3 and final (OT counts toward final), using **cumulative** score
  digits. A quarter is confirmed the way Bingo confirms a final: the feed must show the game past that point, held for
  60 seconds (`lib/sportsBingoSettlement.ts` pattern).
- **Empty winning square:** nobody wins that moment (Andrew). Nothing rolls forward.
- **Axes come from `conference`, never home/away:** columns = AFC, rows = NFC. The Super Bowl's designated home team
  alternates by year (AFC was home in Feb 2026).
- A player can win more than one moment.

### Brackets
- Four tournaments per year: men's main, women's main, men's second chance, women's second chance. One entry per
  player per venue per tournament.
- **Main bracket:** 63 picks, opens Selection Sunday, locks at the first Round-of-64 tip **of that tournament**
  (men's and women's lock on different days). In 2027 there are **12** opening-round games per tournament, not 4, so
  up to 12 round-1 slots are "A / B" pairs on Selection Sunday. An opening-round slot shows
  "Team A / Team B", and picking it means picking whichever of the two wins (ESPN's convention).
- **Second chance:** 15 picks from the Sweet 16, opens when the Round of 32 ends and locks at the first Sweet 16 tip.
  Same per-round values (40/80/160/320).
- **Copy picks:** because entries are per venue, a regular at three bars gets a one-tap "Copy my picks from <Venue>"
  button. Same picks, separate entries.
- Graded as each game goes final. Standings = points, then tiebreaker distance, then earliest submit.

## 4. Phases

| Phase | What | Model | Effort | Size |
|---|---|---|---|---|
| 0 | Data spike: fixtures, feed traps, confirm dates | Opus 5.5 | medium | 1 session + 1 live Sunday |
| 1 | Shared foundation: seasonal cards, game keys, flags, scaled points credit | Opus 5.5 | high | 1–2 sessions |
| 2 | Squares engine: tables, claim RPC, draw, settlement, admin panel | Opus 5.5 | high | 2 sessions |
| 3 | Squares player screens | Sonnet 5.5 | high | 2 sessions |
| 4 | Squares Prizes + Results page | Opus 5.5 | high | 1–2 sessions |
| 5 | Squares TV view | Sonnet 5.5 | medium | 1 session |
| 6 | Squares review, rehearsal, launch (by Jan 25): review done; fixes and launch are 6.1–6.9 below | Opus 5.5 | high | 1–2 sessions + Andrew |
| 7 | Bracket engine: 4 tournaments, sync, grading, admin fix-ups | Opus 5.5 | high | 2–3 sessions |
| 8 | Bracket player screens: fill out, copy, view, standings | Sonnet 5.5 | high | 2–3 sessions |
| 9 | Bracket Prizes + Results + TV | Opus 5.5 (9a) / Sonnet 5.5 (9b) | high / medium | 2 sessions |
| 10 | Bracket review, replay rehearsal, launch (by Mar 8), live watch: review done; fixes and launch are 10.1–10.9 below | Opus 5.5 | high | 1–2 sessions + Andrew |
| 11 | Post-season usage vs estimate, clean-up | Sonnet 5.5 | low | 1 session |

### Phase 0 — Data spike (Opus 5.5 · medium)
- Save fixtures under `tests/fixtures/squares/` and `tests/fixtures/brackets/`: the 2026 Super Bowl record, the full
  2025-season men's and women's bracket responses, and the NCAAB `/games` records for the same game ids.
- **Live NFL capture:** on one Sunday (any regular-season game), poll that game once a minute from kickoff to final
  (≈200 requests). Record what `status`/`status_detail` say at each quarter break, and when q-fields go from `null` to
  numbers. This decides the quarter-confirmation rule.
- Decide where region names and Final Four pairings come from (§2). Map `bracket_location` per round into a fixed
  63-slot tree (`slot → child slots`) and prove it against the 2025 fixture.
- Confirm the §0 dates from the feeds or the leagues' published schedules.
- Out of scope: any production code.

### Phase 1 — Shared foundation (Opus 5.5 · high)
- **Seasonal cards:** one new file, `lib/seasonalGames.ts`, holds each seasonal game's card window as plain dates.
  Showing or hiding a card is a pure date check, so the high-traffic hub makes **zero extra requests**. Add
  `"squares"` and `"bracket"` to `VenueGameKey`, `VENUE_GAME_CARDS`, `VENUE_HOME_GAME_KEYS`,
  `VENUE_HUB_GAME_ORDER`, the AppBar title map, `GameChrome` and `GameIdentityPanel` (statement layout:
  add to `STATEMENT_LAYOUT_GAMES`). Copy goes in `lib/venueGameCards.ts`.
- **Flags:** `NEXT_PUBLIC_SQUARES_ENABLED` and `NEXT_PUBLIC_BRACKETS_ENABLED`, one reader each (`lib/seasonalGames.ts`).
  Off = no card, the routes 404, inert. A card shows only when its flag is on and today is inside its window.
- **Scaled points credit, one home:** `lib/seasonalPoints.ts` plus a migration with a service-only RPC
  `credit_seasonal_points(user_id, source, source_key, points)`. Its ledger has a unique `(source, source_key)`, so a
  retried settlement never pays twice. It adds to `users.points` in the same transaction. Scale constants live in the
  same file (decision 11).
- **Account deletion:** every new table that references `users` must be handled in `delete_player_account`, through a
  new migration that replaces the function. `tests/account-deletion-contract.test.ts` fails until it is. Then run
  `npm run test:account-deletion-sql`.
- **Grants:** every new table gets an explicit `service_role` grant (`supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`).
- Add `ChallengeGameType` values for both games (`types/index.ts`).
- Legal: add the two games to the official contest rules (`lib/legalInfo.ts`, `/rules`).

### Phase 2 — Squares engine (Opus 5.5 · high)
- Tables (proposal):
  - `squares_events`: season, BDL game id, teams, lock time, drawn digits, per-moment status.
  - `squares_boards`: one per venue per event, created lazily on first open.
  - `squares_claims`: board, cell 0–99, venue user id, unique `(board, cell)`.
  - `squares_results`: moment, winning cell, user, points credited.
- **Claim/release RPC:** a count-guarded insert under a per-board advisory lock, the same pattern as
  `award_cycle_winner`. It enforces the cap, the lock time and cell uniqueness. Never a TypeScript read-then-write.
- **Draw:** a cron-driven step at lock time. It is idempotent: it draws once and never re-draws.
- **Settlement:** one BDL request per run, **only inside the game window** (lock → final + 3 h). Each confirmed moment
  is graded for every board in one set-based SQL statement, then credits go through `credit_seasonal_points`. No
  per-board loops calling the API. Hook it into an existing every-minute cron (`/api/cron/pickem-settle`) behind a
  date check that costs nothing outside the window. A new `vercel.json` entry needs Andrew's explicit OK.
- **Event auto-create:** the event row is created from the NFL feed once the Super Bowl matchup exists. An admin panel
  shows status and has fix-ups: set the game id, move the lock time, and void and re-grade a moment (logged).
- Unit tests replay the Phase 0 fixtures, including null-quarter and OT cases.

### Phase 3 — Squares player screens (Sonnet 5.5 · high)
- Route `/squares` with `GameLandingExperience` + tutorial cards (statement layout), the venue-home card, and the
  return transition.
- **The grid on a phone:** at 289 px wide, a cell is about 26 px, too small for names at 12px. So cells show colour
  only: mine, taken, open, winner. Tapping a cell opens a small sheet with the owner's username (every owner is
  public, decision 15). Check at 350 px and 289 px.
- Before lock: claim/release with haptics (`haptic()` only) and a "x of 2 used" line. After lock: digits on the axes,
  live score, the current leading square, and each moment's winner.
- Every closable popup calls `useNativeBackHandler` and is added to `tests/native-back-review-fixes.test.ts`.
- **Freshness without cost:** while the game is live, the score comes from one shared endpoint that every venue reads,
  CDN-cached for 15 s (`s-maxage`, not user-specific). The board (per venue) is polled every 30 s only while the page is
  open and before lock. See §6.

### Phase 4 — Squares Prizes + Results (Opus 5.5 · high)
- New entry in `lib/rewardDefinitions.ts` (follow `AGENTS.md`). The partner chooses which moments pay a Prize (any of
  Q1 / half / Q3 / final). Each moment is one winner, awarded through `award_cycle_winner`. No points target, no
  minimum players. If `guardRewardWizardStep` would show `players`, skip it. `CreateRewardWizard` stays one shared
  component.
- Results page: register `squares` in `lib/results/competitions.ts` (`hasBreakdown: false`), add an adapter, and add a
  placement rule (Prize → that game's card). The privacy contract still holds: no player ids leave the server.

### Phase 5 — Squares TV view (Sonnet 5.5 · medium)
- During the event window the venue screen shows the grid, digits, live score, leading square and moment winners.
  It replaces the idle attract screen, and scheduled Live Trivia still wins. Reuse the existing screen status polling.
  Add no new per-TV request loop.

### Phase 6 — Squares review, rehearsal, launch (Opus 5.5 · high)
**Phase 6 itself (done 2026-10-19):** `/code-review high` over Phases 0–5 (`863a9b6~1..01b87ad`), each finding checked
against the code and production data, and the device checklist written
(`docs/squares-and-brackets-device-checklist.md`, section A). Findings are in §13. Per Andrew (2026-10-19), they are
**not** patched in place: each problem gets a designed fix, as one of the sub-phases below. Order matters: **6.1 first
and on its own**, because it is a production problem today; 6.2 → 6.3 → 6.4 in any order after it (6.3 uses 6.2's
migration); then 6.5–6.9.

| Sub-phase | What | Model | Effort | Needs Andrew |
|---|---|---|---|---|
| 6.1 | Each prize sweep pays only its own kind of prize (**live problem**) | Opus 5.5 | medium | push + deploy |
| 6.2 | Squares event lifecycle: rehearsal events, archive, late voids (one migration) | Opus 5.5 | high | `supabase db push` |
| 6.3 | Paying winners: chunked writes, stuck results, no idle reads | Opus 5.5 | medium | — |
| 6.4 | Player screen after the final keeps up with a void | Sonnet 5.5 | medium | — |
| 6.5 | Quarter rule checked against the live captures (part 1 done 2026-10-21, §28) | Opus 5.5 | medium | Mac awake Oct 22 |
| 6.6 | Re-review of 6.1–6.5 (`/code-review high`) — **done 2026-10-21**, findings §29 | Opus 5.5 | high | — |
| 6.6.1 | A leftover event (rehearsal, or last season's Super Bowl) never blocks the season — **built 2026-10-21**, §30 | Opus 5.5 | medium | — |
| 6.6.2 | Finished-game screen: no board re-read loop | Sonnet 5.5 | low | Built 2026-10-21 |
| 6.6.3 | Settlement keeps paying what's owed after the watch; rehearsal points only at hidden venues | Opus 5.5 | medium | Built 2026-10-21 |
| 6.6.4 | Tidy-ups: misplaced doc comment, one "blocked result" filter | Sonnet 5.5 | low | Built 2026-10-21 |
| 6.7 | Rehearsal on `venue-hightop-test` with a real NFL game — **set up 2026-10-21** (KC @ SEA, Oct 25); live run pending | Opus 5.5 | high | Preview env vars, phone pass |
| 6.8 | Andrew's phone + TV pass (checklist section A) | — | — | yes |
| 6.9 | Launch: flag on + redeploy by **Mon Jan 25, 2027**; watch Feb 14 | Opus 5.5 | medium | yes |

#### 6.1 — Each prize sweep pays only its own kind of prize (Opus 5.5 · medium) — do first
- **Problem (§13 F1):** the Live Trivia "winner of the game" sweep (`resolveGameWinnerRewards`,
  `lib/liveTriviaWinnerRewards.ts`) keeps every active `game_winner` prize at the venue and never checks
  `rewardDefinitionId`. A Squares prize is `game_winner` with `gameWinnerSlots: null` (= every game), so the next Live
  Trivia game at that venue would win it, and the sweep would then deactivate it before the Super Bowl. **The same gap
  exists today for the NFL "most picks" weekly prize at Pacific Street** (`ceceade0-…`, active since 2026-10-02,
  slots null, recurring weekly). Only its 3-player minimum has kept trivia winners from receiving it; the first
  trivia game there with 3+ players would award it, every week.
- **Solution:** one predicate `isLiveTriviaGameWinnerCampaign(campaign)` in `lib/liveTriviaWinnerRewards.ts`, the
  mirror of `isNFLWeekWinnerCampaign`: active, no winner, `game_winner`, `rewardDefinitionId ===
  "live_trivia_challenge"` (a named constant, like `NFL_PICKEM_REWARD_DEFINITION_ID`), non-empty `venueIds`. The sweep
  filters with it. Production on 2026-10-19 has no `game_winner` prize with a null definition, so the strict check
  drops nothing real. Audit the other `awardCycleWinner` callers (`lib/nflPickEmWinnerRewards.ts`,
  `lib/squaresPrizeAwards.ts`, any ranked-places sweep in `lib/challengeCampaigns.ts`) and give each the same
  own-definition guard.
- **Tests:** behaviour: a finished trivia game with 3+ players does not award a Squares prize or an NFL prize at the
  same venue, and still awards the Live Trivia one. Contract test `tests/prize-sweep-ownership-contract.test.ts`:
  every file that calls `awardCycleWinner` filters on its own definition id.
- **Ship it alone:** no migration. Commit, then ask Andrew to push and deploy before the next Pacific Street trivia
  night with 3+ players (weekly Friday game; next is **Fri Oct 23**). Afterwards check that the NFL prize's
  `challenge_cycle_winners` stays empty across a trivia night.
- **Built 2026-10-19 (committed locally, not deployed):** `isLiveTriviaGameWinnerCampaign` +
  `LIVE_TRIVIA_REWARD_DEFINITION_ID` (`lib/rewardDefinitions.ts`); the weekly-places sweep and its backfill got the
  same check (`isLiveTriviaRankedCampaign`); Squares got an in-memory check beside its filtered read; NFL was already
  guarded. The points-target path stays routed by game type (legacy points targets have no definition). Contract test
  `tests/prize-sweep-ownership-contract.test.ts`. Detail: `docs/squares-and-brackets-plan_PHASE_6.1_HANDOFF.md`.

#### 6.2 — Squares event lifecycle: rehearsal events, archive, late voids (Opus 5.5 · high)
- **Problems (§13 F3, F4, F5):** a rehearsal on any regular-season game pays real partner Squares prizes (and the
  Super Bowl pays them again); archiving the event during Feb 1–15 lets discovery re-create the same Super Bowl as a
  fresh, empty event that draws and grades at once, blanking every board; a void more than 12 h after kickoff is never
  re-graded although the admin message says it will be. Also, the TV read and settlement can't run outside Feb 1–15
  without the public flag, so a December/January rehearsal can't exercise them as built.
- **Migration (one new file; PGlite proof in `npm run test:squares-sql`; Andrew runs `supabase db push`):**
  - `squares_events.purpose text not null default 'super_bowl' check (purpose in ('super_bowl', 'rehearsal'))`.
    Production has 0 events (checked 2026-10-19), so no backfill.
  - `squares_events.reopened_at timestamptz`: set by `squares_void_moment` in the same write that clears
    `completed_at` (replace the function in the new file; never edit the old migration).
  - `squares_results.credit_blocked_at timestamptz` + `credit_blocked_note text` (used by 6.3; kept in this one
    migration so Andrew pushes once).
  - Replace `squares_claim`: on a `rehearsal` event, a claim at a venue that is not `hidden = true` returns a new
    outcome `rehearsal_only`. **This is the main guard**: a rehearsal can never create a board, points, a Prize or a
    Results row at a real venue.
- **Code:**
  - Who decides `purpose`: automatic discovery (the season's Super Bowl) → `super_bowl`; admin "create from game" →
    `super_bowl` only when that game is the season's Super Bowl (postseason, week 5), otherwise `rehearsal`. The admin
    panel shows a REHEARSAL badge. The claim route maps `rehearsal_only` to plain copy.
  - Prizes, as a second guard: `squaresPrizeCoversEvent` pays on a `rehearsal` event only at a hidden venue (one
    extra read of `venues.hidden`, only for a rehearsal event with a winner).
  - Discovery never re-creates a game that already has an archived event (one read by `bdl_game_id`, only on the
    15-minute discovery runs). An admin can still create it explicitly.
  - Archive of a drawn `super_bowl` event is refused until the card window has closed (after Feb 15, Eastern), with
    the reason in the panel: players' screens read the current event, so archiving early blanks them. Before the draw,
    archive stays allowed (wrong-game fix-up; `set_game` usually suffices).
  - Late voids: the tick keeps reading the feed while `completed_at` is null and `now − reopened_at <
    SQUARES_POST_FINAL_WATCH_MS` (3 h), even past the 12 h no-final deadline. Admin message: "It will re-grade from
    the feed within the next few minutes; if the feed no longer shows this game, enter the scores instead."
  - Rehearsal switch, one reader `isSquaresRehearsalEnabled()`: settlement, the board/score/claim routes, `/squares`
    and the TV read (`lib/squaresTvRead.ts`) run outside the window when the public flag AND the rehearsal switch are
    both on. Rehearsal never auto-discovers (no Super Bowl in the feed yet); the event is created by an admin.
    Recommended setup for 6.7: both vars on **Preview only** for the UI, and on **Production** only the server-side
    `SQUARES_REHEARSAL_ENABLED` plus a settlement gate that accepts the switch alone, because Vercel crons run only on
    Production. Decide the exact gate in this phase and record it; the public flag must never be on in Production
    before 6.9, or the Squares prize appears in every partner's wizard (`isSquaresPrizeOffered` has no start date).
- **Tests:** SQL (rehearsal claim refused at a visible venue, accepted at a hidden one; void sets `reopened_at`);
  unit (purpose decision, discovery skip, archive refusal, late-void tick reads the feed, prize guard).
- **Built 2026-10-19 (committed locally; migration not applied, not deployed).** Gate decided: the settlement runs on
  `SQUARES_REHEARSAL_ENABLED` ALONE (`squaresSettlementMode` = `rehearsal`: no discovery, so one event read per cron
  minute with no event), so Production's cron drives a rehearsal with the public flag off. The TV read needs the public
  flag AND (window or switch) (`isSquaresServerLive`). The player routes and `/squares` were already gated on the public
  flag only, so they work on a Preview with it on — unchanged. Also: `set_game` refuses a change of purpose (a Super
  Bowl event re-pointed at a regular-season game would have kept playing at every venue); a late void past the
  deadline is read at the post-final pace (every 5 min), not every minute; the void message says "press Run settlement
  now" when the settlement is off. Detail: `docs/squares-and-brackets-plan_PHASE_6.2_HANDOFF.md`.

#### 6.3 — Paying winners: chunked writes, stuck results, no idle reads (Opus 5.5 · medium)
- **Problems (§13 F2, F7, F8, F9):** `payUnpaidSquaresResults` marks up to 1,000 ids in one `.in()` (PostgREST URL
  limit ≈ 150 UUIDs), so a big moment can never be marked paid and is re-sent every minute; a result whose credit key
  is already paid to someone else (only possible through a bug) is re-sent forever and blocks archive; settlement runs
  three empty reads every minute for days after the game; a stale comment says coupons are never taken back.
- **Solution:**
  - Mark paid in chunks of 150 (share one constant with `PRIZE_STAMP_CHUNK` in `lib/squaresPrizeAwards.ts`, e.g.
    `POSTGREST_ID_CHUNK` in a small shared module); keep `PAY_PER_RUN` but never send an id list over the chunk size.
  - A result answered `already_credited` to another user, or `user_not_found`, is stamped `credit_blocked_at` + a
    note (6.2's columns), logged once (`[Squares] credit-blocked`), and excluded from the unpaid read. The admin panel
    shows blocked results; Archive counts them separately ("1 result needs a look", not "unpaid").
  - In `tick`, return before `settleSquaresWinners` once the watch is over or past the no-final deadline (and no
    `reopened_at` watch is running). Admin actions keep calling it directly, so an admin fix still pays.
  - Fix the `squaresPrizeCycleStart` comment in `lib/squaresPrizes.ts` (a void now takes back an unused coupon).
- **Cost after:** zero Squares reads per cron minute once the event's watch has ended (today ≈ 3 × 1,440 per day
  until Feb 15).
- **Built 2026-10-19 (committed locally, not deployed; no migration).** `lib/postgrestIds.ts` (`POSTGREST_ID_CHUNK`,
  `chunkIds`) is used by the mark-paid and block writes, both prize stamps, the rehearsal venues read — and
  `listActiveSquaresPrizeCampaigns`, whose `.overlaps("venue_ids", …)` sent every winning venue (up to 500) in one URL
  (same bug class as F2, found here; now one read per 150 venues, deduped, oldest first). Blocked results:
  `squaresCreditBlockNote` (already paid to a different player, or `user_not_found`; an `already_credited` with no
  visible owner is retried, not blocked); the admin panel shows "N result(s) need a look" with the first 10 rows;
  Archive refuses only on unpaid (blocked excluded) and names the blocked count. Idle: `idleReason` in the tick
  (`watch_over` / `no_final_deadline`, not during a late-void watch, never with `force`). Honest cost note: the one
  event read per cron minute remains (≈ 1,440/day until Feb 15); the three settlement reads are gone. Detail:
  `docs/squares-and-brackets-plan_PHASE_6.3_HANDOFF.md`.

#### 6.4 — Player screen after the final keeps up with a void (Sonnet 5.5 · medium)
- **Problem (§13 F6):** at phase `complete`, `useSquaresData` stops reading; an admin void later changes the winners
  but open screens keep the old ones until reloaded.
- **Solution:** while `complete`, read the shared CDN-cached score (`/api/squares/score`) every 5 min while the page
  is visible and once on returning to the tab; if the revision differs, re-read the board (the existing path). Add
  `gradeNo` to `squaresRevision` so a re-grade is always a new revision. Cost: CDN hits (one origin read per 15 s
  nationwide at most), no per-player function calls. Pin the cadence in `tests/squares-screen.test.ts`.
- **Built 2026-10-19 (committed locally, not deployed; no migration).** `SQUARES_COMPLETE_POLL_MS` (300 s, `lib/squaresView.ts`);
  at `complete`, `useSquaresData` calls `fetchScore` when 5 min have passed or the tab returns (the existing
  revision check then re-reads the board); hidden tab reads nothing. `gradeNo` is now in both payloads' moment `result`
  (`lib/squaresBoard.ts`, `lib/squaresScore.ts`) and in `squaresRevision` (`winningCell#gradeNo`). Tests: screen cadence +
  re-grade re-read in `tests/squares-screen.test.ts`, revision in `tests/squares-view.test.ts`. Detail:
  `docs/squares-and-brackets-plan_PHASE_6.4_HANDOFF.md`.

#### 6.5 — Quarter rule checked against the live captures (Opus 5.5 · medium)
- Phase 2 §8.1, still open. Pollers PID 71943 (WSH @ SF, `1392308`, Oct 19 8:15 PM ET) and 71944 (NE @ CHI,
  `1392309`, Oct 22) write `tests/fixtures/squares/nfl-live-capture-<id>.json`; the Mac must stay awake. Run
  `npx vitest run tests/squares-engine.test.ts` (it replays any capture), adjust `quartersFinishedFromStatus` in
  `lib/squares.ts` if the live `status` strings differ, and record the real strings in §8. If a capture failed,
  re-run `node --env-file=.env.local scripts/capture-nfl-live-game.cjs <id>` on a later game.

#### 6.6 — Re-review (Opus 5.5 · high)
- `/code-review high` over the 6.1–6.5 commits. New findings become 6.6.1, 6.6.2, … in the same style (designed fix,
  not an in-place patch).
- **Done 2026-10-21 (docs only):** reviewed `9c8ebfe`, `4a565a8`, `3c69e29`, `c43fa66`, `3d88939` (6.1–6.5 part 1;
  6.5 part 2 doesn't exist yet). 9 findings, each checked against the code and the feed fixtures: 6 confirmed, 3
  rejected. Findings §29; fixes 6.6.1–6.6.4 below; all four before the 6.7 rehearsal (6.6.1 also before 6.9). Handoff:
  `docs/squares-and-brackets-plan_PHASE_6.6_HANDOFF.md`. If 6.5 part 2 changes `quartersFinishedFromStatus`, that
  change gets its own short review at the end of part 2. It doesn't reopen 6.6.

#### 6.6.1 — A leftover event never blocks the season (Opus 5.5 · medium) — §29 S1, S2
- **Problems:** (S2) only one event can be current (`squares_events_one_current`), and the settlement discovers the
  Super Bowl only when there is none. A 6.7 rehearsal left un-archived is still current on Feb 1. Discovery never
  runs, every claim at a real venue answers `rehearsal_only`, and the Super Bowl board never exists. Only a CLAUDE.md
  line guards this. (S1) `squaresArchiveRefusal` checks today against the CURRENT window constant, not the event's
  season. Once Phase 11 rolls the window to Feb 2028, a drawn Feb 2027 Super Bowl that was never archived can't be
  archived until Feb 16, 2028. "discover" / "create_from_game" refuse while it is current, so nothing can replace it
  all season.
- **Solution (no migration):**
  - One pure predicate `isStaleSquaresEvent(event, season)` in `lib/squares.ts`: `purpose === "rehearsal"` or
    `event.season !== season`. Unit-tested.
  - In `tick` (`lib/squaresSettlement.ts`), **season mode only**: a current event that is stale is archived by the
    run itself, in a write guarded `.eq("id", …).is("archived_at", null)`. The run then logs `[Squares]
    stale-event-archived` with `{ eventId, purpose, season }`, adds a `squares_admin_log` row (actor `auto`, reason
    "Season opened: replaced by this season's Super Bowl"), and continues into `discoverEvent` in the same run. Safe:
    a rehearsal only ever had boards at hidden venues, and an old season's window is closed. Unpaid rows on it stay
    as they are (same as a manual archive of a rehearsal). Rehearsal mode never archives anything.
  - `squaresArchiveRefusal` refuses only for this season's drawn Super Bowl: `purpose === "super_bowl" && drawnAt &&
    event.season === squaresSeason() && !isSquaresWindowClosed(now)`. Message unchanged.
  - Admin `create_from_game` refuses a `rehearsal` while `squaresSettlementMode(now) === "season"` (409: "Squares is
    live for the Super Bowl until <closesAfter>; rehearse after the window."). Otherwise the next run would archive it.
  - Keep the 6.9 "archive the rehearsal first" step as a belt-and-braces check, and change its wording to say the cron
    now does it if forgotten.
- **Cost:** none in steady state. One guarded update + one log insert, at most once per season.
- **Built 2026-10-21** as designed (§30). Handoff `docs/squares-and-brackets-plan_PHASE_6.6.1_HANDOFF.md`.
- **Tests:** settlement: season mode with a current rehearsal → archived, then discovery runs in the same run;
  season mode with last season's Super Bowl → same; rehearsal mode with a rehearsal → untouched; season mode with
  this season's Super Bowl → untouched. Admin: archive of a drawn previous-season Super Bowl allowed inside the next
  window; rehearsal create refused in season mode.

#### 6.6.2 — Finished-game screen: no board re-read loop (Sonnet 5.5 · low) — §29 S4
- **Problem:** at phase `complete`, `useSquaresData`'s 5 s tick re-reads the board whenever the board's revision
  differs from the held score's, and only otherwise reads the score. If the board is NEWER than the CDN-cached score,
  the mismatch never clears: the board read is uncached and the score is up to 15 s stale. Example: a void, then a
  re-grade the next minute; the 5-minute score poll returns the cached "voided" copy, and its re-read returns the
  re-graded board. That tab then re-reads the board (~5 DB queries) every 5 s for as long as it is open, which breaks
  "never poll the board per player after the lock".
- **Solution:** the `complete` branch only reads the score on its cadence (`force` or `SQUARES_COMPLETE_POLL_MS`).
  The catch-up stays in `fetchScore`, which already re-reads the board once per score read when the revisions
  differ for the same event id. So a mismatch costs at most one board read per score read (every 5 min).
- **Built 2026-10-21** as designed. Handoff `docs/squares-and-brackets-plan_PHASE_6.6.2_HANDOFF.md`.
- **Tests:** `tests/squares-screen.test.ts`. Board revision B with held score A at `complete`: across 1 min of ticks
  there are zero board reads and one score read when the 5 min passes (none sooner). The existing re-grade catch-up
  test still passes.

#### 6.6.3 — Settlement keeps paying what's owed; rehearsal points only at hidden venues (Opus 5.5 · medium) — §29 S5, S6
- **Problems:** (S5) since 6.3 the tick returns before `settleSquaresWinners` once the watch is over (`watch_over` /
  `no_final_deadline`). After that, a credit, prize award or coupon withdrawal that failed is never retried by the
  cron. This covers a failure that outlasts the 3 h watch, and an admin fix-up after the watch whose own settle hit
  an error. `lib/squaresPrizeAwards.ts` still says "retried next run" (lines ~24, ~84, ~112). (S6) the hidden-venue
  check that 6.2 added for a rehearsal applies to Prizes only. `payUnpaidSquaresResults` credits venue points with no
  such check, so a venue un-hidden mid-rehearsal (e.g. a self-serve venue revealed by the Stripe webhook) gets real
  points that a rehearsal awarded.
- **Solution:**
  - S5: while idle, run `settleSquaresWinners` once an hour (`now.getUTCMinutes() === 0`, the same minute as the
    `no-final-deadline` warning), then return with the idle `skipped` reason. The settle is the "anything owed?"
    check: three indexed reads, normally empty. Correct the three comments to "retried by the next run (hourly once
    the watch is over)".
  - S6: for a `rehearsal` event only, `payUnpaidSquaresResults` reads each unpaid row's venue
    (`squares_boards!inner(venue_id)` in the same select). It then reads `venues.hidden` for those venues, chunked by
    `chunkIds`, using the same reader the prize path uses. Share it, don't copy it. Rows at a venue that is not hidden
    (or whose read failed — fail closed: skip this run, don't block) are stamped `credit_blocked_at` with note
    "Rehearsal win at a venue that is no longer hidden." through the existing 6.3 block path. They show in the admin
    panel and never block Archive. A `super_bowl` event adds no reads.
- **Cost:** S5 adds 3 reads/hour while idle, about 72/day until Feb 15 (vs ≈ 4,300/day before 6.3). S6 adds one
  venues read per pay run with unpaid rows on a rehearsal event, so zero in season.
- **Tests:** settlement: idle at minute 0 → settle runs (credit retried); idle at minute 7 → no settle reads;
  rehearsal unpaid row at a visible venue → blocked with the note, at a hidden venue → paid; Super Bowl event → no
  venues read.
- **Built 2026-10-21** as designed. The shared reader is `readHiddenVenueIds` (`lib/squaresStore.ts`), used by both
  `payUnpaidSquaresResults` and `awardSquaresPrizes`. `payUnpaidSquaresResults` now takes the event
  (`{ id, purpose }`), not an id. Note constant `SQUARES_REHEARSAL_VISIBLE_VENUE_NOTE`. A venue the read doesn't
  return counts as not hidden (blocked). The `no-final-deadline` warning moved inside the idle minute-0 branch
  (same minute, same once-an-hour). Handoff `docs/squares-and-brackets-plan_PHASE_6.6.3_HANDOFF.md`.

#### 6.6.4 — Tidy-ups (Sonnet 5.5 · low) — §29 S8, S9
- S8: in `lib/liveTriviaRankedRewards.ts`, 6.1 inserted `isLiveTriviaRankedCampaign` (with its doc) between
  `rankedRewardConfigError`'s doc block and the function. Move that doc block back above `rankedRewardConfigError`.
- S9: the "blocked result" filter (`credit_blocked_at` not null, `credited_at` null, `voided_at` null) is written
  twice in `lib/squaresAdmin.ts` (`countBlockedResults` and the overview's blocked select). Put it in one small
  query helper that both use, next to the `unpaidOnly` filter in `countRows`.
- No behaviour change. Run the existing tests.

#### 6.7 — Rehearsal (Opus 5.5 · high)
- Needs 6.2's migration applied and its rehearsal gate deployed. Pick a December 2026 game (regular season ends
  Jan 10, 2027; leave slack before Jan 25). Admin creates a `rehearsal` event from that game at hidden venue
  `venue-hightop-test`, with a test Squares prize there. Run claim → lock → draw → live → each moment graded →
  points → prize coupon → Results → TV, plus one void + re-grade. Record actual BDL requests, cron actions and DB
  reads against §6. Andrew does checklist section A on the Preview during it.
- **Part 1 (setup) done 2026-10-21.** Andrew chose KC @ SEA (BDL `1392321`, Sun Oct 25, 2026, kickoff 00:20Z Oct 26)
  over a December game. Event `6f7c7584-…` (rehearsal), test prize `0289f9d9-…` (all four moments, $10), 46 test
  players hold 92 squares. Production's cron drives it on `SQUARES_REHEARSAL_ENABLED` alone (verified: it stamped the
  event a minute after the deploy). Preview `hightop-challenge-p3267il9b` (branch `squares-rehearsal`). Run sheet
  for part 2: `docs/squares-and-brackets-plan_PHASE_6.7_HANDOFF.md` §6.

#### 6.8 — Phone + TV pass (Andrew)
- `docs/squares-and-brackets-device-checklist.md` section A, during 6.7. Any failure becomes 6.8.x.

#### 6.9 — Launch (Opus 5.5 · medium)
- Turn on `NEXT_PUBLIC_SQUARES_ENABLED` in Production and redeploy by **Mon Jan 25, 2027**; bump
  `LEGAL_LAST_UPDATED`; turn the rehearsal switch off; **archive the rehearsal event first** (belt and braces: since
  6.6.1 the cron archives a leftover rehearsal itself on the first season-mode run, but archiving by hand means no
  minute of Feb 1 shows the rehearsal board). On Jan 31 confirm the event is discovered with the right AFC/NFC
  axes. Watch logs on Feb 14 and record actual request counts against §6.

### Phase 7 — Bracket engine (Opus 5.5 · high)
- Tables (proposal):
  - `bracket_tournaments`: gender, season, kind main/second_chance, opens/locks, region names, status.
  - `bracket_games`: the 63 slots, teams, seeds, winner, tip time.
  - `bracket_entries`: venue user, tournament, **picks as one compact array**, tiebreaker, score, submitted_at.
    Unique `(user, tournament)`.
- Picks live in one array per entry rather than one row per pick. That's about 20k entry rows instead of 1.3M pick
  rows at 100 venues (§6), and grading is one set-based UPDATE per finished game.
- **Pure logic in `lib/brackets/`:** slot tree, pick validation (a later-round pick must follow from earlier picks),
  scoring, tiebreaker, and "copy picks". The UI only calls these, so Phase 8 has no rules to get wrong.
- **Sync cron:** two requests per run (men's + women's), every 2 min while a game is live, hourly otherwise inside the
  tournament window, and nothing outside it. On each newly final game: grade, recompute affected scores, and credit
  scaled venue points (decision 11) through `credit_seasonal_points`.
- Lock is enforced server-side at the stored lock time (never the client clock).
- Admin panel: tournament status, region names, and fix-ups (set a slot's team, override a result and re-grade, all
  logged), plus a "replay fixture" dry run.
- Tests replay the full 2025 men's and women's fixtures game by game and check the final standings.
- **Built 2026-10-19 (not committed; migration `20261019203858` not applied).** As built and deviations: §14.
  Detail: `docs/squares-and-brackets-plan_PHASE_7_HANDOFF.md`.

### Phase 8 — Bracket player screens (Sonnet 5.5 · high)
- Route `/bracket` with a tournament switcher (Men's / Women's, Main / Second chance) that shows only the open or
  graded ones.
- **Filling it out on a phone:** one region at a time (15 picks), then the Final Four (3 picks). Choosing a later-round
  pick that conflicts with an earlier one clears the later ones (logic from `lib/brackets/`). Progress shows as "41 of
  63". Then the tiebreaker, then Save. Drafts save to the server on each step.
- Read-only bracket view after lock, with right/wrong marks and "still alive" counts. Venue standings with "Find a
  player". "Copy my picks from <Venue>" when the player has an entry elsewhere.
- Same native, back-handler, text-floor and statement-layout rules as Phase 3.
- **Built 2026-10-19 (not committed; no migration).** As built and deviations: §15.
  Detail: `docs/squares-and-brackets-plan_PHASE_8_HANDOFF.md`.

### Phase 9 — Bracket Prizes, Results, TV
- **9a (Opus 5.5 · high):** a reward definition with ranked places 1st/2nd/3rd per tournament at the venue, using the
  existing `players` minimum step. It's resolved when that tournament's final is graded. Results: register `bracket`
  (`hasBreakdown: true`, a player's 63 picks right/wrong) plus a placement rule (week row of the final).
- **9b (Sonnet 5.5 · medium):** TV view in the tournament window: the venue's top 10, today's games, and the biggest
  upset busting brackets. Same no-new-polling rule as Phase 5.
- **Built 2026-10-20 (committed locally; migration `20261019213121` applied).** As built and deviations: §16.
  Detail: `docs/squares-and-brackets-plan_PHASE_9_HANDOFF.md`.

### Phase 10 — Bracket review, rehearsal, launch (Opus 5.5 · high)
**Phase 10 itself (done 2026-10-20):** `/code-review high` over Phases 7–9 (`baeb6e4~1..3273e4d`), each finding
checked against the code, and device checklist section B finished (Prizes, Results, TV, replay). Findings: §17. Same
rule as Phase 6 (Andrew, 2026-10-19): **no in-place patches**. Each problem gets a designed fix as a sub-phase below.
Nothing here is live (the flag is off, and no tournament exists until Mar 14, 2027), so no sub-phase has to ship on
its own. Order: 10.1 first (it touches the same sync/admin code as 10.2 and 10.4), then 10.2, 10.3 and 10.4 in any
order, then 10.5–10.9. **10.1–10.4 must be done before the rehearsal (10.6).**

| Sub-phase | What | Model | Effort | Needs Andrew |
|---|---|---|---|---|
| 10.1 | Admin corrections reach players and stick (§17 B1, B2, B3, B8) | Opus 5.5 | high | `supabase db push` (one small migration) |
| 10.2 | Lock and final-score guards (§17 B5, B6) | Opus 5.5 | medium | — |
| 10.3 | Bracket drafts never drop picks (§17 B4) | Sonnet 5.5 | medium | — |
| 10.4 | TV shows only this venue's games; one home for shared helpers; pay due rounds in one pass (§17 B7, B9, B10) | Opus 5.5 | medium | — |
| 10.5 | Re-review of 10.1–10.4 (`/code-review high`) — **done 2026-10-21** (§22) | Opus 5.5 | high | — |
| 10.5.1 | A late admin lock can still be pulled earlier after the first tip; warn once (§22 R1, R9, R10) — **built 2026-10-21** (§23) | Opus 5.5 | medium | — |
| 10.5.2 | The championship score stays put and agrees with the winner (§22 R2, R4, R5, R7) — **built 2026-10-21** (§24) | Opus 5.5 | medium | `supabase db push` (one small migration) |
| 10.5.3 | The TV follows a rehearsal clock change at once (§22 R3) — **deployed 2026-10-21** | Sonnet 5.5 | low | — |
| 10.5.4 | A refused draft isn't sent twice (§22 R8) — **deployed 2026-10-21** | Sonnet 5.5 | low | — |
| 10.6 | Replay rehearsal of the March 2026 tournaments on `venue-hightop-test` — **run 2026-10-21** (§25) | Opus 5.5 | high | Preview env vars, phone pass |
| 10.7.1 | A rehearsal remembers when its lock really passed: prizes pay and Results dates right in a walked replay (§25 F1); then re-run the prize step | Opus 5.5 | medium | `supabase db push` (one small migration) |
| 10.7 | Andrew's phone + TV pass (checklist section B) — **skipped by Andrew 2026-10-21** | — | — | yes |
| 10.8 | Launch: flag on + redeploy by **Mon Mar 8, 2027** — **done 2026-10-21** (§27) | Opus 5.5 | medium | yes |
| 10.9 | Selection Sunday check (Mar 14) and live watch to the finals (Apr 5) | Opus 5.5 | medium | — |

#### 10.1 — Admin corrections reach players and stick (Opus 5.5 · high) — do first — **built 2026-10-21** (§18)
- **Problems (§17 B1, B2, B3, B8):**
  - An `override_result` that re-grades a complete round takes that round's venue points back, but never schedules a
    sync. After the championship (`next_sync_at` null, `completed_at` set), `isBracketSyncDue` stays false, so the points
    are **never paid again**, even though the admin message says "the next sync pays them again". During the tournament
    the payment just waits for the next scheduled sync (up to an hour).
  - "No result" (override with `winner: null`) is undone 2 minutes later: `mergeOne` (`lib/brackets/games.ts`) fills
    any game whose stored winner is null from the feed, and the sync records it. An admin can't hold back a bad feed
    result.
  - Race: the sync reads `bracket_games`, then upserts whole merged rows. An admin override written in between is
    overwritten in `bracket_games` (`winner_seats` keeps the admin result), so every later sync reports a conflict and
    records nothing for the whole tournament until the admin re-applies the override.
  - TV: `revisionOf` (`lib/bracketsTvRead.ts`) keys the per-venue entries cache on the number of decided slots, so a
    correction that flips a winner leaves the TV standings stale for up to 10 minutes.
- **Design:**
  - Any admin action that changes results or games (`override_result`, `link_opener`, `set_seat_team`) sets
    `next_sync_at = now` once it has succeeded, so the next cron minute re-reads and pays. Keep the admin message
    accurate: if the bracket sync is off where the cron runs, say "press Sync" (the 6.2 Squares wording).
  - "Hold" a game: new column `bracket_games.result_held boolean not null default false` (one new migration; the
    existing check `(winner_side is null) = (result_source is null)` forbids an admin-sourced null winner, and old
    migrations are never edited). "No result" sets it; `mergeOne` never fills a held game and writes a mismatch note
    instead; any override with a winner, and a new admin action "Let the feed decide", clear it. Admin panel: a HELD
    badge.
  - The sync must never overwrite an admin result. Preferred: the sync's write sends only feed-owned columns (tip,
    status, scores, feed teams, mismatch note) plus a winner **only** for a game it is filling, through a conditional
    write that fills only when `winner_side is null and not result_held` (an RPC in the same migration, or two upsert
    batches). Decide in the phase and record it. A test simulates the interleaving.
  - TV `revisionOf`: use the winner seats themselves (for example `winnerSeats.join(",")`), not their count.
- **Tests:** unit (override → due; held game not refilled; feed-owned write keeps an admin winner; revision changes on
  a flipped winner); SQL on PGlite (`npm run test:brackets-sql`) for the new column/RPC; the full 2026 replay
  (`tests/brackets-*.test.ts`) still passes with the same totals.

#### 10.2 — Lock and final-score guards (Opus 5.5 · medium) — **built 2026-10-21** (§19)
- **Problems (§17 B5, B6):**
  - `move_lock` only checks that the round hasn't started yet. It accepts a lock **after** the first tip, so
    `bracket_save_entry` keeps accepting picks for games already being played or finished.
  - Prizes settle only when `championshipTotal` is known. A final decided without both scores (feed stalled, admin
    override) never settles, and the sync keeps reading both feeds every 2 minutes until the window closes.
- **Design:**
  - `move_lock` refuses a `lockAt` later than the earliest tip of that kind's first round (Round of 64 for main, Sweet 16
    for second chance), on the tournament's clock. If no tips are known yet, it allows it and the sync logs a warning
    when a later feed shows a tip before the admin lock. Plain refusal copy in the panel.
  - `override_result` on the championship accepts optional `homeScore` / `awayScore` (both or neither, 0–200 each),
    so an admin can supply the total. When the champion is decided but the total is missing, the sync sets `needsAdmin`
    ("Enter the final score") and slows to the post-season pace (hourly), not every 2 minutes. Prizes still never settle
    without the total: the tiebreaker is a rule players were promised. `rankBracketEntries` already handles a null total
    (ties by submit time); that stays for live standings.
- **Tests:** lock refusal at, before and after the first tip (real and rehearsal clocks); final override with scores →
  prizes settle; no total → hourly pace + needsAdmin.

#### 10.3 — Bracket drafts never drop picks (Sonnet 5.5 · medium)
- **Problem (§17 B4):** `persist()` (`components/bracket/BracketEditor.tsx`) returns `false` at once while another
  save is in flight. The exit flush (app bar Back) then navigates away and the newest picks are never sent. "Save
  bracket" tapped during a background save fails with a buzz and no message.
- **Design:** keep the in-flight save as a promise in a ref. `persist()` awaits it, then sends again if `versionRef`
  moved on (one follow-up send at most per call). The exit flush keeps its 3 s cap (`EXIT_SAVE_WAIT_MS`) over the whole
  chain. Finish waits the same way and shows the result. No extra request when nothing changed.
- **Tests (jsdom, `tests/bracket-screen.test.ts`):** pick → Next (slow save) → pick → Back: the second send carries
  the newest picks and navigation waits for it; Save during a background save succeeds; no send when the version is
  unchanged.

#### 10.4 — TV games, shared helpers, one-pass payment (Opus 5.5 · medium) — **built 2026-10-21** (§21)
- **Problems (§17 B7, B9, B10):**
  - The TV's "today's games" takes games from every current tournament, including a rehearsal on its replay clock and
    the other gender's tournament.
  - `realLockMs` in `lib/results/adapters/bracket.ts` repeats `bracketRealLockMs` (`lib/bracketPrizeAwards.ts`); the
    63-seat picks normalizer is written three times (`picksOf` in `lib/bracketsEntries.ts`, `seatList` in
    `lib/bracketsStore.ts`, inline in `lib/bracketsTvRead.ts`). Results, prizes and the TV could drift on when a bracket
    locked.
  - `payCompleteBracketRounds` reads every entry of the tournament once **per** due round (after a correction that
    re-grades rounds 1–4: four full passes, ≈ 80 page reads at 20k entries).
- **Design:**
  - TV: games only from the chosen bracket's tournament; a rehearsal tournament only at a hidden venue (the TV read
    already has the venue). Decide whether the other gender's games stay (they are interesting at a bar); recommended:
    the chosen tournament only, matching the standings shown beside them.
  - One home for the real-lock rule (move `bracketRealLockMs` to `lib/brackets/` or `lib/bracketsStore.ts`, used by
    prizes and Results) and one exported picks normalizer used by all three readers. A contract test pins both.
  - Payment: one keyset pass over the entries crediting every due round (each row already has `round_correct`), then
    mark each round paid only if its `grade_no` is unchanged. **Keep the ledger keys exactly**
    (`entry:r<round>:<grade_no>`). Re-sending stays safe because the key pays once.
- **Tests:** TV payload with a rehearsal + live tournament; contract test for the helpers; payment of three due rounds
  in one pass with the same credits as three passes (replay totals unchanged).

#### 10.5 — Re-review (Opus 5.5 · high) — **done 2026-10-21** (§22)
- `/code-review high` over the 10.1–10.4 commits. New findings become 10.5.1, 10.5.2, … (designed fix, not an
  in-place patch).
- Result: 9 confirmed, 1 rejected (§22). **10.5.1–10.5.4 must be done before 10.6** (the rehearsal walks the lock,
  the final score, `set_clock` and the TV). Order: any; 10.5.1 and 10.5.2 both touch `lib/bracketsAdmin.ts` and
  `lib/bracketsSync.ts`, so do them one after the other, not in parallel.

#### 10.5.1 — A late admin lock can be pulled earlier after the first tip (Opus 5.5 · medium) — **built 2026-10-21** (§23)
- **Problem (§22 R1):** `lockMoveRefusal` refuses every move once the kind's first round has tipped
  (`kindHasStarted`). If the feed shows a first tip earlier than an admin lock only after that tip has passed (or the
  admin misses the panel line before it), the admin can't close entries: the panel says "Move it or press Follow feed"
  and `move_lock` answers 409. `bracket_save_entry` keeps accepting picks until the admin lock, while games are played.
- **Design:** after the kind has started, allow a move that makes the lock EARLIER and never reopens: a `lockAt` ≤ the
  current lock, or Follow feed when the automatic lock (`autoBracketLocks(games)[kind]`) is ≤ the current lock. Any
  later lock, a reopening (new lock later than the tournament's now when the current one has passed), or a kind with
  no current lock still refuses. A lock moved into the past closes entries at once (the save RPC compares `now >= lock`).
  Before the tip, 10.2's rule is unchanged. Panel: keep the problems line; make its copy say "Move it to the first tip
  or earlier". Picks saved between the tip and the corrected lock stay saved. Note: `bracket_save_entry` doesn't refuse
  a pick of an already-decided game, so in that window a player can pick finished games; whether to also refuse
  changed picks of tipped games in the save RPC is an open question for Andrew (10.5 handoff §7) — not part of 10.5.1.
- **R9 (warn once):** the sync logs `[Brackets] admin-lock-after-first-tip` on every run while the condition holds
  (every 2 min during play). Log it only when the run's merge changed the first tip, i.e. when
  `autoBracketLocks(stored games)[kind]` (before the merge) differs from the merged one, or the run is the first to see
  a tip earlier than the lock. The admin panel's problems line stays the standing signal.
- **R10 (cleanup, same file):** in `payBracketRounds` the per-page `roundOfKey` map only recovers the round of a
  blocked credit. Count blocked credits per round from the due entry the credit was built from (e.g. build credits as
  `{ credit, round }` pairs and index results by position, if `creditSeasonalPoints` keeps order — check first), or
  leave it: optional, no behaviour change, replay totals must stay identical.
- **Tests:** `lockMoveRefusal` after the first tip: earlier → allowed; equal → allowed; later → refused; Follow feed
  with auto ≤ current → allowed, auto > current → refused; passed lock never moves later (real and rehearsal clocks).
  Sync: two runs with the same tips warn once.

#### 10.5.2 — The championship score stays put and agrees with the winner (Opus 5.5 · medium) — **built 2026-10-21** (§24)
- **Problems (§22 R2, R4, R5, R7):**
  - `bracket_save_feed_games` writes `home_score`/`away_score` from the run's merged rows unconditionally. A sync that
    read the final before an admin entered its score writes the scores back to null (10.2 noted this as cosmetic). It
    is not only cosmetic: the admin override path grades with `championshipTotal(fresh games)`, no fallback, so the
    next override of ANY game passes `championshipTotal: null` and `bracket_record_results` clears
    `bracket_tournaments.championship_total`. Prizes then wait again ("Enter the final score") although the admin was
    told "Final score saved". The admin panel also shows blank score fields for a total that is stored.
  - An override of the championship winner without new scores is accepted even when the stored scores say the other
    team won (e.g. feed 70–65 home, admin picks away). The total (135) still settles prizes, with no warning.
  - Panel: filling only one score field silently sends no scores (the button just stays off, or the override goes
    without them).
- **Design:**
  - New migration (`supabase migration new bracket_feed_scores_keep`): `create or replace` `bracket_save_feed_games`
    with `home_score = coalesce(v_g.home_score, g.home_score)` (same for away). Equivalent for the feed (`mergeOne`
    only ever sets a score when the feed has one), so only the stale-null write changes. Never edit `20261021035254`.
    Grants unchanged (functions aren't affected by the 2026-10-30 grant change; keep the revoke/grant lines).
  - Once scores can't be nulled by a stale run, the sync's fallback (`?? (finalDecided ? tournament.championshipTotal
    : null)`, `lib/bracketsSync.ts`) can stay as defence; the override path gets the same fallback so both writers of
    `championship_total` agree: one shared helper (e.g. `recordedChampionshipTotal(games, tournament)` in
    `lib/bracketsStore.ts`) used by both, pinned by the contract test.
  - `override_result` on the championship with a winner and no new scores refuses (409) when both stored scores are
    known and the chosen side's score isn't strictly higher: "The stored score says the other team won: enter the
    corrected score too." "No result" stays allowed.
  - Panel: when exactly one score field is filled, show "Enter both scores, or neither" under the fields and keep
    Override off. Clearing a stored score isn't needed (enter the right one); don't add it.
- **Tests:** SQL on PGlite (`npm run test:brackets-sql`): a feed row with null scores keeps the stored scores, a feed
  score still overwrites. Unit: stale sync → admin override of a round-5 game keeps the total; contradicting winner
  refused, consistent one accepted; panel half-filled hint. Replay totals unchanged.

#### 10.5.3 — The TV follows a rehearsal clock change at once (Sonnet 5.5 · low)
- **Problem (§22 R3, a 10.4 regression):** `getBracketTvPayload` (`lib/bracketsTvRead.ts`) caches the venue's shown
  tournament RECORDS and builds the payload from them. `bracketTvRevisionOf` doesn't include `clockOffsetSeconds`, so
  after `set_clock` on a rehearsal the TV keeps the old offset (today's games, lock and phase, upset window) for up to
  10 minutes. The 10.6 rehearsal walks the clock with `set_clock`, so its TV checks would read stale.
- **Design:** the venue cache keeps the shown tournament IDS (plus entries and time zone); the payload maps over
  `state.tournaments` filtered to those ids, so every non-entries field (clock, locks, winner seats) is the 15-second
  shared read. Don't add the offset to the revision (that would re-read entries for a clock change that can't change
  them).
- **Tests (`tests/bracket-tv.test.ts`):** change a rehearsal's offset in the shared read between two calls inside the
  venue TTL → the second payload uses the new clock with no new entries read.

#### 10.5.4 — A refused draft isn't sent twice (Sonnet 5.5 · low)
- **Problem (§22 R8):** in `persist()` (`components/bracket/BracketEditor.tsx`) a caller that waited on a failed send
  re-sends the same version. Right for a network failure; wasted for a definite refusal (`locked`, `not_open`,
  invalid picks): two requests and the message set twice whenever two saves overlap.
- **Design:** remember the version of a definite refusal (`refusedVersionRef`); a waiter returns false without sending
  when `versionRef` still equals it. A new pick (version moves on) sends again. Network failures keep retrying as now.
  The tab-hide save still waits for the send in flight (sending a newer keepalive alongside it could land out of order
  and the older save would overwrite it); accepted.
- **Tests (`tests/bracket-screen.test.ts`):** held save answered `locked` + a second caller waiting → one request;
  network failure + waiter → two requests (unchanged).

#### 10.6 — Replay rehearsal (Opus 5.5 · high)
- Needs 10.1–10.4 deployed and 10.1's migration applied. On a Preview with `NEXT_PUBLIC_BRACKETS_ENABLED` on, and
  `BRACKETS_REHEARSAL_ENABLED` on **Production** (the cron runs only there; the switch alone drives the sync and never
  shows anything to players, §14), the admin creates rehearsals of the **March 2026** men's and women's tournaments
  (feed `season` 2025) on `venue-hightop-test`, with the replay clock just before Selection Sunday. A test partner
  prize there for all four brackets.
- Walk the clock: brackets open → fill out main + second chance on two test accounts (one copies from another venue)
  → lock → each round graded and paid → second chance opens after the Round of 32 → a correction after the final
  (10.1: points come back) → "No result" holds → championship → prizes → Results → TV. Record feed requests, cron
  actions and DB reads against §6.
- **Archive both rehearsal tournaments at the end** (10.8 depends on it).

- **Run 2026-10-21** — results, numbers and the one failure: §25 and `docs/squares-and-brackets-plan_PHASE_10.6_HANDOFF.md`.

#### 10.7.1 — A rehearsal remembers when its lock really passed (Opus 5.5 · medium)
- **Problem (§25 F1, found in the 10.6 replay):** `bracketRealLockMs` (`lib/bracketsStore.ts`) = lock + the CURRENT
  `clock_offset_seconds`. Every forward `set_clock` shrinks the offset by the jump, so once the replay has walked past the
  lock the "real" lock lands up to the whole walk earlier (10.6: ≈ 17–18 days before it actually passed). Two callers
  share it: prizes (`bracketPrizeCoversBracket`: a prize created before the lock is treated as created after it → **no
  prize pays in a walked rehearsal**; 10.6 settled both tournaments with 0 cycles) and Results (brackets dated Oct 3–12
  instead of Oct 21). Live tournaments are not affected (offset 0, `set_clock` refuses a live one).
- **Design (recommended):** two nullable columns `bracket_tournaments.main_lock_passed_at` / `second_lock_passed_at`
  (real time), each written once: by `set_clock` when its jump moves the tournament clock from before a lock to at/after
  it (= the call's real time: when the lock passed for players), else by the sync run that first sees the lock passed
  (= lock + the offset at that moment, exact when no jump happened). `bracketRealLockMs` returns the stamp when set, else
  today's rule. A live tournament never needs it (offset 0) but may carry it harmlessly. `move_lock` before the lock
  passes doesn't touch it. Migration = two columns, no new table (no grant needed); `supabase db push` is Andrew's.
- **Tests:** walked replay in `tests/brackets-sync.test.ts` (create → prize → `set_clock` across the lock → … → final)
  pays the prize; Results adapter dates the bracket on the stamp's day; a live tournament's real lock unchanged; the
  contract test keeps `bracketRealLockMs` the one home.
- **Re-run (same session):** on the 10.6 Preview (update branch `brackets-rehearsal` to the fix), create a fresh men's
  rehearsal, a fresh prize (all four brackets), two quick entries, cross the lock, jump past the final, and check coupons
  on Redeem Prizes + the prize rows in Results. Archive after.

- **Done 2026-10-21** — §26 and `docs/squares-and-brackets-plan_PHASE_10.7.1_HANDOFF.md`.

#### 10.7 — Phone + TV pass (Andrew)
- `docs/squares-and-brackets-device-checklist.md` section B, during 10.6. Any failure becomes 10.7.x.

#### 10.8 — Launch (Opus 5.5 · medium)
- Check that no rehearsal tournament is current (archived in 10.6), turn `BRACKETS_REHEARSAL_ENABLED` off, turn on
  `NEXT_PUBLIC_BRACKETS_ENABLED` in Production and redeploy by **Mon Mar 8, 2027**. Check `/rules` shows the bracket
  section and bump `LEGAL_LAST_UPDATED` (`lib/legalInfo.ts`). Confirm the partner Prize wizard offers the bracket prize.

#### 10.9 — Selection Sunday and live watch (Opus 5.5 · medium)
- **Selection Sunday (Mar 14):** the same evening, check discovery created both tournaments, region names, all 32
  Round-of-64 games, and the opening-round links; use the fix-up tools for any First Four placeholder before the men's
  lock on **Thu Mar 18** (women's Mar 19).
- Watch logs on Mar 18–21 and the finals (Apr 4/5): prizes settled, `prizes_settled_at` stamped. Record actual
  request counts against §6 for Phase 11.

### Phase 11 — Post-season (Sonnet 5.5 · low)
- Compare actual requests, DB rows and function time with §6. Report differences to Andrew.
- Roll the dates in `lib/seasonalGames.ts` forward for 2028 (or make them data-driven if Andrew wants more events).

## 5. Traps to keep in front of every phase
- `null` quarter scores (§2). Never convert null → 0 while the game is live.
- `season` in the bracket feed is the year the season **started**.
- Unknown First Four representation, so build in admin fix-ups and tolerate empty slots.
- A new `users` FK must be added to `delete_player_account`, and a new table needs an explicit grant.
- Don't edit existing migrations. `supabase db push` is Andrew's call.
- Don't test against production data from a dev server without the hidden test venue. Dev shares the production DB.

## 6. Cost estimate (at 100 venues; today it's far fewer)

| Item | Squares (one evening) | Brackets (≈3 weeks) |
|---|---|---|
| BDL requests | 1/min × ~8 h ≈ **500** total | 2 per run; ~30/h live, 2/h idle ≈ **6–8k** total. Within the current tier. |
| Cron runs | Rides on the existing every-minute cron. 0 extra invocations. | Same: rides on an existing cron. |
| DB rows | ≤10k claims + 4 results/board | ~20k entries (array picks) vs 1.3M if one row per pick |
| Settlement writes | 4 set-based statements + ≤ 400 credits | 67 set-based grading statements + credits per final |
| Player traffic | Score endpoint CDN-cached 15 s ≈ **4 origin hits/min nationwide**. Board polls only before lock. | On demand only. Standings are read when opened, no polling. |
| New subscriptions | None | None (the key already has GOAT NCAAB + NCAAW) |

Estimated recurring cost change: close to zero outside the windows, and small during them. The one expensive trap is
per-player live polling of the board during the Super Bowl (≈1.4M function calls in an evening at 100 venues × 30
players). The 15 s CDN-cached shared score endpoint avoids it. Don't replace that with per-user realtime without
telling Andrew.

## 7. Open questions for Andrew

All seven answered 2026-10-19 — see §1, decisions 9–15. None open.

## 8. Phase 0 findings (2026-10-19) — read before Phases 2 and 7

Full detail: `docs/squares-and-brackets-plan_PHASE_0_HANDOFF.md`. Proven by `tests/brackets-feed-fixture.test.ts`.
- **Bracket tree is implicit in the feed:** round r location k is fed by round r-1 locations 2k-1 (home) and 2k
  (away), for rounds 2–6 — including the Final Four pairings (round 5 location 1 = regions 1+2, location 2 = 3+4). No
  outside source is needed for pairings. Regions = round-1 locations 1–8 / 9–16 / 17–24 / 25–32 = round-4 locations 1–4.
- **Region names: admin enters them on Selection Sunday** (the round-4 site can't be used: the women's regionals
  put two regions in one city). Until entered, show "Region 1–4".
- **`/bracket` pages at 25 by default** — always send `per_page=100` (67 games in one request today; 75 in 2027).
- **`/games` ignores `game_ids[]` and `ids[]`** and returns everything. Use `/games/{id}` or the bracket feed (which
  already carries scores and status). A bracket `game_id` is the `/games` id.
- **A loser's `winner` is `null`, never `false`.** Status values: `post/final/Final`, `Final/OT`, `Final/2OT`.
- **Opening-round winners land in an AWAY slot of round 1, matched only by team id** — no location mapping
  (men's FF 1→r1 21, 4→r1 9). How a not-yet-played opener appears in round 1 is still unknown (March 2027).
- **NFL null vs 0:** finished 2025 postseason records store a scoreless quarter as `null`; a 2026 regular-season final
  (DAL @ GB, id 1392307) stores `0`. Accept both. Quarters + OT always sum to the final score.
- **NFL has `status_state`** (`scheduled` / `final` seen so far); `status` is a display string ("10/19 - 8:15 PM EDT",
  "Final", "Final/OT"). Live values come from the capture in the handoff.

## 9. Phase 1 as built (2026-10-19) — read before Phases 2, 4, 7

Full detail: `docs/squares-and-brackets-plan_PHASE_1_HANDOFF.md`.
- Cards, windows, flags: `lib/seasonalGames.ts` (Eastern-time dates; bracket teaser from Mar 1). Names live only in
  `lib/venueGameCards.ts` (`SQUARES_GAME_NAME`, `BRACKET_GAME_NAME`); `tests/seasonal-games.test.ts` fails on a copy.
- Points: scale in `lib/seasonalPoints.ts`; the only writer is `creditSeasonalPoints` (`lib/seasonalPointsCredit.ts`)
  → **batched** RPC `credit_seasonal_points(p_source, p_credits jsonb)`, ≤ 500 per call (deviation from the
  one-credit signature above, for cost). Ledger `seasonal_points_credits`, unique `(source, source_key)`, user FK
  CASCADE (no `delete_player_account` change needed). **No reversal yet** — Phase 2 adds a logged one.
- Seasonal credits count in the timed venue leaderboards (`lib/leaderboard.ts`, "all" filter).
- `game_sessions_type_valid` allows `squares`/`bracket`. Campaign game types (`VALID_GAME_TYPES`,
  `challenge_campaigns_game_types_valid`) do NOT yet — Phases 4/9.
- Official Rules sections are flag-gated; bump `LEGAL_LAST_UPDATED` when a flag goes on.

## 10. Phase 2 as built (2026-10-19) — read before Phases 3–6

Full detail: `docs/squares-and-brackets-plan_PHASE_2_HANDOFF.md`.
- Migration `20261019051458_squares_engine.sql`: `squares_events` (one current), `squares_event_moments`,
  `squares_boards` (created by the first claim), `squares_claims`, `squares_results`, `squares_admin_log`; RPCs
  `squares_claim` (cap 2, per-board advisory lock, DB-clock lock, own venue only), `squares_draw` (once),
  `squares_grade_moment` (all boards in one statement), `squares_void_moment` (logged; reverses paid / burns unpaid;
  optional admin re-grade); plus `reverse_seasonal_points` on Phase 1's ledger. Credit keys `board:moment:grade_no`.
- One draw per event for every venue. Columns = AFC, `cell = row * 10 + col`.
- Quarter rule (positive evidence only + 60 s hold) in `lib/squares.ts`; **not yet checked against a live game** —
  `tests/squares-engine.test.ts` replays any `nfl-live-capture-*.json` automatically.
- Settlement `runSquaresTick` (`lib/squaresSettlement.ts`) rides on `/api/cron/pickem-settle`; zero I/O unless the
  flag is on and today is in Feb 1–15 (or `SQUARES_REHEARSAL_ENABLED`). ≈ 600 BDL requests per Super Bowl.
- Player API (flag-gated): `GET /api/squares/board`, `POST /api/squares/claim`. Admin: `/api/admin/squares` + the
  "Squares" admin section.

## 11. Phase 3 as built (2026-10-19) — read before Phases 4–6

Full detail: `docs/squares-and-brackets-plan_PHASE_3_HANDOFF.md`.
- Page `/squares` (`app/squares/page.tsx`, `notFound()` with the flag off; statement-layout tutorial with art
  `SquaresIllustration` in `GameIdentityPanel.tsx`) → `components/squares/` (`SquaresGame`, `SquaresGrid`,
  `SquaresCellSheet`, `useSquaresData`). Every decision is a pure function in `lib/squaresView.ts`.
- **Two reads.** Per-venue BOARD (`/api/squares/board`, uncached, every 30 s, only before the lock) and the shared
  SCORE (`GET /api/squares/score`, `lib/squaresScore.ts`: `s-maxage=15`, one DB request per cache miss, no player,
  no sports-feed call) every 15 s after the lock. The board is re-read after the lock only when the draw or a graded
  moment changes (`squaresRevision`). Hidden tab = no requests; game complete = no requests.
- Squares are colour-only `role="gridcell"` divs (NOT buttons: the phone button rules would swell them); a tap opens
  `SquaresCellSheet` (Claim / Release, owner name). Measured: 27.5 px cells at 350 px, 21.4 px at 289 px.
- App-bar label is `SQUARES_SHORT_NAME` ("Squares") — the full name truncated beside the points pill.

## 12. Phase 4 as built (2026-10-19) — read before Phases 5–6, 9

Full detail: `docs/squares-and-brackets-plan_PHASE_4_HANDOFF.md`.
- Migration `20261019131139_squares_prizes.sql` (PGlite-proven, applied 2026-10-19): `'squares'` in `challenge_campaigns_game_types_valid`;
  `challenge_campaigns.squares_moments text[]` (checked by `squares_moments_valid`); `squares_results.prize_checked_at`
  and `prize_withdrawn_at` + partial indexes; RPC `squares_withdraw_prize_coupons`. No new table, no users FK.
- Prize definition `squares_challenge` (`lib/rewardDefinitions.ts`, description `calendar: "super_bowl_squares"`). Pure
  rules in `lib/squaresPrizes.ts`. Offered in the wizard while the flag is on and until Feb 15 (Eastern); the server
  also refuses once the numbers are drawn (`resolveRewardCreationContext`, 409). Partner picks the moments (nothing
  pre-selected); no points target, no minimum players (the Players step never shows). One-off, `winner_quota` = moments,
  `end_date` = Feb 15.
- Each moment is its own prize cycle: `squaresPrizeCycleStart` = kickoff minute + moment (1–4) in seconds + grade_no in
  ms; quota 1 via `award_cycle_winner`. Awarded by `awardSquaresPrizes` (`lib/squaresPrizeAwards.ts`), called through
  `settleSquaresWinners` after points are paid (settlement and admin grade/void). A prize counts only if active, at that
  venue, covering that moment, created before the lock, and not closed before kickoff. **A void + re-grade pays the
  corrected winner and takes back the old coupon if it is unused** (Andrew, 2026-10-19): `withdrawVoidedSquaresPrizes`
  → RPC `squares_withdraw_prize_coupons` (a redeemed coupon is kept), with a notice to that guest.
- Results: `squares` registered (`hasBreakdown: false`), adapter `lib/results/adapters/squares.ts` (inert with the flag
  off), placement rule (prize → the Squares game card, labelled with the moment; a prize repeated on one game shows its
  moment, `rewardTitleAt`).


## 13. Phase 6 code review (2026-10-19) — the findings behind 6.1–6.4

`/code-review high` over `863a9b6~1..01b87ad` (Phases 0–5). Every finding was then checked against the code; F1 also
against production. Full detail: `docs/squares-and-brackets-plan_PHASE_6_HANDOFF.md`.

| # | Finding | Checked | Severity | Fix |
|---|---|---|---|---|
| F1 | Live Trivia winner sweep awards any active `game_winner` prize, so a Squares prize (and today's live NFL "most picks" prize) goes to a trivia winner (`lib/liveTriviaWinnerRewards.ts:213`) | Confirmed in code + production: NFL prize `ceceade0-…` at Pacific Street is exposed, held back only by its 3-player minimum; ledger empty so far | **High, live now** | 6.1 |
| F2 | `payUnpaidSquaresResults` marks ≤ 1,000 ids in one `.in()`, past the ≈ 150-UUID URL limit; such rows are re-sent forever | Confirmed; needs > ~150 winners in one run (≈ 150+ venues, or a backlog) | Medium (at scale) | 6.3 |
| F3 | A void more than 12 h after kickoff is never re-graded (`no_final_deadline`), though the admin message promises it | Confirmed | Medium | 6.2 |
| F4 | Archiving the event in Feb 1–15 lets discovery re-create the same Super Bowl as an empty event that draws and grades at once | Confirmed (unique index covers non-archived rows only) | Medium | 6.2 |
| F5 | A rehearsal event pays real partner Squares prizes; the Super Bowl pays them again | Confirmed (`squaresPrizeCoversEvent` checks only dates) | Medium | 6.2 |
| F6 | `/squares` stops reading at `complete`, so a later void never reaches open screens | Confirmed | Low | 6.4 |
| F7 | `settleSquaresWinners` (3 reads) runs every cron minute for the rest of Feb 1–15 after the watch ends | Confirmed (≈ 35k empty reads) | Low (cost rule) | 6.3 |
| F8 | A result whose key is already paid to another user, or whose user is gone, is re-sent forever and blocks Archive | Reachable only through another bug (results cascade on user delete; keys are unique per board/moment/grade) | Low (hardening) | 6.3 |
| F9 | `squaresPrizeCycleStart` comment says a coupon is never taken back; a void now does | Confirmed | Low (docs) | 6.3 |

Found while checking, not raised by the review: the TV read (`lib/squaresTvRead.ts`), `/squares` and settlement are
all gated on Feb 1–15 + the public flag, so the planned December/January rehearsal could not exercise them; 6.2 adds
the rehearsal gate.

## 14. Phase 7 as built (2026-10-19) — read before Phases 8–10

Full detail: `docs/squares-and-brackets-plan_PHASE_7_HANDOFF.md`.
- **Picks are SEATS.** `lib/brackets/tree.ts` is the one definition: slots 0–62 round by round, seats 0–63 = the
  Round-of-64 positions. A pick = the seat whose team wins that slot, so an entry is one `smallint[63]`, grading is
  `pick = winning seat`, and an opening-round seat means "whoever wins that opener" with no special case.
- **Tables (deviation from the §4 proposal):** `bracket_tournaments` is one row per REAL tournament (gender + season
  + purpose), holding `winner_seats[63]`, locks, region names; the plan's four brackets are 2 tournaments × entry
  `kind` (`main` | `second`). Also `bracket_games` (the feed's 67–79 records), `bracket_rounds` (per-round
  `grade_no` / paid), `bracket_entries`, `bracket_admin_log`.
- **RPCs:** `bracket_save_entry` (only entry writer: open / lock on the DB clock, own venue, rehearsal = hidden
  venues, picks re-checked in SQL) and `bracket_record_results` (only writer of winner seats + scores; set-based
  re-grade of every entry; a changed decided result needs an admin and spends that round's old keys first).
- **Venue points per entry per ROUND,** once the round is complete: key `entry:r<round>:<grade_no>` (≤ 6 rows per
  entry). An admin correction in a complete round spends the old key for EVERY entry scoring that round (reversed if
  paid, burned if not), so a payment racing the correction can't pay twice.
- **Rehearsal + replay clock built in:** `purpose = 'rehearsal'` (hidden venues only) and `clock_offset_seconds`
  (the tournament's clock = now − offset; the sync masks the feed to that moment). Switch `BRACKETS_REHEARSAL_ENABLED`
  (server-only, one reader) drives rehearsals without the public flag. This is what Phase 10's replay uses.
- **Sync** rides on `/api/cron/pickem-settle` (`lib/bracketsSync.ts`): zero I/O outside Mar 14 – Apr 6 (flag on) or
  the switch; one tournaments read per minute inside; feed only when `next_sync_at` is due (2 min live, else next tip
  or hourly). Replay of both 2026 tournaments: **6,411 feed requests** (plan §6 estimate 6–8k).
- **Player API built now** (Phase 8 only builds screens): `GET /api/bracket/state`, `POST /api/bracket/entry`,
  `POST /api/bracket/copy`, `GET /api/bracket/standings`; all 404 with the flag off, no player id in any response.

## 15. Phase 8 as built (2026-10-19) — read before Phases 9–10

Full detail: `docs/squares-and-brackets-plan_PHASE_8_HANDOFF.md`.
- Page `/bracket` (`app/bracket/page.tsx`, `notFound()` with the flag off; `GameLandingExperience gameKey="bracket"`,
  background `bg-[#431407]`; statement-layout tutorial with art `BracketIllustration` in `GameIdentityPanel.tsx`) →
  `components/bracket/`: `BracketGame` (switcher, modes), `BracketEditor`, `BracketMatchups`, `BracketReview`,
  `BracketStandings`, `BracketStepChips`, `useBracketData`. All decisions are pure in `lib/bracketsView.ts`.
- **Switcher** shows only brackets that are open, locked or complete (`selectableBrackets`): Men's / Women's chips and
  Bracket / Second chance chips, each row only when there is a choice. Opens on a bracket the player has not finished.
- **Fill-out** (`bracketSteps`): main = East… one region per step (15 picks), Final Four (3), Finish; second chance = one
  "Sweet 16 & Elite Eight" step grouped by region (12 picks), Final Four, Finish. A game is two side-by-side tap
  targets; a later game offers the teams you picked before it (`bracketMatchupSides` → the Phase 7 `setBracketPick`
  clears dependants). Partial brackets save and count (Phase 7 decision). While filling out, the switcher and headline are
  hidden so the games start near the top.
- **Drafts:** sent when the step changes, when the tab hides (`keepalive`), and before leaving via the app bar's Back
  (wait ≤ 3 s). A tap sends nothing. A save patches the state held in the page (`withSavedEntry`): no re-read.
- **After the lock:** tabs My bracket (score, best possible, right / wrong / still alive, each pick with its result in
  words) and Standings (`GET /api/bracket/standings`, 50 rows + "Show more", "Find a player" filters the loaded list,
  Refresh). No pick of anyone else is ever shown.
- **Cost:** no polling. State read: on open, on return to a tab away > 5 min (only while something can change), once at a
  live bracket's lock time, once after a copy. Standings: on opening the tab and on Refresh.
- **Not changed:** every rule (lib/brackets/*, SQL), the Phase 7 routes, the engine. Tests: `tests/brackets-view.test.ts`
  (25), `tests/bracket-screen.test.ts` (20, jsdom), `tests/bracket-screen-contract.test.ts` (10), fixture helper
  `tests/fixtures/brackets/view.ts`.

## 16. Phase 9 as built (2026-10-20) — read before Phase 10

Full detail: `docs/squares-and-brackets-plan_PHASE_9_HANDOFF.md`.
- **Andrew (2026-10-19): the bracket screen shows NO Prize line** — bracket prizes appear only on the Prizes tab and on
  Results. `components/bracket/` and `lib/bracketsView.ts` never mention a prize.
- Migration `20261019213121_bracket_prizes.sql` (PGlite-proven by `npm run test:brackets-sql`, applied 2026-10-20):
  `'bracket'` in `challenge_campaigns_game_types_valid`; `challenge_campaigns.bracket_keys text[]` (checked by
  `bracket_keys_valid`; deliberately NOT in `CAMPAIGN_SELECT_COLUMNS`); `bracket_tournaments.prizes_settled_at`; RPC
  `bracket_venue_games(venue)` (Results' one aggregate read). No new table, no users FK.
- Prize definition `bracket_challenge` (`lib/rewardDefinitions.ts`, description `calendar: "march_madness"`). Pure rules
  in `lib/bracketPrizes.ts` (leaf module) + `lib/bracketPrizeTerms.ts`. Always won by places (1st/2nd/3rd ladder); the
  partner picks which brackets pay (`men_main`, `women_main`, `men_second`, `women_second`; nothing pre-selected; a
  locked bracket is greyed and refused server-side, 409); the usual `players` minimum step applies. Offered while
  `isBracketPrizeOffered` (flag on, until Apr 6 Eastern).
- **Each chosen bracket of each tournament is ONE cycle**: `bracketPrizeCycleStart` = the tournament row's creation
  minute + the key's position (1–4) in seconds — the one key. Settled ONCE, after the championship is graded and every
  round is paid, by `settleBracketPrizes` (`lib/bracketPrizeAwards.ts`) from `lib/bracketsSync.ts`, through
  `award_ranked_cycle_places`, then `prizes_settled_at` is stamped (a failure keeps the 2-minute pace and retries). A
  prize pays only if active, for that venue, created before that bracket locked (real time for a rehearsal) and not
  closed before it. A rehearsal pays only at hidden venues. **An admin result correction after settlement does NOT
  change prizes** (admin panel says so).
- Results: `bracket` registered (`hasBreakdown: true`), adapter `lib/results/adapters/bracket.ts` (inert with flag and
  switch off; gameKey `<tournament id>:<kind>`; dated on the lock day; breakdown = each pick right/wrong with points),
  placement rule = a week row in the week it was settled, labelled with the bracket.
- **TV (9b):** `mode: "bracket"` replaces the idle screen only (live games still win), inside the existing
  `/api/venue-screen/state` poll (CDN 15 s; client polls every 30 s). `lib/bracketsTvRead.ts` (zero I/O unless
  `isBracketsServerLive`; one shared tournaments+games read per 15 s; per venue one entries read, refreshed only when a
  result/lock changes or after 10 min) → `lib/bracketsTv.ts` (`buildBracketTvPayload`: the bracket with the most entries
  here that has locked; top 10; today's games; the biggest upset busting brackets here in the last 36 h) →
  `components/venue-screen/BracketTvScreen.tsx`. Tests: `tests/bracket-tv.test.ts`.

## 17. Phase 10 code review (2026-10-20) — the findings behind 10.1–10.4

`/code-review high` over `baeb6e4~1..3273e4d` (Phases 7–9). Every finding was then checked by reading the code (no
production data exists: no tournament until Mar 14, 2027). Full detail: `docs/squares-and-brackets-plan_PHASE_10_HANDOFF.md`.

| # | Finding | Checked | Severity | Fix |
|---|---|---|---|---|
| B1 | `override_result` re-grades a complete round (old credits taken back) but never sets `next_sync_at`; after the championship the sync is never due again, so the points are never re-paid (`lib/bracketsAdmin.ts` override branch; `isBracketSyncDue`, `lib/bracketsSync.ts:121`) | Confirmed: `completed_at` is coalesced (stays set), `next_sync_at` null → not due | **High** (players lose points) | 10.1 |
| B2 | "No result" (override, winner null) is refilled from the feed on the next sync (`mergeOne`, `lib/brackets/games.ts:230`) | Confirmed; the admin panel offers "No result" | Medium | 10.1 |
| B3 | The sync upserts whole game rows from a snapshot read before an admin override, overwriting it; then every sync reports a conflict and records nothing | Confirmed (`saveBracketGames` upserts full rows); needs an override during a sync run; self-reported, recoverable by re-applying | Low–medium | 10.1 |
| B4 | `persist()` returns false while a save is in flight, so Back and Finish drop unsent picks (`components/bracket/BracketEditor.tsx:81`) | Confirmed | Medium (players lose picks) | 10.3 |
| B5 | `move_lock` accepts a lock later than the first tip, so entries stay open during play (`lib/bracketsAdmin.ts` `move_lock`) | Confirmed (only checks "started yet") | Medium (admin error, cheap guard) | 10.2 |
| B6 | Prizes need `championshipTotal`; a final decided without both scores never settles and the sync reads every 2 min until the window closes (`lib/bracketPrizeAwards.ts:131`) | Confirmed; admin has no way to enter scores | Low–medium (rare feed stall) | 10.2 |
| B7 | TV "today's games" spans every current tournament, rehearsals included (`lib/bracketsTv.ts:136`) | Confirmed; rehearsal case needs a non-archived rehearsal with the flag on | Low | 10.4 |
| B8 | TV entries cache keyed on the decided-slot COUNT, so a flipped winner stays stale ≤ 10 min (`lib/bracketsTvRead.ts:34`) | Confirmed | Low | 10.1 |
| B9 | Duplicated rules: real-lock time (prizes vs Results) and the picks normalizer (three copies) | Confirmed | Low (drift risk) | 10.4 |
| B10 | `payCompleteBracketRounds` reads all entries once per due round | Confirmed; only after corrections or a failed pay run | Low (cost rule) | 10.4 |

## 18. 10.1 as built (2026-10-21) — read before 10.2–10.6

Handoff: `docs/squares-and-brackets-plan_PHASE_10.1_HANDOFF.md`. Migration `20261021035254_bracket_admin_corrections.sql`
(applied; checked 2026-10-21). Committed `9f9de25`.
- **Decision (RPC, not two upsert batches):** PostgREST upserts whole rows, so only a conditional write against the
  CURRENT row can keep an admin's result. The sync's only game writer is `bracket_save_feed_games` (via
  `saveFeedBracketGames`, `lib/bracketsStore.ts`): feed columns always; teams unless `teams_set_by = 'admin'`; an
  opening link only as `'auto'` over a non-admin one; a winner only into an empty, unheld game; the mismatch note
  only when the row's result is still the one the sync merged against (`seen_winner_side` / `seen_result_held`).
  Admin actions write only their own columns (`updateBracketGameColumns`). `saveBracketGames` is deleted; a contract
  test fails on any `from("bracket_games").upsert/insert`.
- **Results are compare-and-set:** `bracket_record_results` gained `p_expected_winner_seats` (dropped and re-created:
  the return type gained `stale`). The sync passes the seats it read; if an admin recorded since, nothing changes,
  the run stops before paying, and the admin's `next_sync_at = now` re-runs it next minute. Admin calls pass null.
  The admin override grades from a fresh games read after its own write (a sync fill in between isn't cleared).
- **Paying re-checks the seats:** `payCompleteBracketRounds` reads the stored winner seats AFTER the rounds (only when
  a round is due) and pays only rounds complete in them. 10.4 rewrites this function: keep that order.
- **"Sync now" survives the run:** the sync's end write (`finishBracketSyncRun`) sets `next_sync_at` only if it is
  still the value the run read; otherwise a second write without it. Every result/game admin action
  (`override_result`, `release_result`, `link_opener`, `set_seat_team`) sets `next_sync_at = now`; the message says
  "press Sync now" when the cron doesn't drive the tournament (`isBracketSyncAutomatic`, e.g. after Apr 6).
- **Hold:** `bracket_games.result_held` (check: a held game has no winner). "No result" holds (also on an undecided
  game: the panel allows it); `mergeOne` never fills a held game and writes "…the result is held (No result) by an
  admin." when the feed has a final; a winner override or the new action **`release_result`** ("Let the feed
  decide", needs a reason, only on a held game) clears it. Panel: HELD badge, the button, and a problems line.
- **TV:** `bracketTvRevisionOf` (`lib/bracketsTvRead.ts`) keys on the winner seats themselves.
- Replay unchanged: 6,411 feed requests for both 2027 tournaments; totals and prize results identical.

## 19. 10.2 as built (2026-10-21) — read before 10.3–10.6

Handoff: `docs/squares-and-brackets-plan_PHASE_10.2_HANDOFF.md`. No migration. Not committed.
- **Lock guard (B5):** `lockMoveRefusal` (`lib/bracketsAdmin.ts`, pure) is the one rule `move_lock` asks: refused once
  the kind's first round has tipped (`kindHasStarted`, unchanged), and refused for a `lockAt` LATER than the kind's
  first tip (`lockAfterFirstTip` = `autoBracketLocks(games)[kind]`: Round of 64 for main, Sweet 16 for second chance).
  A lock exactly at the tip is allowed (that is the automatic lock); Follow feed (null) is always allowed before the
  tip. Tips and `lockAt` are both on the tournament's clock, so a rehearsal compares replay times. No tips known →
  allowed; then the sync logs `[Brackets] admin-lock-after-first-tip` on each run where a feed tip is earlier than an
  admin lock that hasn't passed, and the admin panel lists it as a problem (`bracketProblems` now takes the tournament
  clock). The sync still never moves an admin lock.
- **Final score (B6):** `override_result` takes optional `homeScore` / `awayScore` (request body) → parsed `scores`:
  championship only (round 6), both or neither, integers 0–200, the winner's strictly higher, never with "No result".
  They go on the game row (`homeScore`/`awayScore` joined `BracketGameAdminPatch`), and the override grades with
  `championshipTotal(fresh games)`, so `bracket_tournaments.championship_total` is set in the same call. A later feed
  score overwrites the game's scores (the feed's columns), so the feed wins if it ever reports one before prizes
  settle; settled prizes never change.
- **The sync never clears a known total:** `total = championshipTotal(merged) ?? (final decided ? tournament.championshipTotal : null)`.
  A sync that read before an admin's score write may write the game's scores back to null (feed columns are always
  written, 10.1's RPC); the tournament's total and the prizes are unaffected. Cosmetic only; not fixed (would need a
  migration).
- **Pace:** after the final, rounds all paid, prizes waiting only for the total → `needsAdmin` "Enter the final score…",
  `[Brackets] championship-score-missing`, next read in an hour (`BRACKET_IDLE_SYNC_MS`) instead of 2 min. A pay or
  prize error keeps the 2-min retry. The panel also lists "The championship has no final score…". An override of the
  championship without a score says "Prizes need the final score".
- Note: the feed only decides a game WITH both scores (`feedWinnerSide`), so the real B6 case is an admin picking the
  champion while the feed is stalled. Prizes still never settle without the total (the tiebreaker players were
  promised); live standings keep ranking with a null total.
- Panel: the championship row has Home/Away score fields; Override is enabled when they change.
- Replay unchanged: 6,411 feed requests, same totals.

## 20. 10.3 as built (2026-10-21) — read before 10.4–10.6

Handoff: `docs/squares-and-brackets-plan_PHASE_10.3_HANDOFF.md`. No migration. Not committed. One component changed.
- **B4 fix (`components/bracket/BracketEditor.tsx`):** the save in flight is a promise in `inflightRef` (replaces
  `savingRef`). `persist()` first `while`-waits for it (a failed or throwing send counts as finished), then, only if
  `versionRef` ≠ `sentVersionRef`, sends the newest picks and records itself as the in-flight send. Nothing changed =
  no request. A failed earlier send is retried by the next caller (its version was never marked sent).
- **Every caller now waits instead of giving up:** the exit flush (`BracketGame` still caps the whole chain at
  `EXIT_SAVE_WAIT_MS` = 3 s via `Promise.race`), step changes (`goTo`), Finish (shows the real result) and the
  tab-hidden save (the old `!savingRef.current` guard is gone, so a background save during a slow send isn't skipped).
- **Tests (`tests/bracket-screen.test.ts`, `installFetch` gained `holdEntry`):** Back during a held save sends the
  second save with both picks and only then leaves; a tab-hide save plus Save tapped in the same tick sends twice and
  ends on "Your bracket is in" with the success buzz; the existing "step that changed nothing doesn't save again" case
  still pins the no-extra-request rule.
- Not browser-tested (jsdom only); covered by checklist B3 in the 10.6 replay.

## 21. 10.4 as built (2026-10-21) — read before 10.5–10.6

Handoff: `docs/squares-and-brackets-plan_PHASE_10.4_HANDOFF.md`. No migration. Not committed.
- **TV games (B7):** `buildBracketTvPayload` (`lib/bracketsTv.ts`) lists today's games of the CHOSEN bracket's
  tournament only, on its clock (decision: the other gender's games are dropped, matching the standings beside them, as
  the plan recommended). `getBracketTvPayload` (`lib/bracketsTvRead.ts`) passes only the tournaments the venue shows:
  `bracketTournamentsShownAt(venueId, tournaments)` (`lib/bracketsEntries.ts`, now the ONE home of "rehearsals only at
  hidden venues", also used by the bracket screen). It reads `venues.hidden` only while a rehearsal is current, once per
  venue refresh (revision change or 10 min), cached with the entries; a failed read hides the brackets.
- **One home (B9):** `bracketRealLockMs` moved to `lib/bracketsStore.ts` (beside `tournamentNowMs`); prizes and the
  Results adapter (which maps its snake_case row) both call it. `bracketSeatList(value: unknown)` in
  `lib/brackets/tree.ts` replaces `picksOf` (`lib/bracketsEntries.ts`), `seatList` (`lib/bracketsStore.ts`), the inline
  copy in `lib/bracketsTvRead.ts`, and the Results breakdown's hand-rolled null checks. Pinned in
  `tests/brackets-contract.test.ts` ("one home for shared rules").
- **One-pass payment (B10):** `payCompleteBracketRounds` keeps 10.1's order (rounds read → winner-seats re-read → pay),
  then `payBracketRounds(tournamentId, due)` makes ONE keyset pass over the entries and builds credits for every due
  round per page (keys unchanged: `entry:r<round>:<grade_no>`), then each round is marked paid with its `grade_no`
  guard. Behaviour change: a failure mid-pass marks NO round paid (before: earlier rounds were marked); the retry
  re-sends their credits, which come back `already_credited`. `credit-blocked` is still logged per round.
- Tests: `tests/bracket-tv.test.ts` (other tournament's games excluded; rehearsal only at a hidden venue; no venue read
  without a rehearsal), `tests/brackets-sync.test.ts` (three due rounds → one `bracket_entries` read, same credits and
  ledger keys), contract test above. Replay unchanged: 6,411 feed requests, same totals.


## 22. 10.5 re-review (2026-10-21) — the findings behind 10.5.1–10.5.4

`/code-review high` over 10.1 (`9f9de25`) and the uncommitted 10.2–10.4 working tree. Each finding was then checked by
reading the code (no tournament exists until Mar 14, 2027, so no production data). Handoff:
`docs/squares-and-brackets-plan_PHASE_10.5_HANDOFF.md`.

| # | Finding | Checked | Severity | Fix |
|---|---|---|---|---|
| R1 | Once the first tip has passed, `lockMoveRefusal` refuses every move, so an admin lock found to be after that tip can't be pulled earlier; the panel still says "Move it or press Follow feed" (`lib/bracketsAdmin.ts` `lockMoveRefusal`) | Confirmed: `kindHasStarted` is checked first; `bracket_save_entry` closes only on `lock_at` | **Medium** (entries open during play) | 10.5.1 |
| R2 | The admin override records `championshipTotal(fresh games)` with no fallback, so after a stale sync nulled the final's scores, any later override clears `championship_total` (`lib/bracketsAdmin.ts` override branch) | Confirmed; needs the 10.2 race (a sync reading before the admin's score write) | Low | 10.5.2 |
| R3 | The TV venue cache keeps whole tournament records; the revision has no clock offset, so a rehearsal `set_clock` is ignored ≤ 10 min (`lib/bracketsTvRead.ts`, 10.4) | Confirmed; rehearsal only, but 10.6 depends on it | Low | 10.5.3 |
| R4 | Root of R2: `bracket_save_feed_games` writes scores unconditionally, so a stale run nulls admin-entered scores; the sync's total fallback hides it only in the sync | Confirmed (`mergeOne` keeps stored scores; the RPC doesn't) | Low | 10.5.2 |
| R5 | Overriding the championship winner without new scores accepts a winner the stored scores contradict; that total settles prizes | Confirmed | Low | 10.5.2 |
| R6 | A score-only entry on a feed-decided final sets `result_source = 'admin'`, "locking the feed out" | **Rejected**: the feed never changes a stored winner whatever its source (`mergeOne` only fills empty games or notes a mismatch), and the feed decides only with both scores, so the case can't arise | — | — |
| R7 | Panel: one score field filled → no scores sent, no hint (`components/admin/sections/BracketsSection.tsx`) | Confirmed (clearing a score isn't needed: enter the right one) | Low (UX) | 10.5.2 |
| R8 | `persist()`: a waiter re-sends the same version after a definite refusal (`locked`) — two requests per overlap (`components/bracket/BracketEditor.tsx`) | Confirmed; the keepalive-on-hide waiting behind a send is not a regression (before 10.3 it was skipped) | Low | 10.5.4 |
| R9 | `[Brackets] admin-lock-after-first-tip` is logged on every sync run while it holds (every 2 min in play) | Confirmed | Low (log cost) | 10.5.1 |
| R10 | `payBracketRounds` keeps a per-page `roundOfKey` map just to name the round of a blocked credit | Confirmed; style only | Nit | 10.5.1 (optional) |

## 23. 10.5.1 as built (2026-10-21) — read before 10.5.2

Handoff: `docs/squares-and-brackets-plan_PHASE_10.5.1_HANDOFF.md`. No migration. Not committed.
- **Lock after the first tip (R1):** `lockMoveRefusal(kind, lockAt, currentLockAt, games, winnerSeats, tournamentNow)`
  (`lib/bracketsAdmin.ts`, new `currentLockAt` argument). Before the kind has started: 10.2's rule, unchanged. After:
  allowed only when the target (the admin's `lockAt`, or for Follow feed `autoBracketLocks(games)[kind]`) is ≤ the
  current lock; no current lock, or a later target, refuses ("…its lock can only move earlier (<current> or before)").
  A passed lock therefore never moves later, on either clock (the comparison is lock vs lock; `kindHasStarted` uses the
  tournament clock).
- **Follow feed writes the feed's lock at once** (`move_lock`: `lockAt ?? autoBracketLocks(games)[kind]`, set_by
  `auto`), before and after the tip. Before, it wrote null until the next sync, and `bracket_save_entry` answers
  `not_open` for a null lock — entries flickered "not open" for up to a minute. With no tips known it still writes null.
- **Panel copy:** the problems line now says "Move it to the first tip or earlier, or press Follow feed." No UI change.
- **Warn once (R9):** `syncBracketTournament` logs `[Brackets] admin-lock-after-first-tip` only when the condition holds
  AND `autoBracketLocks(stored games)[kind]` differs from the merged one (this run's merge moved the first tip — which
  includes the first run that sees any tip). The panel's problems line stays the standing signal.
- **R10 left as is (decision):** `creditSeasonalPoints` returns results in the RPC's row order, which isn't guaranteed
  to match the input, so indexing by position isn't safe; the `roundOfKey` map stays.
- **Open, not built:** picks of games already tipped/decided saved in the late-lock window stay saved (10.5 handoff §7,
  option a). Whether to also refuse them in `bracket_save_entry` is Andrew's call (option b, its own sub-phase).
- Tests: `tests/brackets-contract.test.ts` ("after the first tip, a lock only moves earlier"), `tests/brackets-sync.test.ts`
  ("a late admin lock found after the first tip can be pulled in, and is logged once"; the 10.2 test's last step now
  expects an earlier move allowed and a later one refused). Full suite 5,218 passed / 13 skipped; replay unchanged
  (6,411 feed requests).

## 24. 10.5.2 as built (2026-10-21) — read before 10.5.3–10.6

Handoff: `docs/squares-and-brackets-plan_PHASE_10.5.2_HANDOFF.md`. Migration
`20261021134157_bracket_feed_scores_keep.sql` (NOT applied yet — `supabase db push`). Not committed.
- **Scores stay put (R4):** the migration re-creates `bracket_save_feed_games` with ONE change,
  `home_score = coalesce(v_g.home_score, g.home_score)` (same for away). A feed score still overwrites; a stale run's
  null no longer clears an admin's score. Revoke/grant lines unchanged. `20261021035254` not edited.
- **One total rule (R2):** `recordedChampionshipTotal(games, tournament)` in `lib/bracketsStore.ts` = the games' own
  total, else (final decided) the stored `championship_total`. The sync and the admin override both record it; the
  override's "Prizes need the final score" hint now reads the same value. Contract test: defined only in the store,
  called only by `lib/bracketsAdmin.ts` and `lib/bracketsSync.ts`, and no `championshipTotal: championshipTotal(`.
- **Winner agrees with the score (R5):** `override_result` on the championship with a winner and no new scores answers
  409 "The stored score says the other team won: enter the corrected score too." when both stored scores are known and
  the chosen side's isn't strictly higher. With new scores the parser's check applies (10.2). "No result" stays allowed.
- **Panel (R7):** one score field filled → "Enter both scores, or neither." under the fields and Override stays off
  (`scoresHalf` in `GameRow`, `components/admin/sections/BracketsSection.tsx`). No "clear the score" control.
- **Order doesn't matter:** the app code works with or without the migration (the TS fallback keeps the total either
  way); the migration only stops the stored game scores being blanked.
- Tests: `npm run test:brackets-sql` (null feed score keeps the stored one; a feed score overwrites — fails without the
  migration); `tests/brackets-sync.test.ts` "the championship score stays put…" (stale run mid-write keeps the score;
  a round-5 override with the final's scores gone keeps total 134; contradicting winner refused, confirming accepted,
  corrected score accepted, No result clears); the 10.1 B1 test now flips the champion with the swapped score. Full
  suite 5,223 passed / 13 skipped; replay unchanged (6,411 feed requests).

## 25. 10.6 replay rehearsal as run (2026-10-21) — read before 10.7.1 and 10.7

Handoff (full numbers, ids, commands): `docs/squares-and-brackets-plan_PHASE_10.6_HANDOFF.md`.
- **Setup:** Preview `hightop-challenge-h9mnbgqbj` from branch `brackets-rehearsal` with `NEXT_PUBLIC_BRACKETS_ENABLED`
  + `BRACKETS_REHEARSAL_ENABLED` scoped to that branch. `BRACKETS_REHEARSAL_ENABLED=true` was ADDED to Production but a
  production redeploy was not allowed from the session, so it is NOT active yet; the sync ticks were run from the
  session with the same code (`runBracketsTick`, rehearsal mode) instead of the Production cron. Rehearsals of men's
  and women's `season` 2025 on `venue-hightop-test`, replay clock 2026-03-15 23:00Z. Second hidden venue
  `venue-hightop-test-2` (for "copy my picks"); test accounts `bktrehearsal1` (both venues) and `bktrehearsal2`, PIN 1066.
- **Held (all checked against the database):** brackets open; four main + four second-chance brackets filled through the
  real Preview UI in a phone-sized headless browser (draft survives a reload half-way; "Copy my picks from Hightop Test
  Bar 2" copies 63 picks and asks before replacing); lock guard (a minute after the first tip refused, earlier saved,
  Follow feed restores); after the lock a save is refused (409 `locked`); rounds 1–6 graded and paid each step; second
  chance opens after the Round of 32 and locks at the Sweet 16; a correction mid-tournament and one AFTER the final
  take back and re-pay exactly (and revert cleanly); "No result" holds a Final Four game against the feed and Let the
  feed decide releases it; the championship entered by hand (half score, wrong-winner score and a winner the stored
  score contradicts all refused); TV idle before the lock → bracket mode (top 10 + today's games on the replay clock)
  → idle after archive, and idle at a visible venue throughout; Results lists all four brackets with standings and a
  per-pick breakdown, no player id in any payload. Final reconciliation: every player's venue points = live ledger
  credits = bracket scores ÷ 10; no duplicate ledger keys.
- **F1 (failure → 10.7.1):** no prize paid (0 cycles in both tournaments) and Results dated the brackets 2–3 weeks
  early, both from `bracketRealLockMs` using the current offset after a walked clock. Not patched in place.
- **Expected, worth knowing:** under the replay mask the First Four teams are hidden, so the four opening-round games
  can't be auto-linked to their Round-of-64 seats until they're played — the admin links them on "Selection Sunday"
  (`link_opener`; 10.6 used the unmasked feed to find seats 41/57/49/17 men's, 41/49/17/29 women's). Region names are an
  admin entry. Not observed: the TV's "upset" panel (only the final state was sampled). The Venue Home card can't be
  checked off-season (its window starts Mar 1, 2027): open `/bracket` directly.
- **Cost (§6):** 22 feed requests for the whole walked replay (1 per due tournament per sync; the 6,411 of a real-time
  replay comes from pacing, not from per-run cost); a sync tick with both due = 7–19 PostgREST calls, ≤ 4 s; an idle
  tick = **1 read, 0 feed**, 0.4 s. Matches §6.

## 26. 10.7.1 as built (2026-10-21) — read before 10.7 and 10.8

- **Design as recommended in §4 10.7.1.** Migration `20261021203544_bracket_lock_passed_at.sql` (applied): nullable
  `bracket_tournaments.main_lock_passed_at` / `second_lock_passed_at` (real time). Written ONLY through
  `lockPassedPatch` (`lib/bracketsStore.ts`), each once: `set_clock` (`lib/bracketsAdmin.ts`) stamps a lock its jump
  crosses with the call's time, and a lock already passed on the old clock with lock + the OLD offset (so the stamp is
  fixed before the offset changes); the sync (`syncBracketTournament`, in its end-of-run write) stamps a lock it first
  sees passed with lock + its offset. `bracketRealLockMs` returns the stamp when set, else lock + current offset (the
  old rule, kept for rows from before). Live tournaments get a stamp equal to the lock (offset 0) — harmless.
  `move_lock` never touches a stamp: entries really were open until the stamp.
- **Contract (`tests/brackets-contract.test.ts`):** only `lib/bracketsStore.ts` adds an offset to a lock and names a
  `*_lock_passed_at` column as a write key; `lockPassedPatch` is called only by the sync and `set_clock`.
- **Tests:** walked replay in `tests/brackets-sync.test.ts` (create → prize → `set_clock` across the lock → past the
  final → prize settles with 1st place); Results dates a walked rehearsal on its stamp day
  (`tests/lib.results-bracket-adapter.test.ts`). Both fail with the old rule (checked by switching the stamp read off).
- **Re-run on Production + Preview (2026-10-21, ≈ 3 minutes real time):** men's rehearsal
  `9ff190e7-579f-4626-96e1-75b2c92d0175` (season 2025, replay from 2026-03-15 23:00Z) on `venue-hightop-test`; prize
  `42449580-888d-468a-9e68-d395f562c693` (all four brackets, $25 / $15, no minimum) created 20:44:02Z; entries
  `bktrehearsal1` (home picks) and `bktrehearsal2` (away picks). `set_clock` → 2026-03-21 06:00Z at 20:44:08Z stamped
  `main_lock_passed_at` = 20:44:08Z. **The Production cron** then synced it (32 Round-of-64 results at 20:44:43Z); `set_clock`
  → 2026-04-07 06:00Z stamped `second_lock_passed_at` = 20:44:52Z; the next cron minute (20:45:43Z) graded all 63, total 132,
  paid every round and settled prizes: men's main **awarded** (1st `bktrehearsal1` 660 pts $25, 2nd `bktrehearsal2` 100 pts
  $15), men's second chance `no_scorers` (no entries). Results lists the bracket dated **2026-10-21** with both prize rows
  ("Nobody scored." for the second chance). The winner's wallet on the Preview (`GET /api/challenge-campaigns/redeem`)
  shows the $25 coupon at Hightop Test Bar. Archived the rehearsal and set the prize inactive after; no current
  tournament, no active bracket prize.
- **Not fixed (test data):** the two archived 10.6 rehearsals have no stamp, so Results still dates their brackets Oct 3–12.

## 27. 10.8 as built (2026-10-21) — launch, early

- **Andrew chose to launch today** rather than in early March, and to skip the 10.7 phone + TV pass. Recorded so it isn't
  re-asked.
- **Pre-checks:** no current `bracket_tournaments` row (`archived_at IS NULL` → none); both `bracket_challenge` prizes
  (`216ae2f4-…`, `42449580-…`, `venue-hightop-test`) are `is_active = false`.
- **Production env:** `BRACKETS_REHEARSAL_ENABLED` updated to `false` (`vercel env update`, not removed);
  `NEXT_PUBLIC_BRACKETS_ENABLED` = `true` added. The Preview (`brackets-rehearsal`) env vars are unchanged.
- **`LEGAL_LAST_UPDATED`** (`lib/legalInfo.ts`) → "October 21, 2026"; `/rules` shows the bracket section with the flag on.
- **What turns on, and when (unchanged code):** `/bracket`, `/api/bracket/*` and the Results adapter answer now; the
  partner Prize wizard offers the bracket prize now (`isBracketPrizeOffered`: flag + on/before Apr 6, 2027); the Venue
  Home card is hidden until the Mar 1 teaser; `bracketsSyncMode` is null (zero feed requests, zero DB reads) until Mar 14;
  the TV read runs only Mar 14 – Apr 6.
- **Rehearsals are off in Production now.** A new rehearsal needs `BRACKETS_REHEARSAL_ENABLED` set back to `true`
  (server-side, no redeploy); it never discovers and plays only at hidden venues.
- **Test data:** the two archived 10.6 rehearsals (`f6728bdc-…`, `53323143-…`) were given `main_lock_passed_at`
  2026-10-21 19:25:40Z / `second_lock_passed_at` 19:28:40Z (≈ ±2 min, read off their entry timestamps; one-off data fix,
  prizes were already settled), so Results dates them Oct 21 instead of Oct 3–12.

## 28. 6.5 as built (2026-10-21, part 1 of 2) — read before 6.6

- **Capture `1392308` (WSH @ SF, Oct 19, SF 23–17) is committed** at `tests/fixtures/squares/nfl-live-capture-1392308.json`.
  Live `status` strings, in order: `"10/19 - 8:15 PM EDT"` (`status_state` `scheduled`, also for the first ~3 min after
  kickoff), then `"15:00 - 1st"` … `"0:06 - 4th"` (`in_progress`), then `"Final"` (`final`). `period`/`time` fields are
  absent. A quarter's field goes from `null` to `0` when that quarter starts; `null` = not started yet.
- **Not seen** (the Mac slept: 45 polls over 5 h, 5–35 min gaps): the halftime and end-of-quarter strings, and OT.
  The rule still knows `Halftime` / `End of 1st` from before; part 2 (NE @ CHI, `1392309`, Oct 22) should show them.
- **Change:** `quartersFinishedFromStatus` (`lib/squares.ts`) reads `^<m:ss> - (1st|2nd|3rd|4th)$` (anchored both
  ends) as "quarter N in progress" = N − 1 quarters finished. Before it, Q1 waited for points in the 2nd quarter (graded
  73 min late in the replay) and Q3 for points in the 4th; a scoreless next quarter meant waiting for the final. Scores
  were correct either way — the sum check and the 60 s hold are unchanged.
- **Tests:** new status cases + `grades each quarter during the next one (WSH @ SF, 1392308)` in
  `tests/squares-engine.test.ts` (shared `replayCapture` helper). Full suite 5,232 pass / 13 skip.


## 29. 6.6 re-review (2026-10-21) — the findings behind 6.6.1–6.6.4

The `code-review` skill at `high` reviewed the five Squares commits `9c8ebfe` (6.1), `4a565a8` (6.2), `3c69e29` (6.3),
`c43fa66` (6.4) and `3d88939` (6.5 part 1). Each finding was then checked by reading the code. S3 was also checked
against the committed feed fixture. No Squares event exists in production, so there was no data to check. Handoff:
`docs/squares-and-brackets-plan_PHASE_6.6_HANDOFF.md`.

| # | Finding | Checked | Severity | Fix |
|---|---|---|---|---|
| S1 | `squaresArchiveRefusal` compares today with the current window constant, not the event's season. Once Phase 11 rolls the window forward, last season's un-archived Super Bowl can't be archived until the new window closes, and `discover` / `create_from_game` refuse while it is current, which deadlocks the season (`lib/squaresAdmin.ts:143`) | Confirmed: `isSquaresWindowClosed` reads `SEASONAL_GAME_WINDOWS.squares`; the event's `season` column is unused there; create refuses "Archive it first" | Medium (next season) | 6.6.1 |
| S2 | In season mode a current rehearsal event blocks Super Bowl discovery: every real-venue claim answers `rehearsal_only` and the Super Bowl board never exists. Only a doc line ("archive first") guards it (`lib/squaresSettlement.ts` `tick`) | Confirmed: `discoverEvent` runs only when `getCurrentSquaresEvent` is empty | **Medium** (would break launch day if 6.9's step is missed) | 6.6.1 |
| S3 | `squaresEventPurposeFor` marks any AFC-vs-NFC postseason game as `super_bowl`, e.g. a Pro Bowl record (`lib/squares.ts:167`) | **Rejected**: `tests/fixtures/squares/nfl-postseason-2025.json` (the feed's whole 2025 postseason, 13 games) has exactly one inter-conference game, the week-5 Super Bowl; the feed carries no Pro Bowl, so an admin would have to type an id the feed doesn't list | — | — |
| S4 | At `complete`, a board newer than the CDN-cached score makes `useSquaresData` re-read the board every 5 s for as long as the tab is open; the score is never re-read on that path (`components/squares/useSquaresData.ts:155`) | Confirmed: the `else` that reads the score is unreachable while the revisions differ; a void then re-grade inside the 15 s CDN window reaches it | Medium (cost; per-player uncached reads) | 6.6.2 |
| S5 | The 6.3 idle return comes before `settleSquaresWinners`, so after the watch a failed credit / prize / withdrawal is never retried by the cron, while `lib/squaresPrizeAwards.ts` still says "retried next run" | Confirmed; needs a failure that outlasts the 3 h watch, or an admin fix-up after it whose own settle errs | Low | 6.6.3 |
| S6 | A rehearsal's second guard covers Prizes only: `payUnpaidSquaresResults` credits points with no hidden-venue check, so a venue un-hidden mid-rehearsal gets real points (`lib/squaresSettlement.ts:427`) | Confirmed; the prize path's own comment names the case ("only possible if that venue was un-hidden mid-rehearsal") | Low | 6.6.3 |
| S7 | Ownership is enforced by a filter after `listActiveRankedPlaceCampaigns`, not inside the reader; a new non-award consumer would get every definition's prizes (`lib/liveTriviaRankedRewards.ts:404`) | **Rejected** (style/altitude): both callers filter (`lib/liveTriviaRankedRewards.ts:404`, `lib/rankedRewardBackfill.ts:112`), and `tests/prize-sweep-ownership-contract.test.ts` pins every file that pays. A reader that lists prizes doesn't pay anything | — | — |
| S8 | 6.1 inserted `isLiveTriviaRankedCampaign` between `rankedRewardConfigError`'s doc block and the function, so the old doc now sits on the wrong function (`lib/liveTriviaRankedRewards.ts:140`) | Confirmed | Nit | 6.6.4 |
| S9 | The "blocked result" filter is written twice in `lib/squaresAdmin.ts` (`countBlockedResults`, overview select) | Confirmed | Nit | 6.6.4 |


## 30. 6.6.1 as built (2026-10-21) — read before 6.6.3 and 6.7

- **`isStaleSquaresEvent(event, season)`** (`lib/squares.ts`, pure): `purpose === "rehearsal" || event.season !== season`.
- **`tick`** (`lib/squaresSettlement.ts`): when `mode === "season"` (also on an admin Run now in season mode) and the
  current event is stale, `archiveStaleEvent` sets `archived_at` with `.eq("id").is("archived_at", null).select("id")`.
  Only if that write matched a row does it log `[Squares] stale-event-archived` `{ eventId, purpose, season }`, push
  action `stale_event_archived`, and write a `squares_admin_log` row: action `archive`, actor `auto`, detail
  `{ eventId, purpose, season, reason: "Season opened: replaced by this season's Super Bowl" }`. Then it falls into the
  no-event branch: `discoverEvent` (still throttled to every 15th minute, so creation can land up to 14 min later). A
  failed write pushes `stale archive: …` and ends the run; the next run retries. Rehearsal mode never archives.
- **`squaresArchiveRefusal`** now takes `season` and refuses only this season's (`squaresSeason()`) drawn Super Bowl
  before the window closes. Message unchanged.
- **Admin `create_from_game`** refuses a `rehearsal` with 409 "Squares is live for the Super Bowl until 2027-02-15;
  rehearse after the window." while `squaresSettlementMode(now) === "season"`.
- **Tests:** `tests/squares-settlement.test.ts` "a leftover event (plan 6.6.1)" (5 cases: rehearsal archived +
  discovered in one run, last season's Super Bowl the same, rehearsal mode untouched, this season's Super Bowl
  untouched, admin create refused); `tests/squares-engine.test.ts` (old-season archive allowed; `isStaleSquaresEvent`).
  Full suite 5,239 pass / 13 skip; tsc and eslint clean.


---

## Standing rules (moved from CLAUDE.md, 2026-11-03)

> These rules were in the project `CLAUDE.md` until 2026-11-03 and still apply. CLAUDE.md now keeps a
> one-line pointer here. Keep this section current when the feature changes.

### Super Bowl Squares + March Madness (seasonal games; Phase 1 built 2026-10-19, flags off)
Plan: `docs/squares-and-brackets-plan.md` (Andrew's decisions in §1; latest handoff on its status line).
- **Cards are date-windowed, zero requests:** `lib/seasonalGames.ts` (Eastern dates; Squares Feb 1–15 2027, Brackets
  Mar 14–Apr 6 with a teaser from Mar 1) and the ONLY readers of `NEXT_PUBLIC_SQUARES_ENABLED` /
  `NEXT_PUBLIC_BRACKETS_ENABLED`. Off = no card, routes 404. Never turn a flag on before its route exists.
- **On-screen names live only in `lib/venueGameCards.ts`** (`SQUARES_GAME_NAME`, `BRACKET_GAME_NAME`; Andrew: a rename
  must be one edit). `tests/seasonal-games.test.ts` fails on a copied literal.
- **Venue points are paid only through `creditSeasonalPoints`** (`lib/seasonalPointsCredit.ts`) → batched RPC
  `credit_seasonal_points` (≤ 500 per call; ledger `seasonal_points_credits`, unique `(source, source_key)` = pays once).
  Never `update users set points` for these games; never delete a ledger row to "re-grade" (it frees the key). Scale in
  `lib/seasonalPoints.ts`. SQL proof: `npm run test:seasonal-points-sql`.
- **Squares engine (Phase 2, 2026-10-19, migrations `20261019045030` + `20261019051458`, applied 2026-10-19):** claims only via `squares_claim`
  (`lib/squaresBoard.ts`), grading/draw only in `lib/squaresSettlement.ts` (rides on `/api/cron/pickem-settle`, zero I/O
  outside Feb 1–15 or with the flag off), voids only via `squares_void_moment` (`lib/squaresAdmin.ts`: reverses paid /
  burns unpaid credits, re-grade pays under `board:moment:grade_no`). A quarter counts only on positive evidence + a 60 s
  hold (`lib/squares.ts`); corrections are never automatic. Compare PostgREST timestamps with `Date.parse`, not strings.
  SQL proof: `npm run test:squares-sql`.
- **Squares player screens (Phase 3, 2026-10-19):** `/squares` → `components/squares/`; all rules in `lib/squaresView.ts`.
  The shared score `GET /api/squares/score` (`lib/squaresScore.ts`) is CDN-cached 15 s and carries no player or venue —
  keep it that way, and never poll the board per player after the lock (`useSquaresData`, `tests/squares-screen.test.ts`
  pins the cadence). Squares are `div role="gridcell"`, never `<button>`s. The sheet is pinned in
  `tests/native-back-review-fixes.test.ts`.
- **Squares Prizes + Results (Phase 4, 2026-10-19, migration `20261019131139`, applied 2026-10-19):** definition `squares_challenge`
  (`lib/rewardDefinitions.ts`; offered only while `isSquaresPrizeOffered`, and the server refuses once the numbers are
  drawn). The partner picks the moments that pay (`challenge_campaigns.squares_moments`, deliberately NOT in
  `CAMPAIGN_SELECT_COLUMNS`: read only by `listActiveSquaresPrizeCampaigns` / `loadSquaresPrizeMoments`). Each moment is
  its own cycle — `squaresPrizeCycleStart` in `lib/squaresPrizes.ts` (kickoff minute + moment in seconds + grade_no in
  ms) is the ONE key; never key a Squares award any other way. Awards only in `lib/squaresPrizeAwards.ts` (via
  `settleSquaresWinners`): `award_cycle_winner` quota 1, then `squares_results.prize_checked_at`. A void + re-grade pays
  the corrected winner and takes back the old coupon only if unused (Andrew: "take back if unused") — ONLY via the
  `squares_withdraw_prize_coupons` RPC (`withdrawVoidedSquaresPrizes`); never delete a coupon or ledger row by hand.
  Results: `lib/results/adapters/squares.ts` + a placement rule.
- **Squares TV view (Phase 5, 2026-10-19):** `mode: "squares"` on the venue screen REPLACES THE IDLE SCREEN only (live
  Trivia / Category Blitz still win). Built inside the existing `/api/venue-screen/state` poll — no new request loop.
  `lib/squaresTvRead.ts` (flag + Eastern-date gate = zero I/O otherwise; one board read per venue per 15 s cached) →
  `lib/squaresTv.ts` (`buildSquaresTvPayload`: shows only once drawn, a claim exists, and until kickoff + 7 h; no user ids)
  → `components/venue-screen/SquaresTvScreen.tsx`. Poll 15 s; the route CDN-caches this mode like idle.
- **Phase 6 review (2026-10-19): fixes are sub-phases 6.1–6.9, findings in plan §13.** Before turning the flag on,
  6.1–6.4 must be done. The 6.6 re-review (2026-10-21, plan §29) added 6.6.1–6.6.4, also required before the 6.7
  rehearsal. **6.1 built 2026-10-19 (committed, deploy pending):** every prize sweep pays only its own
  `rewardDefinitionId` (`isLiveTriviaGameWinnerCampaign`, `isLiveTriviaRankedCampaign`, `isNFLWeekWinnerCampaign`, the
  Squares check); a new file that calls `awardCycleWinner`/`awardRankedCyclePlaces` fails
  `tests/prize-sweep-ownership-contract.test.ts` until it does too. Never turn `NEXT_PUBLIC_SQUARES_ENABLED` on in Production before 6.9 (rehearsals run
  on a Preview).
- **Squares event lifecycle (6.2, 2026-10-19, migration `20261019142642`, applied 2026-10-19).** `squares_events.purpose`: `super_bowl` (discovery, or an admin game that is the
  season's Super Bowl, `squaresEventPurposeFor`) or `rehearsal` (any other game). `squares_claim` answers
  `rehearsal_only` for a rehearsal at any venue not `hidden = true` — the main guard; prizes check it again
  (`squaresPrizePaysAtVenue`). `set_game` never changes purpose. Discovery never re-creates an archived game; a drawn
  Super Bowl can't be archived before the window closes (`squaresArchiveRefusal`). A void stamps `reopened_at`; the tick
  watches the feed 3 h after it even past the 12 h deadline (`isSquaresReopenWatchOn`). **Rehearsal switch
  `SQUARES_REHEARSAL_ENABLED`** (server-side, one reader `isSquaresRehearsalEnabled()` in `lib/seasonalGames.ts`): ALONE it
  runs the settlement (`squaresSettlementMode` → `rehearsal`, never discovers) — that is what goes on Production for 6.7;
  with the public flag it also runs the TV read (`isSquaresServerLive`) — Preview only. Archive any rehearsal event
  before 6.9 (since 6.6.1 the season-mode cron also archives a leftover rehearsal or old season's event itself, and
  admin create refuses a rehearsal during the window).
- **Paying Squares winners (6.3, 2026-10-19, no migration).** A list of ids sent to PostgREST (`.in()`, `.overlaps()`)
  goes through `chunkIds` (`lib/postgrestIds.ts`, `POSTGREST_ID_CHUNK` = 150) — never one request with more (the URL
  limit; `tests/lib.postgrest-ids.test.ts` pins the Squares payers). A result whose points can never be paid (key paid
  to another player, or player gone: `squaresCreditBlockNote`) is stamped `credit_blocked_at` + note, logged once
  (`[Squares] credit-blocked`), never re-sent, shown in the admin panel and does NOT block Archive. Once the watch is
  over (or past the no-final deadline with no late-void watch), the tick returns before `settleSquaresWinners`: one
  event read per minute, nothing else; admin actions still settle.
- **Bracket engine (Phase 7, 2026-10-19, migration `20261019203858`, NOT applied; flag off).** Picks are SEATS
  (`lib/brackets/tree.ts`, the one slot/seat definition; an entry = `smallint[63]`). Pure rules only in `lib/brackets/`
  (`picks.ts` validity + clearing, `scoring.ts`, `games.ts` feed merge/winner seats/locks/replay mask). Entries are
  written ONLY by `bracket_save_entry` (`lib/bracketsEntries.ts`), winner seats + scores ONLY by
  `bracket_record_results` (`recordBracketResults`, `lib/bracketsStore.ts`); the sync never changes a decided result
  (admin `override_result` only). Venue points per entry per round, key `entry:r<round>:<grade_no>`, paid only in
  `lib/bracketsSync.ts`. Rehearsals: `purpose = 'rehearsal'` (hidden venues only) + `clock_offset_seconds`; switch
  `BRACKETS_REHEARSAL_ENABLED` (one reader, `lib/seasonalGames.ts`). Tests: `tests/brackets-*.test.ts`,
  `npm run test:brackets-sql`.
- **Bracket player screens (Phase 8, 2026-10-19, flag off, nothing new in the database).** `/bracket`
  (`app/bracket/page.tsx`, `notFound()` with the flag off) → `components/bracket/` (`BracketGame` switcher + modes,
  `BracketEditor`, `BracketMatchups`, `BracketReview`, `BracketStandings`, `BracketStepChips`, `useBracketData`); every
  decision is pure in `lib/bracketsView.ts` (steps, seat labels, pick states, headline, save messages). Screens call only
  the Phase 7 routes and `lib/brackets/*` — `setBracketPick` for every tap, never a rule of their own
  (`tests/bracket-screen-contract.test.ts`). **No polling:** one `GET /api/bracket/state` when the page opens, one more on
  returning to a tab away > 5 min (only while a bracket can still change), one at a live bracket's lock time, one after a
  copy; a save patches the held state (`withSavedEntry`) instead of re-reading. Drafts save on each step change, when the tab
  hides and before leaving (`BracketEditor` `flushRef`, `EXIT_SAVE_WAIT_MS`). Step buttons are the shared `WizardFooter` (its
  `-mx-2 !max-w-none` matches the app bar). Teams are in seats: an opening-round game with no linked seat shows "TBD" until an
  admin links it; linked + undecided shows "A / B". The seasonal app-bar label is `BRACKET_SHORT_NAME` ("Bracket") in
  `lib/venueGameCards.ts`.
- **Bracket Prizes, Results, TV (Phase 9, 2026-10-20, migration `20261019213121`, applied 2026-10-20; flag off).**
  Andrew: the bracket screen shows NO Prize line — Prizes tab and Results only. Definition `bracket_challenge`
  (`lib/bracketPrizes.ts`, a leaf: the registry imports it): places only, partner picks the brackets that pay
  (`challenge_campaigns.bracket_keys`, NOT in `CAMPAIGN_SELECT_COLUMNS`), the usual `players` minimum. One cycle per
  bracket per tournament, keyed ONLY by `bracketPrizeCycleStart`; settled once after the championship by
  `settleBracketPrizes` (`lib/bracketPrizeAwards.ts`, from `lib/bracketsSync.ts`) → `award_ranked_cycle_places`, then
  `bracket_tournaments.prizes_settled_at`. A later admin correction never changes settled prizes. Results adapter
  `lib/results/adapters/bracket.ts` (breakdown = picks right/wrong). TV `mode: "bracket"` replaces idle only, inside the
  existing poll (`lib/bracketsTvRead.ts` → `lib/bracketsTv.ts` → `BracketTvScreen.tsx`; zero I/O off-season).
- **Phase 10 review (2026-10-20): fixes are sub-phases 10.1–10.4, findings in plan §17.** Same rule as Phase 6: no
  in-place patches. Never turn `NEXT_PUBLIC_BRACKETS_ENABLED` on in Production before 10.1–10.4 are done and the 10.6
  replay has passed (launch is 10.8, by Mar 8, 2027). The 10.5 re-review (2026-10-21, plan §22) added 10.5.1–10.5.4,
  also required before 10.6.
- **Bracket admin corrections (10.1, 2026-10-21, migration `20261021035254`, applied).** The sync writes games
  ONLY through `bracket_save_feed_games` (`saveFeedBracketGames`), which keeps whatever an admin took over in the
  current row; admin actions write only their own columns (`updateBracketGameColumns`). Never upsert whole
  `bracket_games` rows (contract test). The sync records results only against the seats it read
  (`expectedWinnerSeats` → `stale`); every result/game admin action sets `next_sync_at = now`; "No result" =
  `result_held` (the feed never fills it until `release_result`). Plan §18.
- **Bracket lock + final-score guards (10.2, 2026-10-21, no migration).** `move_lock` asks only `lockMoveRefusal`
  (`lib/bracketsAdmin.ts`): never after the kind's first tip (tournament clock); once it has tipped, only EARLIER than
  the current lock (10.5.1), never reopened. The championship `override_result`
  takes `homeScore`/`awayScore` (both, winner higher); prizes never settle without the total, a decided final with
  none is read hourly with needsAdmin, and the sync never clears a known total. Plan §19.
- **Championship total (10.5.2, 2026-10-21, migration `20261021134157`, NOT applied).** Both writers of
  `championship_total` (sync + admin override) record ONLY `recordedChampionshipTotal` (`lib/bracketsStore.ts`); the
  feed writer keeps a stored score when the feed has none. A championship winner the stored score contradicts needs the
  corrected score (409). Plan §24.
- **Bracket shared helpers (10.4, 2026-10-21, no migration).** Stored 63-seat arrays are read ONLY through
  `bracketSeatList` (`lib/brackets/tree.ts`); a lock in real time ONLY through `bracketRealLockMs`
  (`lib/bracketsStore.ts`); "rehearsals only at hidden venues" ONLY through `bracketTournamentsShownAt`
  (`lib/bracketsEntries.ts`, screen + TV) — contract test. The TV lists only the shown bracket's tournament's games.
  Due rounds are paid in ONE pass over the entries (`payBracketRounds`, `lib/bracketsSync.ts`). Plan §21.
- **Bracket lock-passed stamps (10.7.1, 2026-10-21, migration `20261021203544`, applied).** `bracketRealLockMs` returns
  `main_lock_passed_at` / `second_lock_passed_at` once set (else lock + the current offset): a rehearsal's offset
  shrinks with every forward `set_clock`, so the old rule put the lock weeks early (no prize paid, §25 F1). Stamps are
  written once, ONLY through `lockPassedPatch` (`lib/bracketsStore.ts`), by `set_clock` and the sync — contract test.
  Plan §26.
- **Brackets LAUNCHED in Production 2026-10-21 (10.8, early; Andrew skipped the 10.7 phone pass).**
  `NEXT_PUBLIC_BRACKETS_ENABLED` = true, `BRACKETS_REHEARSAL_ENABLED` = false (Production). Card from Mar 1, sync from
  Mar 14 (zero I/O before); partners can set up a bracket Prize now. A rehearsal now needs the switch back on. Plan §27.


**Admin menu (2026-12-11, `docs/admin-simplification-plan.md`):** the Squares and Brackets admin pages are listed in the menu only from 21 days before their first window date to 14 days after `closesAfter` (`isSeasonalAdminMenuOpen`). `?section=squares` / `brackets` and `/admin/squares` still open all year.
