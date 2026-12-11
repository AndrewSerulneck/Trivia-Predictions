# Admin simplification — Phase 1 handoff (menu cleanup)

## For Andrew
The admin menu is smaller. Username Moderation, Category Blitz and Crowd Sourced (AI verdicts) pages are gone. Squares and Brackets appear only near their season. "Ready"/"Planned" badges are gone. Crowd Survey and Question Inventory now sit under Content. Not pushed, not live. Moderation, the Crowd Sourced judge and Category Blitz for players/partners are untouched. Nothing needs you.

## For the next agent (Phase 2 — Players page, Opus 5.5 / medium)
**Scope:** plan §6 Phase 2 only. Out of scope: Crowd Survey layout (3), Ads merge (4).

**State:** branch `feat/admin-simplification` (from `origin/main`), local commits only, nothing pushed/deployed. No data or DB changes. Commit 1 = plan file; Phase 1 = second commit.

**Decisions:** per plan §3 (D1–D10). Crowd Sourced lib code (`lib/crowdSourced/server/admin.ts`: `getCrowdSourcedOverview`, `correctVerdict`, `parseCorrection`; `lib/crowdSourced/admin.ts` types) is now unused by any page but **kept**: `countRoundsInGame` and `AdminResult` there are used by the survey. Optional later cleanup.

**Changed:**
- `components/admin/adminSectionMeta.ts`: removed 3 ids, `status` field and `MIGRATED_SECTIONS`; groups built by `itemsOf([...])` in menu order; new `SEASONAL_ADMIN_SECTIONS`.
- `components/admin/AdminShell.tsx`: no badges, no `LegacyPanel`; `isMenuItemShown` hides Squares/Brackets via `isSeasonalAdminMenuOpen`.
- `lib/seasonalGames.ts`: `isSeasonalAdminMenuOpen(key, now)`.
- Deleted: the three sections, `app/api/admin/crowd-sourced/route.ts` + its test, the `username-moderation-log` branch of `app/api/admin/route.ts`.
- New `tests/admin-nav-contract.test.ts` (pins menu + seasonal edges). Edited `category-blitz-sleep-contract` and `crowd-sourced-originality-contract` tests (removed deleted paths).
- Docs: CLAUDE.md Feature rules row, plan §9, crowd-sourced D65, squares plan note, Category Blitz plan line.

**Traps:** group lists live in the meta file only; Phase 2 must update `tests/admin-nav-contract.test.ts` (replace `accounts`, `venue-users` with `players`; old slugs resolve to `players` in `getAdminSectionBySlug`). `SEASONAL_ADMIN_SECTIONS` ids are `squares`/`brackets` but the game key is `bracket`. zsh: quote `--include='*.ts'`.

**Verified:** `npx tsc --noEmit` clean; `npm run lint` clean; targeted tests pass (nav contract, section-registry split, sleep, originality); full `npm run test` result in the final message.
**Unverified:** visual check of the menu in a browser (not run).

**Open questions:** none for Phase 1 (§8 Q1/Q2 still open, non-blocking).
**First steps:** read plan §6 Phase 2 and the auth.users rules; read `AccountsSection.tsx`, `UsersSection.tsx`, `app/api/admin/users`.
