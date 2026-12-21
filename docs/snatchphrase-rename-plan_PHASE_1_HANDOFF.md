# Snatchphrase rename — Phase 1 handoff (database migration)

**Date:** 2026-12-21 · **Branch:** `feat/snatchphrase-rename` (worktree `.claude/worktrees/snatchphrase`) · **Plan:**
`docs/snatchphrase-rename-plan.md`

## Summary for Andrew

The database half of the rename is **live**, applied to production on 2026-12-21 at about 15:35 EST. The database now
uses the new Snatchphrase names. The old Catchphrase names still work as stand-ins, so the live site and apps run
unchanged. Players see no difference yet. Checks on production after it went in all came out as expected (§6).
No code is pushed or deployed. The code rename (Phase 2) is next. Nothing needs you for it.

Earlier today the Supabase tool couldn't reach the database from your home network, which blocks database (Postgres)
traffic. It worked from the new network. If you want to run database tools from home later, look in your router or
security software for a setting that blocks or inspects Postgres traffic (§5).

## For the next agent

### 1. Goal and scope

Phase 1 is finished. Next is Phase 2 (code rename) per the plan: switch code to the new DB names and rename every
code, route, flag and doc name. Out of scope for Phase 2: dropping the old-name DB shims (Cleanup C1) and anything
in `data/**` or `trivia_questions` where "catchphrase" is the plain English word.

### 2. Starting state

- Branch `feat/snatchphrase-rename`, off `main` 2f7b3e58. Phase 1 commits a6601d0d (migration + tests), eddc1d18
  (network notes) and the commit that adds this update (`git log`). All local, none pushed.
- **Production: migration applied 2026-12-21 ~15:35 EST** with `supabase db push --remote --yes`. `supabase migration
  list --remote` shows no unapplied migrations. Undo: the migration header's undo section (rename back, drop the
  wrappers and views, restore the CHECKs). No data was deleted. 2 `game_sessions` rows changed `game_type`
  catchphrase → snatchphrase. No campaign rows matched.
- `npm ci` done in the worktree. `supabase/.temp/{project-ref,pooler-url,postgres-version,linked-project.json}` were
  copied from the main checkout so the CLI is linked from the worktree (gitignored).
- Production state before the migration (read 2026-12-21 via `npm run snatchphrase:rename-check`, REST, read-only):
  `catchphrase_bank` 690 (690 active), `catchphrase_matches` 0, `_puzzles` 0, `_puzzle_secrets` 0, `_attempts` 0;
  `game_sessions` with `game_type='catchphrase'` 2; `challenge_campaigns` with `catchphrase` in `game_types` 0, with
  `reward_definition_id='catchphrase_challenge'` 0; both analytics rollup history tables 0 `catchphrase` rows;
  `catchphrase_peek` ok; `snatchphrase_*` all missing.

### 3. Decisions made (don't re-ask)

- Andrew said "Execute phase 1" (2026-12-21) = the OK to start. D1–D7 in the plan stand.
- **Constraints/indexes are renamed by a name-driven `DO` loop**, not a hand list, so implicit names (`_pkey`,
  `_slug_key`, `_fkey`, and PG 18's named NOT NULLs in PGlite) are all caught. A final `DO` block raises (and rolls the
  whole migration back) if any `catchphrase%` relation, function, constraint, policy or trigger is left besides the 4
  wrappers and 2 views.
- **Wrappers are `SECURITY INVOKER` SQL functions** with the old signatures and parameter names (`create or replace`).
  They only call the new SECURITY DEFINER function, which service_role alone may execute. revoke/grant re-stated.
- **Views** `catchphrase_puzzles`, `catchphrase_bank`: `security_invoker = true`, `select *` over the new tables,
  service_role only. The sync script's upsert (`on conflict (slug)`) through the view is tested.
- **Internal helpers dropped** under the old names (`_is_reveal_order`, `_layout_letters`, `_epoch_ms`, `_pick_bank`,
  `_snapshot_at`); no code calls them (`grep -rn '\.rpc(' lib app` shows only drive/peek/submit_guess/credit_points).
