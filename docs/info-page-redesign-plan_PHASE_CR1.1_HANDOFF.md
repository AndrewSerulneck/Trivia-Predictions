# /info redesign CR1.1 handoff

**For Andrew:** old links like `hightopchallenge.com/info#sports-games` (and `#bar-games`) now open the right game list again. Not pushed; nothing live yet.

**Changed:** `components/info/GameCatalog.tsx` (`reveal()` maps a list id to its tab, then scrolls to `#games`; ids come from `groups`); `tests/info-game-catalog-contract.test.ts` (new "old group links" tests; the `#sports-games` one failed before the fix).
**Verified:** `npm run test` (all pass; one earlier run showed unrelated failures that did not repeat), `npm run lint`, `npx tsc --noEmit` clean. No browser check.
**State:** branch `feat/info-fire-tv-mention`, committed locally, unpushed.
**Next agent:** Phase 8 (ship the redesign: one push, PR, CI, merge) after Andrew's OK. Phase 5 waits for the Snatchphrase rename on `main`.
