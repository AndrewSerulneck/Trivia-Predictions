# Admin simplification — Phase 9 handoff (Variety overview)

## For Andrew
Variety now opens on an overview: a header ("Live N · Speed N · P% mapped"), then one block per category for both
games, with a bar per area and thin areas in lighter indigo. Click a category for the area × era table, which now has
row, column and grand totals and shaded cells. "All categories" goes back. Add area, the On switch and Top subjects are
unchanged. **Not live yet**: committed locally on `feat/admin-content-pages`, ships with Ship-C. Needs you: nothing
now; after Ship-C open Variety once and check the header against the plan's §2 (Live 3,922 · Speed ~4,100).

## For the next agent
1. **Next:** CR-C (Opus 5.5 / high): review Batch C (Phases 8–9), write findings into the plan as remedial phases
   (CLAUDE.md rule), then Ship-C (one push, one PR, CI once, merge). Out of scope: Batch D.
2. **State:** branch `feat/admin-content-pages`; Phase 8 and 9 commits local, nothing pushed. No migration, data change
   or env var.
3. **Decisions:** D5 (overview then drill-down). No new RPC: the overview loops `question_variety_report` for every
   category of both games (≈ 18 admin-only reads per page open and per return to the overview; no polling).
4. **Files:** `lib/questionVariety.ts` (`summarizeReport`, `readVarietyOverview`), `types/questionVariety.ts`
   (`VarietyOverview*`), `app/api/admin/trivia/variety/route.ts` (`overview=1`),
   `components/admin/sections/TriviaVarietySection.tsx` (overview view + helpers `overviewHeader`, `barWidth`,
   `thinAreas`; table totals), tests `tests/api.admin.trivia-variety.test.ts`, `tests/components.trivia-variety.test.ts`.
5. **Traps:** no inline styles, so bar widths come from a fixed 11-step class list (`barWidth`). "Mapped %" counts
   `unmapped` over `tagged` across both games. Speed `untagged` shows in the block only when non-zero.
6. **Verified:** `npm run test` 692 files pass; lint and `tsc` clean on source (see final message). Unverified: the page
   signed in with real data (needs admin login).
7. **Open questions:** none new (§8 Q1–Q2 still open).
8. **First steps:** read both phase handoffs, `git diff origin/main..HEAD`, review, write CR-C rows. Consider the unused
   paid streaming approve path from Phase 8.