- **Analytics rollup history tables not updated:** 0 `catchphrase` rows, and `refresh_user_analytics_rollups()`
  rebuilds their last 90 days from `game_sessions` on every run.
- `set local lock_timeout = '5s'`: if a lock can't be had quickly the push fails instead of stalling the site; retry.
- Function bodies were generated from the two 2026-12-07 migrations (the only files defining them) by a script that
  renames every catchphrase/Catchphrase/CATCHPHRASE. **Diffed against production before the push (2026-12-21):** all
  9 live `pg_get_functiondef` bodies equal the 2026-12-07 files after whitespace is normalized. Every new
  `snatchphrase_*` body equals its live `catchphrase_*` original once `snatchphrase` reads `catchphrase`. The 38
  live constraint names (non-NOT NULL) and 16 index names equal the repo's. Production had no policies, triggers,
  dependent views or other functions that use these objects. Table and function access was service_role only.

### 4. Files

| File | What |
|---|---|
| `supabase/migrations/20261221200551_snatchphrase_rename.sql` (new) | The migration. Header: what, why, undo, C1. Sections 1–6. |
| `scripts/test-catchphrase-sql.cjs` | `setup(db, { renamed })`; `RENAME_MIGRATION` export; `run(name)` runs every old check on `catchphrase` (old migrations) and on `snatchphrase` (old + rename); new `runRename()` covers carry-over, old = new answers, views, upsert, grants, SECURITY DEFINER/INVOKER, `search_path`, CHECKs, leftovers, and the must-fail-before case (`snatchphrase_peek` / `_submit_guess` "does not exist"). Vitest runs this script (`tests/lib.catchphrase-engine.test.ts` "passes scripts/test-catchphrase-sql.cjs"), so CI does too. |
| `scripts/test-catchphrase-race.cjs` | `runRaces({ name })`; `main` races both names, each on a fresh throwaway cluster. |
| `scripts/snatchphrase-rename-check.cjs` (new) + `npm run snatchphrase:rename-check` | Read-only REST counts under both names + both peeks. Use before/after. |

### 5. Facts and traps

- **`supabase db query --linked` / `migration list` fail:** "failed to connect as temp role … Connection terminated
  unexpectedly / Connection timed out" (8 retries). `nc -z` to the pooler on 5432 and 6543 works, and it fails with
  the sandbox off too. status.supabase.com shows us-east-2 pooler at 100%. **REST works**
  (`node --env-file=<main checkout>/.env.local …`).
  **Narrowed 2026-12-21 after upgrading to CLI 3.7.0** (same error): the project has no network bans
  (`supabase network-bans get`) and allows every IP (`network-restrictions get`: 0.0.0.0/0 and ::/0). With the sandbox
  off, `openssl s_client -starttls postgres -connect aws-1-us-east-2.pooler.supabase.com:5432` (and `:6543`) opens
  the TCP connection, but the server never answers the SSLRequest. The direct host `db.pkmxupsayzshvpirkaav.supabase.co`
  only has an IPv6 address, and this network has no IPv6. The Mac has no proxy, VPN service or network-filter
  extension. So the local network (router or ISP) is cutting Postgres traffic. Fix: use another network. In CLI 3.x,
  `migration list`, `db query` and `db push` default to the local stack: pass `--remote` (`--linked` is
  deprecated). **On another network (2026-12-21 afternoon) it connected at once.**
- **CLI 3.7.0 in agent mode:** `db query` against production needs `--read-only` (or it refuses). `db push --remote`
  refuses without `--yes` ("HostedMutationConsentRequiredError … ask the user"). Pass `--yes` only when the user has
  approved that push.
- **The auto-mode check blocks** reading `.env.local` names (`cut -d= -f1`) and running downloaded Postgres binaries
  (`@embedded-postgres/darwin-arm64` in the scratchpad). Don't work around either.
- PGlite 0.5.8 is Postgres 18 (named NOT NULL constraints); production is 17.6. The rename loop handles both.
- In a JS `String.replace` replacement, `$$` becomes `$`. Watch for it if you script edits to files with `$1`.
- `tests/lib.catchphrase-engine.test.ts` and `tests/lib.catchphrase-shared.test.ts` pin TS constants by reading the
  **2026-12-07** migration text. From now on the live function bodies are in the rename migration. **Phase 2 should
  point those tests at `RENAME_MIGRATION`.**
