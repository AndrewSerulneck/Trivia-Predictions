# /info redesign Phase 8 handoff (ship)

**For Andrew:** the new `/info` page (Phases 1–4, 6, 7, CR1.1, plus the Fire TV band) ships in one PR from
`feat/info-fire-tv-mention`. Snatchphrase isn't on it yet: its rename isn't on `main`, so it follows as a small PR
(Phase 5). Nothing needs you.

**Shipped:** the 10 commits from `f4398365` (Fire TV band) through `e677f20a` (CR1.1), plus this docs commit. Branch was
level with `origin/main` (`2f7b3e58`, PR #108), so no merge from `main` was needed.
**Verified before push:** `npm run lint` clean; `npx tsc --noEmit` clean; `npm run test` passed on its own (an earlier
run had timing failures in `tests/components.crowd-sourced-game.test.ts` while lint ran alongside; that file passes alone
and this branch doesn't touch Crowd Sourced). CI on the PR is the gate; the merge and the live check
(`hightopchallenge.com/info` at phone and desktop width) are reported in the session and recorded in the next PR that
touches this plan.
**No** migration, env var, data change or native release.

**Next agent:** Phase 5 (Snatchphrase card + picture), Sonnet 5.5 / medium, once `docs/snatchphrase-rename-plan.md`
Phase 2 (`NEXT_PUBLIC_SNATCHPHRASE_ENABLED`, `/snatchphrase`) is merged to `main`. Branch fresh from `main`; follow the
plan's Phase 5 section; record Phase 8's PR number and live-check result in the plan's status line in that PR.
