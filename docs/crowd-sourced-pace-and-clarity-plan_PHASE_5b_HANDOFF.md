# Crowd Sourced pace & clarity — Phase 5b handoff (done, with the Phase 4 browser check)

**For Andrew:** your approved Steal lines are on the phone, the TV and tutorial card 5. The owed clock check is done
and found two TV faults, both fixed: the Steal banner covered the clock, and the Tip-Off panel hid it. Not live
(nothing pushed). Checked in a browser with made-up games, not on a real phone or TV.

Choices I made that the table didn't cover:
- When a team finds every answer, the phone says "Your team gets N points" / "The other team gets N points" instead of
  a team's name (D143).
- After a miss, a teammate's "Send ideas" line gives way to the Steal count-down (the idea box stays).
- The TV clock sits lower, and the three TV how-to cards are a bit taller so the new line fits.

## For the next agent
- **Next:** cherry-pick Phase 6 (457249d6, branch `feat/crowd-sourced-pace-clarity-p6`), then **Phase 7a** (team names,
  server), Opus 5.5 / high. Then 7b, 8, CR1, Ship. Out of scope for 7a: screens.
- **Branch:** `feat/crowd-sourced-pace-clarity`, committed locally, not pushed. No migration, data, env or native change.
  `data/crowd-sourced/boards.json` is untracked: leave it.
- **Built:** `lib/crowdSourced/words.ts` (`stealAhead`, `sideOf`; `turnResultSaid`, `swingResultSaid`, `revealSaid` now
  take the viewer), `lib/venueScreenCrowdSourcedRound.ts` (`swingBanner`, new `stealAheadBanner`, banners on turns,
  third miss and round reveal; `tipOffLine`), `howToPlay.ts`, `tutorial/CardArt.tsx`, `TvCsHowTo.tsx` (card 242 px),
  `TvCsRound.tsx` (`CLOCK_TOP` 810, `zIndex` 7, above the Tip-Off's 6). Pinned by
  `tests/crowd-sourced-steal-words.test.ts` (D135, D143, the table's lines).
- **For 7b:** the new phone lines name no team. TV lines use `teamName` in `venueScreenCrowdSourcedRound.ts`: switch it to
  `teamNameOf`, then check a 16-character name in the banners (they already wrap to two lines) and the Tip-Off line.
  `finishWords`, halftime and Closing Time cards still use fixed names.
- **Verified:** `npm run test` (725 files), `npx tsc --noEmit`, `npm run lint`. Browser: phone clock at 289 and 350 px,
  keyboard up (viewport shrunk to 320 px high), new lines at both widths, tutorial card 5 in its real container; TV turn,
  Steal, Steal result, round reveal, Tip-Off, Closing Time, lobby. The game is dark only (D20).
- **Not checked:** a real phone keyboard (iOS overlays the page), a real TV, the banner's motion on screen.
- **How to browser-check again:** `rsync` the repo to a scratch folder excluding `/node_modules /.next /.git .env*
  /native /native-tv` (leading slashes: a bare `native` also drops `components/native`), symlink `node_modules`, add
  temporary pages under `app/support/` (public in `proxy.ts`) rendering `CrowdSourcedGame` with `devGame`/`devMoments`
  and `VenueScreenClient` with `applyVenueScreenDebugMode(…, "crowd-sourced-<scene>")`, run
  `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=1 npx next dev --webpack -p 3317`, and block `**/api/**`.
