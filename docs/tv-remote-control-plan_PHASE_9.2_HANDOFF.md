# TV remote control: Phase 9.2 handoff (scan-limit message; Escape in keyboard test mode)

**For Andrew:** if one bar's Wi-Fi scans the TV's QR too many times in an hour, the phone now says "Type your code on
the TV." instead of an error. The other fix only affects testing on a computer. Not live yet (ships in Phase 10).
Nothing needed from you for this one.

**For the next agent:** changed `app/owner/display/connect/page.tsx` (`rate_limited` → the `"type"` outcome;
`unavailable` still shows the error with Try again) and `components/venue-screen/TvConnectScreen.tsx` (the capture
keydown listener returns early on `Escape`, so `installTvTestKeys` hears it). Tests added to
`tests/tv-connect-signin-only-contract.test.ts` and `tests/components.tvConnectScreen.test.ts`, both seen failing
first. Verified by `npm run test`, `npm run lint`, `npx tsc --noEmit`, and both fixes checked in a real browser (scratch copy, no `.env.local`, mocked API: the phone
page message with no Try again; Escape from confirm to list to code boxes at `/tv-app?tvtest=1`). No migration, data, env or deploy change. Branch `feat/tv-remote-control`, committed locally, not
pushed. `docs/crowd-sourced-tv-display-plan.md` (untracked) belongs to another plan: leave it.
**Next:** 9.3 (Haiku 5.5 / low) once Andrew says OK; steps in the plan under "9.3".
