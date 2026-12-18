# TV app smoothness: CR1.1 handoff (venue change from the TV app's menu skips the intro)

**For Andrew:** changing venue from the TV app's own menu no longer plays the intro. Not live yet (it goes out with
Ship); no TV app update needed.

**For the next agent:** `components/venue-screen/TvConnectScreen.tsx`'s start effect now removes only `change` from the
address (`searchWithoutChange`, new in `lib/tvPerf.ts`), so `intro=skip` reaches the display opened after pairing.
Test added to `tests/tv-perf-contract.test.ts` (failed before the fix). Verified: `npm run test` (10268 passed, 13
skipped), `npm run lint`, `npx tsc --noEmit`. The optional keyboard-test-mode browser check was not run. Committed
locally on `feat/tv-smoothness`, not pushed; no shell, data or env changes. Next: CR1.2 (the CSS failsafe never cuts a
late intro), Opus 5.5 / high, steps in `docs/tv-app-smoothness-plan.md`; it waits for Andrew's OK.
