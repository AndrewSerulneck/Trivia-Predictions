# Crowd Sourced pace & clarity — Phase 7b handoff (team names, screens)

Plan: [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md). Owner plan:
[crowd-sourced-plan.md](crowd-sourced-plan.md). Date: 2026-12-20.

## For Andrew

- **What changed:** the first player on a team now sees "Name your team" in the lobby. The chosen name shows on every
  phone and TV screen. The finish says "Your team wins" / "The other team wins" on a phone and "Winner: [Name]" on TV.
- **Choices I made:** the box doesn't open the keyboard by itself (a tap selects the whole name); after saving, the
  first player taps the name (pencil) to change it; the TV forfeit line is now "[Name] left"; long names get slightly
  smaller type on TV, and are cut with "…" on narrow phone screens.
- **Live?** No. Committed, not pushed. Game nights still use the fixed names (Phase 8).
- **Checked** in a browser with made-up games, not on a real phone or TV. **Needs you:** nothing.

## For the next agent

### 1. Next phase
**8 — team names in game nights** (Opus 5.5 / high), plan "Phase 8". Then CR1, Ship. Out of scope: Prize rules.

### 2. Starting state
Branch `feat/crowd-sourced-pace-clarity`, committed locally, not pushed or deployed. No migration, data, env or native
change. `data/crowd-sourced/boards.json` is untracked: leave it.

### 3. What was built
- `components/crowd-sourced/NameTeam.tsx`: the box (`initial`, `focus`, `busy`, `onSave` → error text or null). Reuse it
  for the night screens. `GameRoom.tsx` decides when it shows (`view.teamNamers[me.team] === me.seatId`).
- Rename: `Lobby` `onRename` → `TeamColumn` draws your own column as a group (not a disabled button) with a name button.
- Rematch: `onRematch(team, players, view.teamNames)`; `CrowdSourcedScreens` keeps them for that one game
  (`lastNames`) and the box starts with them.
- Every reader uses `teamNameOf` (`words.ts`); `TvCsSide` takes a `label`, `TvCsClosingFrame` takes `names`.
  `pickSides` reads `LobbiesPayload.names`.

### 4. Facts and traps
- `tests/crowd-sourced-team-name-screens.test.ts` fails if anything but `teamName.ts` reads `CROWD_SOURCED_TEAMS[…].name`.
- A night game's lobby is never shown, so the box can't appear there; pass night names into `teamNames` in
  `server/nights.ts` and every screen already shows them.
- TV browser check: a temporary page under `app/support/` renders `VenueScreenClient` with `poll={false}`, a base state
  with `ok`, `venue` and `sponsors`, and `applyVenueScreenDebugMode(…, "crowd-sourced-<scene>")`; set
  `tv.view.teamNames` on `crowdSourced`. Scene names are `CROWD_SOURCED_DEBUG_SCENES` (there is no "turn").

### 5. Verification
`npm run test`, `npx tsc --noEmit`, `npm run lint`. Browser (289 px and 350 × 380 px; TV at 1280 × 720) with two
16-character names. Not checked: a real phone keyboard, a real TV.

### 6. Open questions
None.
