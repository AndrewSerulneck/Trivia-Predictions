# Crowd Sourced pace & clarity — Phase 7a handoff (team names, server: pick-up games)

Plan: [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md). Owner plan:
[crowd-sourced-plan.md](crowd-sourced-plan.md). Date: 2026-12-20.

## For Andrew

- **What changed:** the server can now take a team's chosen name, check it (length, characters, bad words, not the other
  team's name) and send it to every phone and the TV. **No screen uses it yet**, so players see nothing new until 7b.
- Phase 6 (names on each side before picking) is now on the main plan branch too.
- **Live?** The database part is live: the open-games read sends the two team names (always empty for now). The rest goes
  out at Ship. Nothing pushed.
- **One choice I made:** if the first player on a team leaves before naming it, the next player gets the box.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

**7b — team names, screens** (Sonnet 5.5 / medium). Plan "Phase 7b". Then 8 (nights), CR1, Ship. Out of scope for 7b:
game nights.

### 2. Starting state

- Branch `feat/crowd-sourced-pace-clarity`, committed locally, not pushed or deployed. `data/crowd-sourced/boards.json`
  is untracked: leave it.
- Phase 6 cherry-picked (one conflict, the plan's status line). The side branch and worktree `cs-pace-p6` are removed.
- **Production database:** `20261221031020_crowd_sourced_lobbies_team_names.sql` applied 2026-12-20 (`supabase db push`;
  the dry run listed only it). No data written. Checked read-only: the function has `team_names`; `anon` and
  `authenticated` can't execute it, `service_role` can. There was no open lobby, so the new field wasn't seen on real
  data; the SQL harness proves its shape.
- **Undo:** a new migration that does `create or replace` with the function from `20261220224803`, plus its revoke/grant.

### 3. How it fits together

- `lib/crowdSourced/teamName.ts` (pure): `shapeTeamName`, `sameTeamName`, `teamLabel(names, team)`, type `TeamNames`.
- `lib/crowdSourced/server/teamName.ts`: `cleanTeamName(text)` → `{ ok, name }` or `empty | long | blocked` (game word
  list + username blocklist, on both the typed and the shaped text; no AI).
- Engine: state `teamNames`, `teamNamers`; `settleNamers` after every lobby seat change; event
  `{ type: "name_team", seatId, name }` → `started`, `not_in_game`, `not_namer`, `bad_event`, `taken`, `no_change`.
- Route `POST /api/crowd-sourced/games/[id]/action` `{ type: "name_team", name }`; client
  `api.act(gameId, { type: "name_team", name })`. Refusals: `blocked` 409, `taken` 409, `empty` 400, too long 400
  (`bad_event`), `not_namer` 403. `playMessage` covers `blocked` and `taken`.
- Views: `PublicView.teamNames` and `teamNamers` (seat ids, broadcast like `hostSeatId`). **Show the box when**
  `view.phase === "lobby" && view.teamNamers[me.team] === me.seatId`. `teamNameOf(view, team)` is in `words.ts`.
- `LobbiesPayload.lobbies[n].names?` carries them to the pick screen; `pickSides` doesn't read it yet.
- Rule values: `CROWD_SOURCED_RULES.teamNameMaxChars` (16).

### 4. Facts and traps

- Nothing on screen calls `teamNameOf` yet. The fixed-name readers are listed in the plan's "Phase 7a" facts
  (`words.ts`, `lobby.ts`, `ScoreBar.tsx`, `phases/Scores.tsx`, `fx/Takeover.tsx`, five TV files).
- A player who leaves the lobby and rejoins gets a new seat id, so they are no longer the namer of a named side.
- Night games are started by the server with no lobby, so `name_team` is refused there (`started`); Phase 8 passes the
  night teams' names into `teamNames` in `server/nights.ts`.
- Names live in the game `state`, which the daily cleanup empties. They are not in the game's `summary`. Phase 8's night
  state is a different store: check how long a night keeps them.
- Read production with `supabase db query --linked "…"` (no env file needed).

### 5. Verification

- `npm run test`: one failure, an old exact-shape assertion in `tests/api.crowd-sourced.test.ts`; fixed, and that file
  then passed (85/85). The full run wasn't repeated after that one-line fix. `npx tsc --noEmit`, `npm run lint`,
  `node scripts/test-crowd-sourced-sql.cjs` clean.
- New tests: `tests/crowd-sourced-team-names.test.ts`; a real-routes case in `tests/crowd-sourced-lobby-flow.test.ts`;
  `'names'` in `tests/crowd-sourced-lobby-names-contract.test.ts` and the SQL harness.
- No screen changed, so no browser check.

### 6. Open questions

None.
