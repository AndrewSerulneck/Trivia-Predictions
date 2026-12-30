# TV logo reveal: Ship handoff (2026-12-29)

**Plan closed 2026-12-29 (Andrew).** No phases remain; the Phase 5 and Release steps below are reference only.

**For Andrew:** the website now has the new logo reveal and the explosion video is gone. The reopen fix (logo every time
the app appears) needs the app update, which is not released yet. Next is a short check at your Fire Stick.

**For the next agent.** Shipped from `feat/tv-logo-reveal` in one PR (website, both app sources, docs). Before the push:
`npm run test` 11,896 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` clean. No migration, env var, cron or
app version change: Vega is still 1.1.2, Fire OS 1.1.1 / vc6. Until the apps are released, installed apps show the web
version of the reveal on a fresh launch only. First step: Phase 5 in the plan (Opus 5.6 / medium), with Andrew at the
stick: record the installed app version, then `npm run fire-tv:dev -- <tv-ip>`.
