# Snatchphrase rename — Phase 1 handoff (database migration)

**Date:** 2026-12-21 · **Branch:** `feat/snatchphrase-rename` (worktree `.claude/worktrees/snatchphrase`) · **Plan:**
`docs/snatchphrase-rename-plan.md`

## Summary for Andrew

The database half of the rename is written and tested on this computer, but it is **not on the live database yet**.
The Supabase tool can't connect to the database from this Mac today. It gets "Connection terminated unexpectedly"
every time, though Supabase's status page shows no problem. Everything else is done: the migration file, its tests and
a read-only before/after check script. Nothing is pushed or deployed, and the live site is unchanged.

**What needs you:** the network this Mac is on blocks database traffic to Supabase (narrowed down on 2026-12-21; see
the first trap in §5). Upgrading the Supabase tool to 3.7.0 didn't help. Run `supabase migration list --remote` from
another network, such as your phone's hotspot. If it connects, the next agent (or I) can finish Phase 1 there in a few
minutes. Otherwise, look in your router or security software for a setting that blocks or inspects database (Postgres)
traffic.

## For the next agent

### 1. Goal and scope

Finish Phase 1: apply `supabase/migrations/20261221200551_snatchphrase_rename.sql` to production and check it. Then
Phase 2 (code rename) per the plan. Out of scope for Phase 1: any code, route, flag or doc rename.

### 2. Starting state

- Branch `feat/snatchphrase-rename`, off `main` 2f7b3e58. Phase 1 commit: see `git log -1` (local only, not pushed).
- **Production: nothing applied.** The migration is NOT in the remote history.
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
  renames every catchphrase/Catchphrase/CATCHPHRASE. **Not yet diffed against production** (`pg_get_functiondef`):
  the pooler was down. Do that first (step 8).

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
  `migration list` and `db query` default to the local stack: pass `--remote` (`--linked` is deprecated).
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
- Unverified: the migration against production (not applied); live function bodies identical to the 12-07 files.

### 7. Open questions for Andrew

- This Mac's network blocks Postgres traffic (see Summary). Blocks finishing Phase 1 until it runs from another
  network.
- O1 (trademark check) still blocks Ship, not Phase 2.

### 8. Next steps (Phase 1 remainder: Opus 5.5 / high)

From the worktree (`cd .claude/worktrees/snatchphrase`):

1. `supabase migration list --remote` must connect (on a network that lets Postgres traffic through). Read the live
   definitions and compare with the migration:
   `supabase db query --remote -o json "select p.proname, pg_get_functiondef(p.oid) from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'catchphrase%'"`
   and `"select conrelid::regclass, conname, pg_get_constraintdef(oid) from pg_constraint where conname in ('game_sessions_type_valid','challenge_campaigns_game_types_valid') or conname like 'catchphrase%'"`.
   Bodies must match the 2026-12-07 files; the two CHECK lists must match section 5's old values. If they differ,
   change the migration and rerun the tests first.
2. `supabase migration list` and `supabase db push --dry-run` must show only `20261221200551_snatchphrase_rename`.
3. `supabase db push`.
4. `node --env-file=../../../.env.local scripts/snatchphrase-rename-check.cjs` (or `npm run snatchphrase:rename-check`
   from the main checkout after merge). Expect `snatchphrase_bank` 690 (690 active), other new tables 0,
   `catchphrase_bank`/`catchphrase_puzzles` (views) 690/0, the other old names missing, `game_sessions` 0 old / 2
   new, both peeks `ok`. Record the output here, plus the time applied.
5. Commit the handoff update. Then Phase 2 (Sonnet 5.5 / high).
