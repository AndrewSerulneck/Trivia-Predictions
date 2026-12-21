# Snatchphrase rename — Phase 2 handoff (code rename)

**Date:** 2026-12-21 · **Branch:** `feat/snatchphrase-rename` (worktree `.claude/worktrees/snatchphrase`) · **Plan:**
`docs/snatchphrase-rename-plan.md`

## Summary for Andrew

The code now calls the game **Snatchphrase** everywhere: screens, web addresses (`/snatchphrase`), the code, the tests
and the database calls. Old links still work: `/catchphrase` jumps to `/snatchphrase`, and phones still on the old page
keep playing. The old setting name `NEXT_PUBLIC_CATCHPHRASE_ENABLED` still turns the game on until cleanup. Nothing is
pushed or live: this is committed on the branch only. All tests, lint and the type check pass, and a real build worked.
One real problem was found and fixed: the longer name overflowed the Venue Home button on small phones. The title is now
a bit smaller so it fits. Still to do: Phase 3 (docs, memory, private puzzle repo), a code review, and then shipping,
which also needs your trademark check on the name (O1) and the new Vercel setting.

## For the next agent

### 1. Goal and scope
Phase 3 (Haiku 5.5 / low): docs, `CLAUDE.md`, `AGENTS.md`, `SYSTEM_CONTEXT.md`, memory, private writer repo. Out of scope:
code, database, `data/**` (D3), anything in Ship/C1/R.

### 2. Starting state
- Branch `feat/snatchphrase-rename`, code commit **0a8dfd8b** on top of Phase 1's c73559a2. Local only: nothing pushed,
  no PR, nothing deployed. Production DB: only Phase 1's migration (no change this phase).
- `.next` in the worktree holds a build made with fake env (gitignored). No dev server of mine is running (port 3217 stopped).

### 3. Decisions made (don't re-ask)
- Docs were **not** touched or moved in Phase 2 (plan puts that in Phase 3). Code comments already point at the new doc
  names (`docs/snatchphrase-plan.md` etc.), which don't exist until Phase 3's `git mv`. No test reads those docs.
- **Race and SQL scripts now test the new names only.** The old pass ("catchphrase" on the 2026-12-07 migrations alone) is
  gone; `runRename()` in `scripts/test-snatchphrase-sql.cjs` keeps the old-name wrapper checks until C1.
  `setup(db)` now defaults to the renamed schema; `setup(db, { renamed: false })` gives the pre-rename one.
- Tile title size changed from `clamp(18px,6.5cqw,30px)` to `clamp(15px,5.8cqw,30px)`
  (`components/game-themes/gameTileThemes.tsx`, snatchphrase theme). Measured in Nunito Black uppercase against the title
  column (`tile − min(40%,170px) − 20px`): old size overflowed by 2–3 px at tile widths 289 and 320 and had 0 spare at
  350; new size leaves 14 px (289) to 68 px (500).
- Share to social needs no change: its title is one tile per letter and shrinks to fit (12 tiles of ~77 px at scale 1).

### 4. Files
- 64 files `git mv`ed (`app/snatchphrase`, `app/api/snatchphrase/{guess,kick,state}`, `components/snatchphrase/*`,
  `components/venue-screen/{SnatchphraseScreen,TvSnatchphraseBoard,useSnatchphraseTvChannel}`, `lib/snatchphrase*.ts`,
  `lib/promo/themes/snatchphrase.ts`, `lib/venueScreenSnatchphrase.ts`, scripts, tests, fixtures, helpers) and the name
  replaced in ~120 files. The 2 old migrations, `scripts/snatchphrase-rename-check.cjs`, `data/**` were skipped.
- `next.config.ts`: `redirects()` (`/catchphrase` → `/snatchphrase`, permanent) and `rewrites()`
  (`/api/catchphrase/:path*` → `/api/snatchphrase/:path*`).
- `lib/snatchphraseShared.ts` `isSnatchphraseEnabled`: `NEXT_PUBLIC_SNATCHPHRASE_ENABLED ?? NEXT_PUBLIC_CATCHPHRASE_ENABLED`
  (`??`: an explicitly empty new value means off, it does not fall back).
