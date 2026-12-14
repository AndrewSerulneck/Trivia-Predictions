# Fire TV plan — Phases 5, 12 and 14.2 handoff (device reviews)

**For Andrew:** You tested both Amazon apps from the Appstore, and both passed: the Fire OS app (1.0.1) and the Vega OS
app (1.0.0 build 1). The game-day sports screens also looked right. Nothing needs fixing and nothing was deployed. Only
Phase 15, the close-out, is left, around 2026-12-13.

**For the next agent (Phase 15):**
- **What happened (2026-12-06):** Andrew reported that the whole of
  `docs/tv-display-physical-device-checklist.md` §G1–G4 passed on a Fire OS stick and on a Vega OS stick. Both ran the
  Appstore builds: Fire OS 1.0.1 (vc4) and Vega 1.0.0 b1 (release
  `amzn1.devportal.apprelease.07e94ab9e2fa46f29a4979c5183c6bc8`). §G5, the game-day screens, also passed (Phase 12).
  No findings and no fixes. Stick models and OS versions weren't recorded. The Vega search problem from 2026-12-03 is
  gone, because the app now installs from the Appstore.
- **Files:** `docs/fire-tv-app-plan.md` (status line; rows 5, 12, 14.2 → done; row 15 → Next), this note.
- **Branch:** `feat/fire-tv-vega`. It has the three unpushed docs commits from Phase 14.1 (`3807e88e`, `7ad3bfbf`,
  `7f5d313e`) plus this commit. Everything is docs only: no CI, no Vercel. These commits go out with the Phase 15 PR, per
  the batching rule in `CLAUDE.md`. Uncommitted changes to `.claude/settings.json`, `AGENTS.md` and `CLAUDE.md` on this
  branch belong to other work (Crowd Sourced). Leave them out of this branch's commits.
- **Next: Phase 15** (Haiku 5.5 / low), about 2026-12-13. Follow "Phase 15 — Close-out" in the plan. Compare `[tv-state]`
  request **rates**, never totals (CR1.4 counter limit). Add the Standing rules section, the CLAUDE.md feature-rules row,
  `SYSTEM_CONTEXT.md` and the memory note. Then push this branch (or rebase these commits onto a fresh branch from
  `main`), open one PR and merge it once CI passes.
