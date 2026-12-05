# Crowd Sourced: Phase 13 handoff (scheduled game nights, built off; done 2026-12-01)

## For Andrew

Game nights are built and switched off. Nobody sees anything.

**How a night goes:** you (or a partner) put a Crowd Sourced night on the calendar, like Live Trivia. Ten minutes before, people
at the bar open the game and pick a team. The server decides who plays whom. Each team plays three games; the highest total
wins. Between games everyone sees the standings. Phones get a "Crowd Sourced starts soon" push 30 minutes before.

- **Live?** No. The code isn't pushed, and **the new database tables aren't applied**: Supabase refused the connection from this
  computer all morning on 2026-12-01 (the project itself is healthy). An agent can apply them later; nothing waits on it
  while game nights are off.
- **Checked:** a full night with four teams in Chrome's and Safari's engines (phones of 289 and 390 px), simulated nights
  with people coming, going and walking out, and phones racing each other on a real PostgreSQL.
- **My calls, easy to change** (before it's ever turned on):
  1. With an odd number of teams, one team plays a fourth game that counts only for its opponents.
  2. If the other team walks out, yours gets the average of your other games.
  3. A night is at most 90 minutes. Three teams need about all of it, because one sits out each time.
  4. With only two teams they play each other three times, and games 2 and 3 pay no venue points (your same-opponents rule).
- **Cost:** nothing while off. On, at 30 nights a day: about 0.6 million small requests and 2–3 GB a month, on top of the games.
- **Needs you:** nothing now. Before it's turned on: the plan's §10 question 1.

## For the next agent

### 1. Next: Phase 14, Prize and Share to social (Opus 5.5 / high), and CR1.2 once Andrew says go
Phase 14 is **already under way** in `.claude/worktrees/crowd-sourced-prize` (`feat/crowd-sourced-prize`). It rebases onto this
branch, sets the template's `scheduleGameType: "crowd_sourced"` and empties the pinned list in
`tests/promo-coverage-contract.test.ts`. Out of scope for it: the night's rules, pairing and screens. After it: CR2.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-nights`, branch `feat/crowd-sourced-nights`, cut from `6b9f2bc1` (CR1), with CR1.1
  (`0dbe9f3a`) merged in. Phase 13's code is `9b8741be`; this handoff is in the commit after the merge. Not pushed; no PR.
  Batch B = 13, 14, CR2 and fixes, after batch A is merged.
- `origin/main` has PR #72, which this branch lacks. Migration CR1.2 will add is not here.
- **Not applied:** `20261201150000_crowd_sourced_nights.sql` (four tables, nine functions, nothing existing changed). `supabase
  link` was run in this worktree. `supabase migration list` and `db push --dry-run` both fail with
  `LegacyDbConfigConnectTempRoleError … ECONNRESET` from the pooler; no ban is listed and the port answers. The dry run has
  therefore **never been seen**: it must list only this migration. Check afterwards, without writing: the four tables are
  empty, `service_role` alone has them and can run the nine functions. Undo: a new migration dropping them.
- No production data, env var, flag, deploy or paid call.

### 3. Decisions
Plan §2, D70–D77, all planning's. Andrew has answered none; §10 question 1 asks.

### 4. Files
- **Rules (pure)**, `lib/crowdSourced/nights/`: `pairing.ts` (`pairRound`), `night.ts` (`openNight`, `reduceNight`, `seatedIn`),
  `standings.ts` (`standings`, `winnersOf`, `owedGames`), `shapes.ts` (the stored state and `NightResult`), `calendar.ts` (a
  schedule's evenings), `show.ts` (`nightView`, the only builder of what phones see), `live.ts` (payload types), `words.ts`,
  `names.ts`, `client.ts`. Numbers: `CROWD_SOURCED_NIGHT` in `rules.ts`.
- **Server:** `server/nights.ts` (`viewNights`, `sitDown`, `leaveNight`, `tick`, `settleDueNights`), `server/nightStore.ts`,
  `server/schedules.ts`; route `app/api/crowd-sourced/night/route.ts`.
- **Partner:** `lib/ownerSchedule.ts`, `lib/ownerScheduleForm.ts` (`asksForRounds`, `roundsLabel`, `lengthLabel`),
  `ScheduleGameFlow.tsx`, `ScheduleStepScreens.tsx`. **Push:** `lib/push/nightReminders.ts`, called by the
  `resolve-live-trivia-winners` cron route; `loadGamePhones` is now shared in `gameReminders.ts`.
- **Phone:** `components/crowd-sourced/night/` (`NightScreens`, `NightRoom`, `NightLobby`, `NightTeams`, `useNight`), loaded by
  `CrowdSourced.tsx` only while the prize flag is on. `GameRoom` gained `onOver` and a null `onRematch`; `FinishPhase` then shows
  "Standings"; `StartScreen` and `CrowdSourcedScreens` take an `offer`; `LeaveSheet` a `title`.
- **Engine, additive:** `GameState.closingPoints` (for the tie), also in the game's `summary`.
- **Where a night ends up:** `crowd_sourced_nights.result`; `crowd_sourced_night_members.games` (games that counted for their
  team) and `.won`.
- Tests: `lib.crowdSourced.pairing`, `lib.crowdSourced.night`, `api.crowd-sourced-nights` (real routes on the real SQL),
  `components.crowd-sourced-night`, `crowd-sourced-night-schedule`, `crowd-sourced-nights-contract`, and additions to the SQL
  script, the server, push and promo contracts and the schedule form test.

### 5. Facts and traps
- **A seat's id in a night's game is its member's id.** `crowd_sourced_night_commit` relies on it.
- A round and all its games are made in one commit. `in_another_game`, `stale_member` and `code_taken` mean "look again": the next
  read leaves that player out, and everything of the failed round is rolled back.
- Who is present: the later of the night's heartbeat and the game's. During a game phones beat only to the game.
- `settleDueNights()` ends nights nobody's phone closed. It is for Phase 14's sweep and **nothing calls it yet**; it works with
  the flags off, and it starts nothing. `resultOf` reads a game closed by the hourly cleanup as 0–0 abandoned.
- `SUPPORTED_OWNER_SCHEDULE_GAME_TYPES` is now `supportedOwnerScheduleGameTypes()`: it depends on the flags.
- `crowd_sourced_schedules` is not `trivia_schedules`: pins, slots and cascades that look there don't see it.
- A schedule's start must be a whole second (the form gives whole minutes): the occurrence maths drops milliseconds, and an
  occurrence earlier than the stored start is skipped.
- The name "Crowd Sourced" is on screen for the night too; "Game night" is the event.
- The pairing needs its look-ahead: without it, 85 of 600 five-team nights repeated a meeting needlessly; with it, none.
- Browser check: a scratch copy with `lib/supabaseAdmin.ts` replaced by PGlite, `next dev --webpack`, no env file, and
  `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` / `…_PRIZES_ENABLED` on the command line. Without Supabase there is no channel, so phones
  poll (20 s in the night, 10 s in a game).
- In component tests, advance fake timers in small steps: React redraws only when `act` ends.

### 6. Verified / not verified
- 2026-12-01, with CR1.1 merged: `npm run test` (646 files, 8,879 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`,
  `npm run test:crowd-sourced-sql`. `npm run test:account-deletion-sql` passed before the merge (CR1.1 has no migration).
- Pairing: 2 to 12 teams, every team exactly three counted games and the fewest possible repeats. Whole nights: 100 ordinary
  and 250 chaotic in the suite (300 and 1,000 once).
- PostgreSQL 17.12, 24 connections: 400 sit-downs, 320 round starts, 80 collisions with a pick-up game, 240 reminder claims. One
  night, one round, one live seat each time; no deadlock.
- Broken on purpose 120 ways: 103 caught, 1 pattern didn't match, 16 to 17 got through. Tests were added for the real gaps.
  Left: the second version check in `useNight` (`show` repeats it), the phone's first clock guess (the first answer
  corrects it), `forget` after a 403 and the unmount mark in `NightRoom` (no visible effect found), and the extra game's
  bookkeeping inside the look-ahead.
- `/verify`, Chromium and WebKit, twice: offer, doors, teams, leave sheet, countdown, versus card, game, refresh mid-game, leave
  and return, finish, standings, next round by itself, end; no page errors, nothing under 12 px, nothing scrolls sideways,
  buttons 44 px. Partner steps at 390 and 320 px (a bare page, not the dashboard). Flag off: one request on the game page (the
  same as before), API 404, no partner option.
- **Not verified:** production (migration not applied), the private channel for nights on real Supabase (same names and policy as
  the games'), real phones, the dashboard's schedule sheet with the flag on, a real push, a screen reader. **An account
  deleted at the same instant a round starts was not raced** on real PostgreSQL (the script was stopped by a safety check on
  deletions); one after the other is tested. A deadlock there would end in a 503 that the phone retries.

### 7. Open questions
For Andrew: plan §10 question 1, before the flag goes on. Nothing blocks Phase 14.

### 8. First steps
`cd .claude/worktrees/crowd-sourced-nights`, run the commands in §6. Try `supabase migration list --linked`; if it connects, apply by
CLAUDE.md §Database changes (only this migration may be pending). Phase 14: rebase, then plan §11 "Phase 14" and §9.