- **Phase 2 tripwire allowlist** needs `scripts/snatchphrase-rename-check.cjs` (it reads both names on purpose),
  `runRename()` in the SQL test and the C1-pending wrappers/views, beyond what the plan lists.
- **C1 must re-run the section-5 updates** (game_sessions, game_types, reward_definition_id) before dropping
  `'catchphrase'` from the CHECKs: the live code keeps writing the old ids until Ship.

### 6. Build, run, test — and what was verified

- `npm run test:catchphrase-sql` → `catchphrase SQL`, `snatchphrase SQL`, `snatchphrase rename SQL`: all passed.
- Mutation check (broken copies of the migration in the scratchpad): wrapper dropping a parameter, advisory key left
  `'catchphrase:'`, view granted to anon, `game_sessions` not updated → each made the rename test fail.
- Race script SQL on single-connection PGlite (`runRaces({ gate: false })`, both names): ok. **The real 25-connection
  race (`npm run test:catchphrase-race`) has still never run** (no local Postgres; see §5).
- `npm run test` 729 files / 10,374 tests passed (1 file, 13 tests skipped as before). `npm run lint` 0.
  `npx tsc --noEmit` 0.
- **Production, before push (read-only):** function bodies, constraint and index names, ACLs: all as above (§3).
  `supabase db push --remote --dry-run` listed only `20261221200551_snatchphrase_rename.sql`.
- **Production, after push (read-only, 2026-12-21 ~15:37 EST)**, `node --env-file=../../../.env.local
  scripts/snatchphrase-rename-check.cjs`: `snatchphrase_bank` 690 (690 active); `snatchphrase_matches`, `_puzzles`,
  `_puzzle_secrets`, `_attempts` 0; views `catchphrase_bank` 690 (690 active), `catchphrase_puzzles` 0; old
  `catchphrase_matches`, `_puzzle_secrets`, `_attempts` missing; `game_sessions` 0 `catchphrase` / 2 `snatchphrase`;
  campaigns 0/0 under both names; rollup history 0/0; `catchphrase_peek` and `snatchphrase_peek` ok (0 puzzles).
- **Production catalog after push (read-only `db query`):** the 5 `snatchphrase_*` tables have RLS on and forced,
  service_role `arwd` only. The 2 old-name views have `security_invoker=true`, service_role only. The 4 new entry
  points (`peek`, `drive`, `submit_guess`, `credit_points`) are SECURITY DEFINER. The 4 old-name wrappers are
  INVOKER. All 13 functions have `search_path=public` and execute for service_role only. Both CHECKs accept both
  ids. 0 constraints and 0 indexes left named `catchphrase%`.
- Still unverified: the real 25-connection race (`npm run test:catchphrase-race`), which needs a local Postgres. A
  live game through the wrappers hasn't run yet (0 matches so far). The first real match after this will be one.

### 7. Open questions for Andrew

- O1 (trademark check) still blocks Ship, not Phase 2.

### 8. Next steps (Phase 2: Sonnet 5.5 / high)

From the worktree (`cd .claude/worktrees/snatchphrase`), follow the plan's Phase 2. Specific to what Phase 1 left:

1. Point `tests/lib.catchphrase-engine.test.ts` and `tests/lib.catchphrase-shared.test.ts` at `RENAME_MIGRATION`
   (they pin TS constants to the 2026-12-07 migration text; the live bodies are now in the rename migration).
2. Switch every `.rpc("catchphrase_*")` and `.from("catchphrase_*")` to the `snatchphrase_*` names. The old names
   still work in production, so code can deploy in any order. Write new `game_type` / `game_types` /
   `reward_definition_id` values as `snatchphrase` / `snatchphrase_challenge`. Both CHECKs accept both.
3. Add `scripts/snatchphrase-rename-check.cjs`, `runRename()` in `scripts/test-catchphrase-sql.cjs` and the
   C1-pending wrappers and views to the tripwire allowlist (§5).
4. No database change in Phase 2. C1 (drop the shims, re-run the stored-id updates) comes after Ship.
