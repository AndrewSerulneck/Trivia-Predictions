# Category Blitz six categories — CR1 handoff (code review, 2026-12-06)

## For Andrew

- **What happened:** a code review of Phases 1–3. Each finding was checked by hand. 8 findings: one matters before
  shipping, two are visible on the TV, the rest are small.
- **The one that matters (F1):** a round now has 6 categories, but the server still accepts answers for categories
  7–12. Someone sending answers by hand (not through the app) could score extra points. **Not live**: nothing on
  this branch is pushed. CR1.1 fixes it and must ship with the rest.
- **On the TV:** with fewer than 5 players, the results cards stretch to fill the screen (F3). A category name long
  enough to need 3 lines would overlap the row below (F2); no category today is that long.
- **Small:** the how-to-play picture still shows "Musician" (F6); saved schedules would change length when edited
  (F4; all 31 are switched off); the migration's safety check is looser than its comment says (F5); one text size (F8).
- **Live?** No. Branch `feat/category-blitz-six-tv`, not pushed; database unchanged.
- **Needs you:** OK to do the fixes CR1.1–CR1.4 (all four recommended; CR1.1 is required before Phase 4).

---

## For the next agent (CR1.1 first)

### 1. Goal and scope
Do CR1.1–CR1.4 in `docs/category-blitz-six-categories-tv-plan.md` (§CR1 findings + phase details), **after Andrew's
OK**. Each phase: failing test first, fix, `npm run test` / `npm run lint` / `npx tsc --noEmit`, commit locally,
short handoff `…_PHASE_CR1.x_HANDOFF.md`. Out of scope: pushing (Phase 4 pushes the whole batch), applying the
migration, the die timing, F7 (goes to Phase 5's real-TV check).

### 2. Starting state
Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/cbz-six-tv`, branch
`feat/category-blitz-six-tv`, based on `origin/main` `789fbe07`. Commits: Phase 1 `1a94a53c`, Phase 2 `d7b38a64`,
Phase 3 `0d3b4e5d`, CR1 (this commit: plan + this note only). **Nothing pushed.** Local `main` is stale: diff against
`origin/main`. The main checkout (`/Users/andrewserulneck/Documents/Trivia-Predictions`, branch `feat/fire-tv-vega`)
has another agent's uncommitted work: don't touch it. Migration
`supabase/migrations/20261207022212_category_blitz_six_categories_one_minute.sql` is written, not applied.

### 3. Decisions
D1–D5 in the plan (D2 = 120 s). CR1 choices: F1's fix validates against the round's own `categories.length`, not
the constant 6, so a 12-category round in progress across the deploy keeps accepting indices 6–11. F5 edits the
unapplied migration in place (it was never applied or pushed; check `supabase migration list` first). F7 gets no
phase, only a Phase 5 check.

### 4. Files touched by CR1
`docs/category-blitz-six-categories-tv-plan.md` (status, phase table rows CR1.1–CR1.4, §CR1 findings + phase
details, Phase 5 pass line); this note. No code changed.

### 5. Facts and traps
- Production, read-only on 2026-12-06: `category_blitz_continuous_config` has one row, `hc-cbz-live` 180 / 180;
  `category_blitz_schedules` has 31 rows, all `is_active=false` (window_minutes 13–723).
- Longest category in `data/category-blitz/category-pool.json` (883 categories): 40 chars, "A type of government or
  political system"; 136 are over 28 chars (the 80 px size), none over 45.
- `scoreRound`'s standard judge defaults a missing verdict to valid (`verdict?.valid ?? true`,
  `lib/categoryBlitz.ts:1569`); reverse rounds don't use the category at all except as a moderation label. That's
  why F1 scores in both modes.
- Next-round timing: `nextRoundStartAtMs` (`lib/categoryBlitzShared.ts:137`) is `scoredAt + intermission` once
  scored, so the deploy/migration order in Phase 4 is safe for a round in flight.
- `grep` in this shell is a wrapper: use `/usr/bin/grep`. macOS `sed -i ''`. A scratchpad Node script needs the
  absolute path `…/Trivia-Predictions/node_modules/@supabase/supabase-js/dist/index.mjs` to import the client.
- Scratchpad screenshot scripts from Phases 2–3 were in `/private/tmp/claude-501/s/469422754083/scratchpad/cbz-shot`
  and may be gone; the Phase 2 and 3 handoffs (§6) describe how to rebuild them.

### 6. Build / test / verify
`npm run test`, `npm run lint`, `npx tsc --noEmit` from the worktree (never typecheck and build at once). CR1 changed
docs only, so no suite was re-run for it; Phase 3 left 9,351 tests green. Verified by reading code: F1, F3, F4, F5,
F6, F8. F2 verified as a layout rule; no current name triggers it. F7 unverified.

### 7. Open questions for Andrew
OK to do CR1.1–CR1.4? (Optional, from Phase 1: trim the die hold ~0.35 s.)

### 8. Recommended first steps
CR1.1 on **Opus 5.5 / high**: write the failing scoring test (index 8 in a 6-category round) and the submit test
(12-category round, index 11 accepted), then the fix. Then CR1.2 (Sonnet 5.5 / medium), CR1.3 (Opus 5.5 / low),
CR1.4 (Sonnet 5.5 / medium), then Phase 4 ships the batch.
