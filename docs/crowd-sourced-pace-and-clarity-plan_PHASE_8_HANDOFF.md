# Crowd Sourced pace & clarity — Phase 8 handoff (team names in game nights)

Plan: [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md). Owner plan:
[crowd-sourced-plan.md](crowd-sourced-plan.md). Date: 2026-12-20. Model: Opus 5.5 / high, as the plan names.

## For Andrew

- **What changed:** at a game night, the player who makes a team now sees "Name your team" (filled with its list name,
  e.g. "Jukebox"). The chosen name shows on every phone, on the TV, inside that night's games (no more Regulars /
  Walk-Ins there), and as the winner on your Results page.
- **One choice I made for privacy:** game nights are kept for the Results page, and the privacy page says we delete "the
  record of who typed what within two days". So when a night ends, the name stays but the link to who typed it is
  dropped. If you'd rather night names were erased too (Results would then show "Jukebox"-style names), say so.
- **Live?** No. Committed locally on `feat/crowd-sourced-pace-clarity`, not pushed. No database change was needed.
- **Checked** in a browser with made-up data (phone at 289 px, TV winners title), not on a real phone or TV.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase
**CR1 — whole-plan code review** (Opus 5.5 / high), plan "CR1": reviews Phases 1–8 (migrations, engine timings, team
names). Then **Ship** (Sonnet 5.5 / medium): one PR, CI, merge, rehearsal game on a phone and a TV. Out of scope here: Prize
rules.

### 2. Starting state
- Branch `feat/crowd-sourced-pace-clarity`; Phase 8 is one local commit on top of `df683834` (7b). Nothing pushed or
  deployed. No migration, env, data or native change in this phase.
- Production read-only check on 2026-12-20: `crowd_sourced_nights`, `crowd_sourced_schedules`,
  `crowd_sourced_night_members` all have **0** rows, so the night state's new optional fields need no data change.
- `data/crowd-sourced/boards.json` is untracked: leave it (not ours to commit or delete).

### 3. Decisions already made
- D144/D145 (Andrew, 2026-12-20) apply to nights as to pick-up games: first member names it; 1–16 characters; word lists
  only (`cleanTeamName`), no AI call; not another team's name; only the namer changes it; until the team's first game starts.
- Mine (flag to Andrew above, review in CR1): `finish` nulls every team's `namer` because night rows are never erased.
- An unnamed team's box passes to its next member if the namer leaves or switches team (same as 7a's D145 rule).

### 4. Files changed
- `lib/crowdSourced/nights/names.ts`: `nightTeamLabel(team)` = `chosen ?? list name`, the only reader of the list
  (`nightTeamName` is gone). `NIGHT_TEAM_NAMES` is read only here and in `night.ts` (pinned by
  `tests/crowd-sourced-team-name-screens.test.ts`).
- `lib/crowdSourced/nights/shapes.ts`: `NightTeam.chosen?`, `NightTeam.namer?` (optional: old states read as null).
- `lib/crowdSourced/nights/night.ts`: event `{ type: "name"; memberId; name }`; rejects `not_in_night`, `not_namer`,
  `started`, `bad_event`, `taken`, `no_change`; `settleNamers` after sit/leave; `freeName` skips list names any team goes by;
  `finish` nulls namers.
- `lib/crowdSourced/nights/show.ts` + `live.ts`: `NightTeamView.named`, `.namer` (only while nameable); names via the label.
- `lib/crowdSourced/server/nights.ts`: `nameNightTeam(userId, nightId, text)` (clean → presence check via `apply`'s new
  `present` flag → `reduceNight` → commit with `member: null`); `gameFor` starts each night game with `teamNames` = both
  night teams' labels (so `teamNamers` stay null and no box appears in a night game).
- `app/api/crowd-sourced/night/route.ts`: `type: "name"` `{ nightId, name }`. `lib/crowdSourced/nights/client.ts`: `name()`.
- `lib/crowdSourced/server/tv.ts`, `server/nightResults.ts` (`teamNames[].chosen`), `lib/results/adapters/gameNight.ts`:
  read through `nightTeamLabel`.
- Phone: `components/crowd-sourced/night/NightLobby.tsx` (7b's `NameTeam` box), `NightTeams.tsx` (your team's name is a
  Rename button with a pencil once named), `NightRoom.tsx` (`saveName`, `renaming`). `lib/crowdSourced/nights/words.ts`:
  messages for `blocked`, `taken` ("Another team has that name."), `not_namer`, `started`.
- TV: `components/venue-screen/TvCrowdSourcedNight.tsx` winners title wraps (`text-balance break-words`).
- Docs: plan status + Phase 8 "As built"; owner plan Standing rules (game nights) and D74 row.

### 5. Facts and traps
- `crowd_sourced_night_commit` raises on any `p_member.op` other than `sit`/`leave`: naming must commit with `member: null`.
- `crowd_sourced_cleanup` never touches `crowd_sourced_nights`; that's why the namer is dropped in `finish`.
- Browser check: Turbopack refuses a symlinked `node_modules` in a scratch clone; `npx next dev --webpack -p <port>`
  works. Chrome won't size a window under ~606 px: load the page in a 289 px `<iframe>` instead. A temporary page under
  `app/support/` in the clone (not committed) rendered `NightLobby` and `TvCrowdSourcedNight` with fake data.
- Bug found and fixed in the browser: the Rename button needed `max-w-full` or a long name overflowed "Your team".

### 6. Verification
- `npm run test` (728 files, 10,366 tests pass), `npm run lint` clean, `npx tsc --noEmit` clean.
- New tests: `tests/lib.crowdSourced.night.test.ts` "naming a team (D144)" (7); `tests/api.crowd-sourced-nights.test.ts`
  "naming a team (D144)" (2, real SQL: route codes, game `teamNames`, end keeps name / drops namer);
  `tests/components.crowd-sourced-night.test.ts` (3); `tests/crowd-sourced-tv.test.ts` (TV shows the name, no `namer`);
  `tests/night-prizes.test.ts` (Results winner); contract in `tests/crowd-sourced-team-name-screens.test.ts`.
- Not checked: a real phone keyboard, a real TV, a live night.

### 7. Open questions
- Andrew: keep chosen night names on Results after the night (current build), or erase them like pick-up games' text?

### 8. Recommended first steps for CR1
Read the plan's CR1 section; `git diff main...feat/crowd-sourced-pace-clarity`; look hardest at the three migrations,
`night.ts` (`settleNamers`, `freeName`, `finish`) and the privacy choice above.
