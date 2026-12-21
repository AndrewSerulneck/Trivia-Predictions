# Rename Catchphrase → Snatchphrase (plan)

**Status (2026-12-21):** Phase 1 done (migration `20261221200551_snatchphrase_rename.sql` **applied to production**
~15:35 EST; old names still work as shims; `docs/snatchphrase-rename-plan_PHASE_1_HANDOFF.md`). **Phase 2 done**
(code rename, redirects, flag fallback, name tripwire; commit 0a8dfd8b; `docs/snatchphrase-rename-plan_PHASE_2_HANDOFF.md`).
Phase 3 done (docs, memory, writer repo, tripwire; `docs/snatchphrase-rename-plan_PHASE_3_HANDOFF.md`). **CR1 done**
(no live hole; two findings → CR1.1, CR1.2, **awaiting Andrew's OK**; `docs/snatchphrase-rename-plan_PHASE_CR1_HANDOFF.md`).
Next: Ship. CR1.1 and CR1.2 done locally (handoffs `_PHASE_CR1.1_HANDOFF.md`, `_PHASE_CR1.2_HANDOFF.md`). Branch `feat/snatchphrase-rename` (worktree `.claude/worktrees/snatchphrase`,
off `main` at `2f7b3e58`), committed locally; no code pushed or deployed.
Handoffs: `docs/snatchphrase-rename-plan_PHASE_<N>_HANDOFF.md`.

## Summary for Andrew

"Catchphrase" is a trademark, so the game becomes **Snatchphrase** everywhere: on every screen (phone, TV, venue
home, Prizes, Share to social), in web addresses (`/snatchphrase`), in the code, in the database and in the private
puzzle repo. Players and partners see no gap: old links redirect, and the database keeps the old names working until
the new code is live. No points, puzzles or prizes are lost: production has 690 puzzles, 0 matches played, 0 prize
challenges and 2 game-session rows, all of which carry over. Nothing changes in the phone or TV apps (they load the
website), so no store release is needed. No change in running cost.

What needs you: OK to start; the trademark check on "Snatchphrase" (O1); removing the old Vercel setting and the old
`.env.local` line after ship (agents are not allowed to); renaming anything outside the repo (posts, Canva, ads).

## Decisions (do not re-ask)

- **D1 — Everywhere (Andrew, 2026-12-21).** On-screen name, URLs, API paths, file and identifier names, database
  tables / functions / constraints / stored ids, the feature flag, npm scripts, tests, docs, memory and the private
  writer repo. This **replaces** the Catchphrase standing rule "internal id `catchphrase` never changes".
- **D2 — Spelling.** On screen: `Snatchphrase` (one word, capital S). Ids: `snatchphrase`, `snatchphrase_*`,
  `Snatchphrase*`, `SNATCHPHRASE_*`, `/snatchphrase`. Hashtag `#snatchphrase`.
- **D3 — Not renamed (exceptions, by necessity).**
  1. Existing migration files `supabase/migrations/20261207144209_catchphrase.sql` and
     `20261207150621_catchphrase_engine.sql` — read-only history (CLAUDE.md). The rename is a NEW migration.
  2. Git history, old PR titles and branch names.
  3. **The ordinary English word "catchphrase" in trivia content** — `data/live-trivia/**`, `data/trivia/**`,
     `.tmp-recovery-live-trivia-backup/**` and the `trivia_questions` table (e.g. "Michael Scott's catchphrase").
     That is not our game's name. Never touch it.
  4. Until the Cleanup phases: the old-name DB shims (Phase 1), the `/catchphrase` redirects (Phase 2) and the old
     flag fallback (Phase 2).
- **D4 — Zero-downtime order.** Phase 1's migration renames everything in the database *and* leaves old-name
  wrappers, so the code live today keeps working before, during and after the deploy. Cleanup removes them once the
  new code is live.
- **D5 — Old addresses.** `/catchphrase` → `/snatchphrase` permanent redirect (308) and `/api/catchphrase/:path*`
  → `/api/snatchphrase/:path*` rewrite (keeps POST bodies for phones still on the old page), both in
  `next.config.ts` (`redirects()` / `rewrites()`), **not** in `proxy.ts`. Removed ~30 days after ship (Phase R).
- **D6 — Feature flag.** `NEXT_PUBLIC_SNATCHPHRASE_ENABLED`, read as
  `NEXT_PUBLIC_SNATCHPHRASE_ENABLED ?? NEXT_PUBLIC_CATCHPHRASE_ENABLED` until Cleanup C1. The agent adds the new
  Vercel Production var (`vercel env add`, value `1`/whatever the old one holds — ask Andrew for the value if it can't
  be inferred from code defaults; never `vercel env pull`) and appends it to `.env.local` with `>>`. Removing the old
  ones is Andrew's (agents are denied `vercel env rm` and editing `.env.local` lines).
- **D7 — One batch.** Phases 1–3 + CR1 (+ its remedials) commit locally on `feat/snatchphrase-rename`; push once in
  Ship. Exception: Phase 1's migration is applied to production in Phase 1 (allowed by §Database changes because the
  shims keep live code working).

