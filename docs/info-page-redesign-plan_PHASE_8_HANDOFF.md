# /info redesign Phase 8 handoff (ship)

**For Andrew:** the new `/info` page is live (PR #109, merged by you 2026-12-21 21:55 UTC, squash commit `74f482f0`).
Checked on `hightopchallenge.com/info` at desktop and phone (390 px) width: new hero, Fire TV band, games switch and
cards, no sideways scroll, no console errors; old `/info#sports-games` links open the sports list. Snatchphrase isn't
on it yet (its rename isn't on `main`); it follows as a small PR (Phase 5). Nothing needs you.

**Shipped:** the 10 commits `f4398365` (Fire TV band) through `e677f20a` (CR1.1), squashed into `74f482f0` on `main`.
CI on the PR passed (build, lint, 3 test shards, validate); the Vercel production deploy of `74f482f0` succeeded.
No migration, env var, data change or native release.

**Trap:** `main`'s copy of this handoff (inside `74f482f0`) is the pre-merge draft. This corrected version is commit-only on
branch `docs/info-redesign-phase-8` (pushed, no PR, per CLAUDE.md "no docs-only follow-up PR"). Phase 5 starts its branch
from `docs/info-redesign-phase-8` (or cherry-picks its one commit) so the correction ships with Phase 5.
Also: `gh pr merge` on an already-merged PR checks out `main` and deletes the local branch; check `git branch
--show-current` after it.

**Local checks before push:** `npm run lint` and `npx tsc --noEmit` clean; `npm run test` passed on a clean run (an
earlier run, with lint alongside, had timing failures in `tests/components.crowd-sourced-game.test.ts`, which passes
alone; this branch doesn't touch Crowd Sourced).

**Next agent:** Phase 5 (Snatchphrase card + picture), Sonnet 5.5 / medium, once `docs/snatchphrase-rename-plan.md`
Phase 2 (`NEXT_PUBLIC_SNATCHPHRASE_ENABLED`, `/snatchphrase`) is merged to `main`. New branch from `docs/info-redesign-phase-8` (rebased on `main`); follow the plan's Phase 5 section.
