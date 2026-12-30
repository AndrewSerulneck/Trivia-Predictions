# TV logo reveal: CR1.2 handoff (2026-12-29)

**For Andrew:** on very weak Wi-Fi, the Fire Stick logo now stays up until the bar's screen arrives, instead of going away
early to an empty dark screen. It still always goes within 15 seconds. Nothing is live yet. Left: CR1.3 (Vega sticks, needs
your OK), then Ship.

**For the next agent.** Changed, in `native-tv/app/src/main/java/com/hightopchallenge/tv/`: `RevealGate.kt`
(`pageLeaving()`: forgets the old page, and ignores its late finish or "ready" until the next `pageLoading()`),
`RevealCover.kt` (passes it on, logs "page leaving"), `MainActivity.kt` (`shouldOverrideUrlLoading` calls it for an allowed
main-frame navigation). Tests: five new cases in `RevealGateTest.kt` (three failed first; the other two guard existing exits)
and the wiring in `tests/tv-app-contract.test.ts` (failed first).

Verified on the Android TV emulator (API 29) with the server from `docs/tv-logo-reveal-plan_PHASE_CR1_HANDOFF.md` §6,
times from the cover going up:

| Display page | Result |
|---|---|
| Answers after 8 s | Page ready at 8.39 s, lifts at 8.45 s; a screen capture mid-wait shows the full logo |
| Same, and the old page says "ready" late (0.95 s) | Ignored; lifts at 8.35 s, after the display's own "ready" |
| Never answers | Lifts at 15.0 s |
| Answers 204, so no new page ever comes | Lifts at 15.0 s |
| Answers at once | Lifts at 2.7 s, as before |

`npx vitest run` 11,886 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` pass; Gradle lint, unit tests (73) and
builds pass for debug and release. **Not verified:** a real Fire Stick (Phase 5).

Facts: the debug log prints "page ready" even when it's ignored, so read it with "lifting". After a navigation that never
produces a page (204), the gate stays "leaving" until the next load, so coming back from Home would hold the logo for the
full 15 s; none of our TV pages is known to do that. The emulator and the build folder have the normal builds back.

Branch `feat/tv-logo-reveal`, committed locally, not pushed. No data, env, cron or version change; Fire OS is still 1.1.1 /
vc6.

**Next:** CR1.3 (Vega, F2 and F4), steps in the plan; write its failing tests first. Model / effort: Opus 5.6 / medium. It
waits for Andrew's OK.