- `tests/snatchphrase-name-contract.test.ts` (new): tripwire over `git ls-files` for `/catch.?phrase/i`; pins the redirect,
  the rewrite and the flag fallback. Allowlist: the 3 migrations, `data/`, `.tmp-recovery-live-trivia-backup/`, the rename
  plan + handoffs, `scripts/snatchphrase-rename-check.cjs`, itself, line-level entries (next.config, flag fallback, old
  migration file names, `runRename()` onward). **`PHASE_3_PENDING` (`docs/`, `CLAUDE.md`, `AGENTS.md`, `SYSTEM_CONTEXT.md`)
  must be deleted in Phase 3**, with the docs fixed, or the test hides old-name prose.
- `tests/lib.snatchphrase-engine.test.ts` / `-shared.test.ts` read the rename migration for function constants (table CHECKs
  still from the 2026-12-07 migration).

### 5. Facts and traps
- **Gap between Phase 1 and Ship:** old code in production still writes `game_type = 'catchphrase'` and could create
  campaigns with `catchphrase` / `catchphrase_challenge`. New code won't recognise those. At Ship run
  `npm run snatchphrase:rename-check` (reads production, REST); if any such rows exist, move them with a small data migration.
  C1 re-runs the update anyway.
- Realtime channel names, `localStorage`/`sessionStorage` keys and usage-counter log names changed with the name. Pages open
  during the deploy fall back to polling; saved per-device settings under old keys reset. Usage compares must read both names.
- `npx next typegen` is needed after the moves or `tsc` fails on stale `.next/types`.
- `.env.local` does not exist in this worktree (good for browser tests); the build used fake env.
- Not looked at in a browser: tutorial cards at 350/289 px, TV board header, Share to social picture, and old art images that
  might have the word baked in (file names are clean; pixels unchecked).

### 6. Build, run, test — verified
- `npm run test`: 730 files / 10,379 tests pass (1 file skipped as before). `npm run lint` 0. `npx tsc --noEmit` 0.
- `npm run test:snatchphrase-sql`: new-name pass + `runRename` pass OK. Race script SQL OK on single-connection PGlite;
  **the real 25-connection race (`npm run test:snatchphrase-race`) still has never run** (needs local Postgres).
- Build with game on (`NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9
  NEXT_PUBLIC_SUPABASE_ANON_KEY=fake SUPABASE_SERVICE_ROLE_KEY=fake npm run build`): OK; routes `/snatchphrase`,
  `/api/snatchphrase/*` present. `next start -p 3217`: `/catchphrase?demo=1` → 308 to `/snatchphrase?demo=1`; old and new
  API paths return identical replies for GET and POST. `npm run test:snatchphrase-keyboard` passed (289–412 px, WebKit + Chromium).
- The `/verify` skill was not used: it seeds the shared database and doesn't cover this game.

### 7. Open questions for Andrew
- O1 trademark check (blocks Ship). O2 outside-repo materials. Removing the old Vercel var / `.env.local` line after C1.

### 8. Recommended first steps (Phase 3, Haiku 5.5 / low)
1. `cd .claude/worktrees/snatchphrase`. `git mv docs/catchphrase-plan*.md` to `docs/snatchphrase-plan*.md` (15 files); replace
   the name in all docs except the D3 files and `docs/snatchphrase-rename-plan*`.
2. Rewrite the standing rule; update `CLAUDE.md` row, `AGENTS.md`, `SYSTEM_CONTEXT.md` (§ "Standing rules (Catchphrase)"
   at ~L610 of the old plan).
3. Delete `PHASE_3_PENDING` in the tripwire; `npx vitest run snatchphrase-name-contract` must pass. Check
   `tests/build-skip-contract.test.ts` / `ci.yml` if a test reads a doc.
4. Memory: rename `project_catchphrase.md` → `project_snatchphrase.md` and its `MEMORY.md` line. Writer repo
   `../hightop-question-writer`: `git mv catchphrase snatchphrase`, replace 14 mentions, commit there; update usage
   comments here to `../hightop-question-writer/snatchphrase/puzzles.json`.
5. Write `docs/snatchphrase-rename-plan_PHASE_3_HANDOFF.md`; commit locally. Then CR1 (Opus 5.5 / high).
