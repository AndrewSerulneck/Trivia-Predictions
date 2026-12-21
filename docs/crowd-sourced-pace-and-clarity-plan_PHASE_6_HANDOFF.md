# Crowd Sourced pace & clarity — Phase 6 handoff (names on each side before picking a team, D133)

Plan: [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md). Owner plan:
[crowd-sourced-plan.md](crowd-sourced-plan.md). Date: 2026-12-20.

## For Andrew

- **What changed:** when a player taps an open game (or scans its QR), the "Pick your side" screen now shows the names
  of the people already on each side, in the order they sat down, with anyone who put their phone down shown faded
  ("away"). Before, it showed only figures with no names. The names are the same ones the lobby and the TV already show.
- **Live?** The database part is **live in production now** (it only adds the names to a read the phone already makes;
  today's website ignores them). The screen change goes out with the rest of the plan at Ship.
- **Game nights** already showed names before joining a team; nothing to change there.
- **Needs you:** nothing.
- **Note on the request:** you asked for "Phase 6 — 60 s answer clocks …". In the plan, the 60 s clocks are Phase 2 and
  Phase 6 is the names. Phase 2's edits were already under way in the main checkout (and you said Phase 2 was running in
  another session), so this session did Phase 6, the names. Phase 2 was not touched here.

## For the next agent

### 1. Next phase

No new phase is unlocked by this one. Remaining: **Phase 2** (60 s clocks; Sonnet 5.5 / medium) and **Phase 5a**
(wording table; Sonnet 5.5 / medium) were running in other sessions on 2026-12-20; then **Phase 3** (clock mockups,
Sonnet 5.5 / medium) after Phase 2, **Phase 5b** after Andrew approves 5a, **Phase 4** after Andrew picks a clock,
then **CR1** (Opus 5.5 / high) and **Ship**.

### 2. Starting state

- Built in worktree `.claude/worktrees/cs-pace-p6` on branch **`feat/crowd-sourced-pace-clarity-p6`**, branched from
  `1a339fa5` (Phase 1's commit on `feat/crowd-sourced-pace-clarity`). One local commit, "Crowd Sourced Phase 6: …".
  Not pushed. Reason for the separate branch: Phase 2 was editing `lib/crowdSourced/rules.ts` uncommitted in the main
  checkout at the same time, and tests there would have run against its half-done change.
- **Not yet on the plan branch.** It was **not** cherry-picked onto `feat/crowd-sourced-pace-clarity`: at the end of
  this session the main checkout held Phase 2's uncommitted edits to `tests/api.crowd-sourced.test.ts`, which this
  commit also changes (one assertion, the open-games shape). Once Phase 2 has committed, in the main checkout run
  `git cherry-pick feat/crowd-sourced-pace-clarity-p6` (one commit). Expect at most a small conflict in
  `tests/api.crowd-sourced.test.ts` (keep both changes) and the plan's status line (keep both phases). Then run
  `npx vitest run tests/*crowd*`, and `git worktree remove .claude/worktrees/cs-pace-p6` and
  `git branch -D feat/crowd-sourced-pace-clarity-p6`. Must happen before CR1.
- **Production database:** migration `20261220224803_crowd_sourced_lobbies_names.sql` applied 2026-12-20 with
  `supabase db push`. Before that, `supabase migration list` showed it as the only pending file and `--dry-run` listed
  only it. No data written: it redefines one function (`create or replace`, same signature).
- **Undo:** a new migration that copies `crowd_sourced_lobbies` again from `20261130132017_crowd_sourced_games.sql`
  (line 242) as `create or replace`, plus its revoke/grant lines (594, 606). Safe in any order: the code reads `seats`
  as optional and falls back to figures without names.

### 3. Decisions

- D133 (Andrew): names before picking. D32's "not who" clause is struck through in the owner plan's decision table.
- Seat order is `joined_at, seat_id`, the same as `crowd_sourced_load` (seated lobby) and the TV read.
- `away` = `last_seen_at < now − p_away_ms`, the engine's rule (`now − lastSeenAt > awayAfterMs`).
- `seats` is optional in `LobbiesPayload`; `listLobbies` passes it only when the database sent it. So code deployed
  before or after the migration both work.
- The pick screen re-reads the open games once when a game is opened or scanned (`openGame` in
  `CrowdSourcedScreens.tsx`); the 15 s poll is unchanged (cost note in the plan).

### 4. Files

- `supabase/migrations/20261220224803_crowd_sourced_lobbies_names.sql` — the function, copied exactly plus `'seats'`
  (checked with `diff` against the original: only the `create or replace` line and the new `seats` lines differ).
- `scripts/test-crowd-sourced-sql.cjs` — loads the new migration; the lobbies check now asserts names/team/away and no ids.
- `lib/crowdSourced/live.ts` — `LobbiesPayload.lobbies[n].seats?: { name; team; away }[]`.
- `lib/crowdSourced/server/store.ts` (`Lobbies` type), `lib/crowdSourced/server/service.ts` (`listLobbies` maps `seats`).
- `lib/crowdSourced/lobby.ts` — `pickSides(lobby?)` uses names when present, else today's nameless figures.
- `components/crowd-sourced/CrowdSourcedScreens.tsx` — `openGame` (go to pick + one `refresh()`).
- Tests: `tests/crowd-sourced-lobby-names-contract.test.ts` (new: revoke/grant pair on the latest definition, seat
  fields, no ids, payload type), `tests/crowd-sourced-lobby-flow.test.ts` (real SQL: order, away, no ids; pure
  `pickSides` cases), `tests/components.crowd-sourced-lobby.test.ts` (tap → second read → names in the side labels),
  `tests/api.crowd-sourced.test.ts` (exact shape now includes `seats`).
- Docs: owner plan D32 row; pace plan status line; this note.

### 5. Facts and traps

- In a lobby, leaving deletes the seat row (`crowd_sourced_commit`), so every seat row of a lobby is a current player.
- `supabase migration new` and other CLI calls can sit for minutes after finishing (update check). Run them in the
  background and read the output file; the migration file is created at once.
- The worktree needs `node_modules` symlinked from the main checkout and `supabase/.temp/` copied for the CLI link.
- `tests/lib.sportsBingo.win-rate-calibration.test.ts` timed out once in the full run (machine busy); it passes alone.

### 6. Verification

- `npm run test`: all crowd tests pass; full run 2 failures fixed (exact-shape assertions), 1 unrelated load timeout
  (passes alone). `npx tsc --noEmit` clean. `npm run lint` clean. `node scripts/test-crowd-sourced-sql.cjs` passes.
- Production read after push (no writes): see §8.
- **Not done:** the plan's browser check from a scratchpad clone at 350/289 px. `TeamColumn`'s names already truncate
  (`min-w-0 truncate`) and were shown for seated lobbies at those widths before; the pick screen uses the same component.
  Ship's rehearsal (second phone) covers it on a real device.

### 7. Open questions

None.

### 8. Production check (2026-12-20, after push, read only)

- `supabase db push` output: applied `20261220224803_crowd_sourced_lobbies_names.sql`, exit 0.
- Called `crowd_sourced_lobbies` with the service role for one real user who has sat in a game: it returns
  `{ hidden, lobbies, mine, now_ms, stale, venue_id }` without error. There was **no open lobby** at that moment, so the
  new `seats` field could not be seen on real data; its shape is proven by the SQL harness (same migration text, PGlite).
  An unknown user still gets `null`. Nothing was written (the function is `stable` and marks nobody present).
- Ship's rehearsal (second phone sees names before picking) is the live check of the field.
