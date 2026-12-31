# Live Trivia on the phone: CR1.11 handoff

## For Andrew

**The second, site-wide pop-up no longer shows on Live Trivia.** A sponsor pop-up there now only appears after Join or in a break, never over the Join button or a question. No Live Trivia pop-up is running now, so players won't notice a change. **Not live yet:** it ships in Phase 9. CR1.10 is dropped, as you said. Nothing needs you before shipping.

## For the next agent

**Next: Phase 9, Ship** (Sonnet 5.6 / medium), steps in the plan. Don't build CR1.10 (H35).

- **State:** branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. CR1.11 is one local commit on top of `c6ee0aaf`. Nothing pushed or deployed. No migration, data change or environment variable.
- **Changed:** `components/ui/PopupAds.tsx` (`resolvePageKey` is null on `/trivia/live`; three checks for `live-trivia` that could no longer match are gone). New: `tests/components.popupAds.liveTrivia.test.ts`. `MobileAdhesionAd` and `AdBanner` have their own `resolvePageKey`, unchanged: the sponsor banner still shows.
- **Ads table:** read once on 2026-12-31, nothing written. 14 ads, one pop-up: Venue Home, on entry.
- **Trap:** the made-up games in `scripts/lib/liveTriviaStates.cjs` have `lobbyAdEnabled: false`. Set it to true to see the page's own pop-up after Join.
- **Tested:** two of the three new tests failed before the fix; the third pins Speed Trivia. `npx vitest run --maxWorkers=3`: 12,535 passed, 13 skipped. Lint and `npx tsc --noEmit` clean. `npm run live-trivia:screens`: 546 of 546. In a browser with a made-up server: with the old code the site-wide ad covered Join; now only the page's own ad is asked for, after Join, none over a question, and Speed Trivia and Venue Home still show theirs.
- **Not checked:** a real phone, the native app.
- **First step:** merge `main`, then Phase 9 step 1.