## Open questions for Andrew

- **O1 — Trademark check on "Snatchphrase".** A quick USPTO / common-law search before ship. Doesn't block building;
  blocks Ship.
- **O2 — Outside the repo** (his list; agents can't reach them): already-posted social posts and Reels, Canva
  designs, the owners' Meta ad and any ad clips that show the Catchphrase tile, printed materials.

## Scope (measured 2026-12-21 on `main` 2f7b3e58)

- **Repo:** ≈ 2,450 mentions in 181 tracked files: 46 docs, 36 `lib/`, 26 `tests/`, 15 `components/catchphrase` +
  `components/venue-screen`, 8 `scripts/`, 3 API routes, `app/catchphrase/page.tsx`, `types/index.ts`,
  `tailwind.config.ts` (keyframe `catchphrase-flip`), `package.json` (6 scripts), `CLAUDE.md`, `AGENTS.md`. 72 file
  names contain "catchphrase". None under `native/` or `native-tv/`.
- **Database (production):** tables `catchphrase_bank` (690 rows), `catchphrase_matches` (0), `catchphrase_puzzles`
  (0), `catchphrase_puzzle_secrets` (0), `catchphrase_attempts` (0); functions `catchphrase_is_reveal_order`,
  `_submit_guess`, `_credit_points`, `_layout_letters`, `_pick_bank`, `_epoch_ms`, `_snapshot_at`, `_peek`, `_drive`;
  plus every index / constraint named `catchphrase_*`; `'catchphrase'` in CHECKs `game_sessions_type_valid` and
  `challenge_campaigns_game_types_valid`; **2 rows** in `game_sessions` with `game_type = 'catchphrase'`; 0
  `challenge_campaigns` with it in `game_types`. Advisory-lock key prefix `'catchphrase:'` inside `catchphrase_drive`.
- **Stored / wire ids in code:** `CATCHPHRASE_GAME_ID = "catchphrase"` (`lib/catchphraseShared.ts`),
  `CATCHPHRASE_PRIZE_DEFINITION_ID = "catchphrase_challenge"` (`lib/catchphrasePrizes.ts`), `PromoGameId`, the
  `GAME_TILE_THEMES` key, `venueGameCards` key/path, `types/index.ts` union, Realtime channel prefix, `wait:catchphrase`,
  data-testids (`catchphrase-board`, `tv-catchphrase-*`, …), usage-counter log names, env names (`*CATCHPHRASE*`).
- **Vercel:** `NEXT_PUBLIC_CATCHPHRASE_ENABLED` in Production and Preview (`feat/catchphrase`).
- **Private writer repo** `../hightop-question-writer`: folder `catchphrase/` (`REVIEW.md`, `WRITING_RULES.md`,
  `generate.mjs`, `validate.sh`, `puzzles.json`), 14 mentions.

## Phases

| Phase | What | Model | Effort | Reason |
|---|---|---|---|---|
| **1** | Migration: rename DB objects + stored ids, old-name shims; apply to production | Opus 5.5 | high | Production migration, data change, grants on SECURITY DEFINER functions, race-sensitive RPCs |
| **2** | Code rename: files, identifiers, routes + redirects, flag, on-screen name, tests, name tripwire test | Sonnet 5.5 | high | ~150 files, well specified but wide; registries pinned by contract tests; layout checks at 350/289 px |
| **3** | Docs, CLAUDE.md / AGENTS.md / SYSTEM_CONTEXT.md, memory, private writer repo | Haiku 5.5 | low | Mechanical renames and prose edits; no code paths |
| **CR1** | Code review of 1–3 → remedial phases | Opus 5.5 | high | Reviews a production migration, redirects and the flag fallback |
| **CR1.1** | A TV's saved "catchphrase" screen pick maps to `snatchphrase` (F1) | Sonnet 5.5 | low | One pure function, one test, one allowlist line |
| **CR1.2** | Docs: restore the real 2026-12-07 migration file names and branch, point at where the live SQL is now (F2) | Haiku 5.5 | low | Docs only |
| **Ship** | O1 cleared; Vercel var; PR, CI, merge; production checks | Sonnet 5.5 | medium | Runbook steps; the risky part (migration) is already applied and reviewed |
| **C1** | Cleanup ≥ 2 days after Ship: drop DB shims and old CHECK value; drop flag fallback | Opus 5.5 | medium | Small but destructive production migration; must confirm nothing calls the old names |
| **R** | ~30 days after Ship (~2027-01-22): remove the `/catchphrase` redirect and API rewrite | Haiku 5.5 | low | Two config entries and one test |

The old Catchphrase plan's Phase 8 (usage compare, due ~2026-12-14) is independent: if it is still open, run it
before Phase 1 or read both old and new usage-counter names afterwards.

---

## Phase 1 — Database migration (Opus 5.5 / high)

**Goal:** after this phase the database uses only `snatchphrase` names, and the code live on `main` still works.

1. Set up the worktree: `cd .claude/worktrees/snatchphrase && npm ci`.
2. Read the live definitions first (never copy from the 12-07 files; later migrations changed the CHECKs —
   `20261130233000_game_sessions_crowd_sourced.sql`, `20261201170000_crowd_sourced_night_prizes.sql`): use
   `pg_get_constraintdef` / `pg_get_functiondef` via a read-only script (`node --env-file=.env.local`, see the
   memory note on querying production; never read `.env.local` itself).
3. `supabase migration new snatchphrase_rename`. In one transaction:
   - `alter table … rename to snatchphrase_*` for the 5 tables; rename every `catchphrase_*` index and constraint
     (`alter index … rename`, `alter table … rename constraint`). Grants and RLS follow the table; re-assert them
     anyway (`tests/supabase-migration-grants-contract.test.ts`).
   - Recreate all 9 functions as `snatchphrase_*` with bodies referring to the new tables and functions (and
     advisory-lock prefix `'snatchphrase:'`). `revoke all … from public, anon, authenticated; grant execute … to
     service_role` on each (`tests/security-definer-execute-contract.test.ts`). The constraint that calls
     `catchphrase_is_reveal_order` / `catchphrase_layout_letters` must be re-pointed to the new functions before the
     old ones become wrappers.
   - **Shims (D4):** replace each old-name function that live code calls — `catchphrase_drive`, `_peek`,
     `_submit_guess`, `_credit_points` — with a one-line wrapper calling the new function (same signature, same
     revoke/grant). Drop the internal-only old functions. Create views `catchphrase_puzzles` (read by
     `lib/leaderboard.ts`) and `catchphrase_bank` (read/upserted by the sync script) as simple
     `security_invoker` views over the new tables, `service_role` only (grants test).
   - CHECKs: allow both `'catchphrase'` and `'snatchphrase'` (live code still writes the old one); `update
     game_sessions set game_type = 'snatchphrase' where game_type = 'catchphrase'` (2 rows); same `array_replace`
     for `challenge_campaigns.game_types` (0 rows today — write it anyway). Check any table storing prize definition
     ids for `catchphrase_challenge` (0 campaigns found, so expected none) and update it too.
   - Header comment: what, why (trademark), the undo (reverse renames), and that C1 removes the shims.
4. Prove it locally before production: `npm run test:catchphrase-sql` (PGlite/Postgres harness) against the old
   migrations + the new one, and `npm run test:catchphrase-race`. Extend the SQL test so both old-name wrappers and
   new names give the same result.
5. `supabase migration list` and `supabase db push --dry-run` must show only this migration; then
   `supabase db push`. After: read-only checks — new tables hold 690 bank rows, old views return the same, 0 rows
   with `'catchphrase'` in `game_sessions`, and a `catchphrase_peek` call (wrapper) still returns a snapshot.
6. Commit locally. Handoff records the migration name, row counts before/after and the undo.

**Test that must fail before the fix:** a new case in the SQL test that calls `snatchphrase_peek` /
`snatchphrase_submit_guess` (doesn't exist before the migration).

## Phase 2 — Code rename (Sonnet 5.5 / high)

1. **Files:** `git mv` every path containing `catchphrase` (72 files, including `app/catchphrase` →
   `app/snatchphrase`, `app/api/catchphrase` → `app/api/snatchphrase`, `components/catchphrase` →
   `components/snatchphrase`, `lib/catchphrase*.ts`, `lib/promo/themes/catchphrase.ts`, scripts, tests, fixtures,
   helpers, `components/venue-screen/*Catchphrase*`). Then replace `catchphrase`→`snatchphrase`,
   `Catchphrase`→`Snatchphrase`, `CATCHPHRASE`→`SNATCHPHRASE` in `app/ components/ lib/ types/ scripts/ tests/
   tailwind.config.ts package.json`. **Never run the replace over `data/`, `supabase/migrations/` or
   `.tmp-recovery-live-trivia-backup/`** (D3).
2. **DB names in code** switch to the Phase 1 names: `.rpc("snatchphrase_*")`, `.from("snatchphrase_puzzles")`
   (`lib/leaderboard.ts`), `.from("snatchphrase_bank")` (sync script).
3. **Ids:** `SNATCHPHRASE_GAME_ID = "snatchphrase"`, `SNATCHPHRASE_NAME = "Snatchphrase"`, prize definition
   `snatchphrase_challenge`, `PromoGameId` / `GAME_TILE_THEMES` / `venueGameCards` keys, path `/snatchphrase`,
   hashtags, `fileSlug`, Realtime channel prefix, testids, Tailwind keyframe `snatchphrase-flip`, npm scripts
   (`test:snatchphrase-sql`, `snatchphrase:sync`, …).
4. **Flag (D6):** one reader (`isSnatchphraseEnabled` in `lib/snatchphraseShared.ts`) with the old-name fallback.
5. **Old addresses (D5):** `redirects()` and `rewrites()` in `next.config.ts`; a test that pins both.
6. **Tests that read migration text:** `tests/lib.catchphrase-engine.test.ts` and `tests/lib.catchphrase-shared.test.ts`
   pin constants against the 12-07 migrations; point them at the rename migration (the live bodies). Collapse the SQL
   and race scripts' two `name` passes into the new name (keep `runRename()` until C1).
7. **Tripwire:** `tests/snatchphrase-name-contract.test.ts` fails if `/catch.?phrase/i` appears in any tracked file
   outside an allowlist: the two old migrations, Phase 1's migration, `data/**`, `.tmp-recovery-live-trivia-backup/**`,
   this plan + its handoffs, the redirect/rewrite and flag-fallback lines, `scripts/snatchphrase-rename-check.cjs` and
   `runRename()` in the SQL test (C1 and R shrink the allowlist).
8. **Look:** the tile title (one long word, `components/game-themes/gameTileThemes.tsx` ~L460, now 12 letters, was
   11) and tutorial cards at 350 px and 289 px (`tests/tutorial-statement-layout-contract.test.ts`); the TV board
   header; the Share to social design. Browser checks from a scratchpad clone with mocked routes (CLAUDE.md).
9. `npm run test`, `npm run lint`, `npx tsc --noEmit` (not at the same time as a build), `npm run
   test:snatchphrase-keyboard`. Commit.

## Phase 3 — Docs, memory, writer repo (Haiku 5.5 / low)

- `git mv docs/catchphrase-plan*.md docs/snatchphrase-*` (15 files) and replace the name in their prose and every
  other doc (except D3 files). Update the moved plan's status line to point here.
- Rewrite the standing rule "internal id `catchphrase` never changes" to "on-screen name only via
  `SNATCHPHRASE_NAME`; renamed from Catchphrase 2026-12 for trademark reasons; never reintroduce the old name".
- `CLAUDE.md` Feature-rules row, `AGENTS.md` (L51–54, L228), `SYSTEM_CONTEXT.md`, and any test that reads a doc
  (re-include in `ci.yml` if needed — `tests/build-skip-contract.test.ts`).
- Memory: rename `project_catchphrase.md` → `project_snatchphrase.md` and its `MEMORY.md` line.
- Private writer repo `../hightop-question-writer`: `git mv catchphrase snatchphrase` (move untracked `puzzles.json`
  along), replace the 14 mentions, commit there (its own repo; push per its usual flow). Update sync/validate usage
  comments in this repo to `../hightop-question-writer/snatchphrase/puzzles.json`.
- Commit.

## CR1 — Code review (Opus 5.5 / high)

`/code-review` the branch diff against `main`, focused on: the migration (renames complete? wrappers exact? grants,
RLS, SECURITY DEFINER `search_path`), anything still calling an old name, the rewrite keeping POST, flag fallback,
the tripwire allowlist. Findings become remedial phases CR1.1… in this plan (CLAUDE.md rule).

### CR1 findings (2026-12-21, Opus 5.5 / high)

Reviewed `2f7b3e58..b10c86f6` (181 files). Every code file except five is the old file with
catchphrase→snatchphrase substituted, byte for byte (checked by script); the five non-mechanical changes are the flag
fallback, the redirect/rewrite, the tile title size, the npm scripts and the SQL/race test harnesses. The migration
(already live) checks out: 5 tables + every constraint/index renamed by name with a leftover check; 9 functions
recreated with identical bodies, `search_path = public`, SECURITY DEFINER only on the 4 entry points, execute for
`service_role` only; the 4 wrappers are exact (same signatures and parameter names, INVOKER, same volatility) and the
old and new code share one advisory-lock key, because the wrappers call the new `snatchphrase_drive`; the 2 views are
`security_invoker`, `service_role` only; both CHECKs keep every value from their latest definition (12-07, nothing
later touched them). No other SQL object names a game id with `catchphrase`. The rewrite keeps POST (`next.config.ts`
`rewrites()`, `proxy.ts` passes `/api/*`); the flag fallback is right (`??`, so an empty new value means off, pinned in
`tests/snatchphrase-name-contract.test.ts`). Proof run in CR1: `npm run test` 730 files / 10,379 tests pass, `npm run
lint` 0, `npx tsc --noEmit` 0, `npm run test:snatchphrase-sql` passes.

| # | Finding | File:line | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | A TV's saved screen pick `catchphrase` is no longer a known view, so it falls back to Auto | `lib/tvView.ts:6-29` (`TV_VIEWS`, `parseTvView`); `lib/tvApp.ts:186-191` (`readTvView` reads `tp_tv_view`) | Introduced | Low | A bar picked the game's screen in the TV menu before Ship (`tp_tv_view = "catchphrase"` in the TV's localStorage). After Ship the TV reloads, `parseTvView("catchphrase")` returns `"auto"`, and the TV rotates instead of showing the game until someone re-picks it. An old TV page still polling `/api/venue-screen/state?view=catchphrase` gets Auto the same way. | `parseTvView` maps the raw value `catchphrase` to `snatchphrase` before the `isTvView` check; Phase R removes the mapping | CR1.1 |
| F2 | The mechanical doc rename turned real history into names that don't exist: the 2026-12-07 migrations are cited as `20261207144209_snatchphrase.sql` / `20261207150621_snatchphrase_engine.sql`, and the game's old branch as `feat/snatchphrase` | `docs/snatchphrase-plan.md:179-180, 273-274, 460, 470-472, 480, 502, 508, 515`; `AGENTS.md:53`; the moved handoffs `docs/snatchphrase-plan_PHASE_*_HANDOFF.md` | Introduced | Nit | An agent following the game plan's "As built" line to find `snatchphrase_drive` opens a file that doesn't exist, and doesn't learn that the live bodies are now in `20261221200551_snatchphrase_rename.sql`. | Cite the files without the old word: "the 2026-12-07 game migrations (`20261207144209_…`, `20261207150621_…_engine`)", add the rename migration as the live home, and call the old branch "the original game branch (PR #82)" | CR1.2 |

Checked and accepted (no phase):
- **TV pages open across the deploy** keep the old page's code until they reload. If a match is in play at that bar,
  the new state API answers `mode: "snatchphrase"`, which the old page doesn't know: it shows an empty stage (no crash;
  `getVenueScreenTheme` falls back to the idle theme) until the TV reloads (menu → Reload, or the app restarts). 0
  matches have ever been played, so the chance is tiny. Ship's production check reloads the test TV anyway.
- Realtime channel names, usage-counter log names and the tutorial-seen key change with the name (Phase 2 handoff §5):
  open pages fall back to polling, a player may see the tutorial once more, usage compares read both names.
- `story_share_events_game_type_valid` never listed the game under either name: pre-existing, and its writer drops
  unknown games silently. Not this plan's.
- Still unverified (unchanged since Phase 1): the real 25-connection race (`npm run test:snatchphrase-race`, needs a
  local Postgres), and a live match through the wrappers.

### CR1.1 — Saved TV pick carries over (Sonnet 5.5 / low)

Branch `feat/snatchphrase-rename`, worktree `.claude/worktrees/snatchphrase`. Awaiting Andrew's OK.

1. **Test first** (must fail before the fix): in the TV view tests (`tests/lib.venueScreen-view.test.ts`, or a new
   `tests/lib.tvView.test.ts`), `expect(parseTvView("catchphrase")).toBe("snatchphrase")` and
   `expect(parseTvView(" CatchPhrase ")).toBe("snatchphrase")`. Run it; it fails (returns `"auto"`).
2. In `lib/tvView.ts`, inside `parseTvView`, after `raw` is trimmed and lower-cased: map `catchphrase` to `snatchphrase`
   (e.g. `const LEGACY_TV_VIEWS: Readonly<Record<string, TvView>> = { catchphrase: "snatchphrase" };` and
   `const view = LEGACY_TV_VIEWS[raw] ?? raw;`). Comment: old name before the 2026-12 rename,
   `docs/snatchphrase-rename-plan.md` F1, removed in Phase R. `readTvView` and the state route both go through
   `parseTvView`, so nothing else changes.
3. Tripwire: add `{ file: "lib/tvView.ts", line: /catchphrase|before the 2026-12 rename/i }` and the same for the test
   file to `LINE_ALLOWED` in `tests/snatchphrase-name-contract.test.ts`, marked "until Phase R".
4. Add "the `lib/tvView.ts` legacy mapping, its test lines and their allowlist entries" to Phase R's list below.
5. Proof: `npx vitest run tests/lib.tvView tests/snatchphrase-name-contract.test.ts`, then `npm run test`,
   `npm run lint`, `npx tsc --noEmit`. Commit locally; short handoff `docs/snatchphrase-rename-plan_PHASE_CR1.1_HANDOFF.md`.

### CR1.2 — Docs point at real files (Haiku 5.5 / low)

Same branch. Awaiting Andrew's OK. Docs only; no test change unless the tripwire flags a line.

1. `git grep -n -E "2026120714420\w*_snatchphrase|20261207150621_snatchphrase|feat/snatchphrase([^-]|$)" -- docs AGENTS.md`
   lists every line (about 30, in `docs/snatchphrase-plan.md`, its handoffs and `AGENTS.md:53`). Leave
   `docs/snatchphrase-rename-plan*` alone.
2. Replace each migration name with the file's timestamp prefix and no game word, e.g. `20261207144209_…sql` and
   `20261207150621_…_engine.sql` (the real files are `supabase/migrations/20261207144209_*.sql` and
   `20261207150621_*.sql`; never write the old word, the tripwire forbids it). Replace `feat/snatchphrase` (the old
   branch) with "the original game branch (PR #82)".
3. In `docs/snatchphrase-plan.md` "As built (Phase 2)" (~L273) and in its Standing rules, add one line: "Since
   2026-12-21 the live function bodies are in `supabase/migrations/20261221200551_snatchphrase_rename.sql`."
4. `AGENTS.md:53`: drop "(branch …)"; the game is live.
5. Proof: `npx vitest run tests/snatchphrase-name-contract.test.ts tests/build-skip-contract.test.ts` and the grep in
   step 1 returns nothing outside the rename plan. Commit locally; one-paragraph handoff
   `docs/snatchphrase-rename-plan_PHASE_CR1.2_HANDOFF.md`.

## Ship (Sonnet 5.5 / medium)

1. O1 cleared by Andrew.
2. `vercel env add NEXT_PUBLIC_SNATCHPHRASE_ENABLED production` (D6) **before** merging; append to `.env.local`
   with `>>`.
3. Push, one PR (code + docs), `gh pr checks <n> --watch`, merge (auto-merge when green and verified).
4. On production: `/snatchphrase` loads; `/catchphrase` redirects; venue home tile says Snatchphrase; TV display;
   Prizes wizard lists Snatchphrase; Share to social shows it; `npm run snatchphrase:sync -- --dry-run` reads 690.
5. Tell Andrew to remove `NEXT_PUBLIC_CATCHPHRASE_ENABLED` from Vercel and its `.env.local` line (after C1).
   No native or TV app release (website only).

## C1 — Cleanup (Opus 5.5 / medium), ≥ 2 days after Ship

New migration: drop the 4 wrapper functions and 2 views; re-run Phase 1's stored-id updates (`game_sessions`,
`challenge_campaigns.game_types` / `reward_definition_id`: the old code writes old ids until Ship); then CHECKs allow
only `'snatchphrase'`. Rollup history heals on its next refresh (it rebuilds 90 days from `game_sessions`). Safe once the new code has been live ≥ 2 days: only pages still open from before the deploy call the old
names. Remove the flag fallback; shrink the tripwire allowlist. Same §Database changes checks. Local commit,
small PR.

## R — Remove old addresses (Haiku 5.5 / low), ~2027-01-22

Delete the `/catchphrase` redirect and `/api/catchphrase` rewrite from `next.config.ts`, their test, and their
allowlist entries; and the saved-TV-pick mapping in `lib/tvView.ts` (CR1.1), its test lines and allowlist entries. Can ride in any PR that touches `next.config.ts` by then.

## Cost

No new cron, poll, paid API or query. Redirect and rewrite cost nothing extra. The migration renames in place (no data
copy). Usage-counter log names change at Ship, so later usage comparisons read both names for the overlap week.
