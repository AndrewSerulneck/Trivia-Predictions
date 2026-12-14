# TV remote control: Phase 9.1 handoff (display-off venues are never offered)

**For Andrew:** a venue whose TV display is switched off no longer shows in the nearby list, and typing its code on the
TV says the code wasn't found. Not live yet (ships in Phase 10). Nothing needed from you for this one.

**For the next agent:** changed `lib/tvNearby.ts` (`findTvNearbyVenues` skips `screen_enabled === false`),
`lib/displayCodeLookup.ts` (`findVenueByDisplayCode` returns null for it; `findVenueIdByDisplayCode`, the `/tv/<code>`
short link, unchanged on purpose), tests `tests/lib.tvNearby.test.ts` and `tests/api.tv-display-code.test.ts` (both
new cases seen failing first), and the plan. `tests/api.tv-app.test.ts` needed no change: it mocks the lookup and
already covers the null answer. Verified by `npm run test`, `npm run lint`, `npx tsc --noEmit` (all green). No
migration, data, env or deploy change. Branch `feat/tv-remote-control`, committed locally, not pushed.
`docs/crowd-sourced-tv-display-plan.md` (untracked) belongs to another plan: leave it.
**Next:** 9.2 (Sonnet 5.5 / medium) once Andrew says OK; steps in the plan under "9.2".
