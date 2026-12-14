# TV remote control: Phase 9.3 handoff (five function declarations become arrow functions)

**For Andrew:** a style-only change, no behaviour change. Nothing is live and nothing needs you.

**For the next agent:** converted exactly five declarations to `const` arrow functions, same names and types:
`venueScreenWillBeIdle`, `selectScreen`, `selectAutoScreen` (`lib/venueScreen.ts`), `TvGameWaiting`
(`components/venue-screen/TvGameWaiting.tsx`), `TvJoinSteps` (`components/venue-screen/TvLiveTriviaPregame.tsx`).
No call happens at module load, so no hoisting fix was needed. Other `function`s in those files were left alone.
Verified: 31 related test files (472 tests) pass, `npx tsc --noEmit` clean, eslint clean on the three files.
No new test (style change). No migration, data, env or deploy change. Branch `feat/tv-remote-control`, committed
locally, not pushed. `docs/crowd-sourced-tv-display-plan.md` (untracked) belongs to another plan: leave it.
**Next:** 9.4 (Opus 5.5 / high) once Andrew says OK; steps in the plan under "9.4".
