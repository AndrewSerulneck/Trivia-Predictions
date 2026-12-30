# TV logo reveal: CR1.1 handoff (2026-12-29)

**For Andrew:** two of the five review bugs are fixed. Try demo no longer plays a second logo, and a slow web browser no
longer chimes after the logo has gone. Nothing is live yet. Left: CR1.2 and CR1.3 (need your OK), then Ship.

**For the next agent.** Changed: `components/venue-screen/TvDemo.tsx` (`intro={false}`),
`components/venue-screen/TvLogoReveal.tsx` (a cue more than `CHIME_LATE_MS` late is skipped; a chime still at
`currentTime` 0 is paused on cleanup), `tests/components.tv-logo-reveal.test.ts` (4 new tests; the late cue, unstarted
chime and Try demo ones failed first). Verified: `npm run test` 11,886 passed, 13 skipped; lint and `tsc` pass. In
Chromium on a dev server with no `.env.local` and a dead Supabase address: Try demo shows no logo; with the logo switched
on there for the check only, the chime rang on cue, and after a 1.5 s main-thread freeze it didn't ring. The venue display
can't render without a database, so it wasn't driven in a browser; its default (`intro` on) is unchanged. Branch
`feat/tv-logo-reveal`, committed locally, not pushed; no data, env or cron change. Other facts and traps:
`docs/tv-logo-reveal-plan_PHASE_CR1_HANDOFF.md` §5.

**Next:** CR1.2 (Fire OS, F3), steps in the plan; write its `RevealGateTest.kt` cases first. Model / effort: Opus 5.6 /
high. It waits for Andrew's OK.
