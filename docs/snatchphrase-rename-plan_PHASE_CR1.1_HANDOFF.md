# Snatchphrase rename — CR1.1 handoff

**For Andrew:** A TV that had the game's screen picked before the rename keeps showing it after Ship, instead of dropping to Auto. Not live until Ship. Nothing needs you.

**Changed:** `lib/tvView.ts` (`LEGACY_TV_VIEWS` maps `catchphrase` → `snatchphrase` inside `parseTvView`); `tests/lib.venueScreen-view.test.ts` (two cases); `tests/snatchphrase-name-contract.test.ts` (two `LINE_ALLOWED` entries, until Phase R). Phase R's list already removes all three.
**Verified:** `npm run test`, `npm run lint`, `npx tsc --noEmit` (see commit). Branch `feat/snatchphrase-rename`, local, not pushed.
**Next:** CR1.2 (docs), then Ship.
