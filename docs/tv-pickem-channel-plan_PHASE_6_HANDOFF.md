# Pick 'Em TV channel, Phase 6 handoff (the countdown), 2026-12-26

**For Andrew:** the line under the code now counts down to when picks lock: "Picks lock Thu 8:15 PM", then "Picks lock in
5h 20m", then minutes and seconds in the last hour, red in the last ten. At zero the game says "Picks closed" at once. As in
your mockups, the game is named ("KC at SEA locks in 12:40") only in its last hour, and only when games lock at different
times. **Nothing is live yet** (Phase 9), and it hasn't been seen on a real TV (Phase 10).

**For the next agent** (small phase, so a short note):

- **Changed:** `lib/tvPickEmBoard.ts` (`pickLockOf`, `picksStillOpen`; `boardTileOf` takes an optional `nowMs`),
  `components/venue-screen/TvPickEmBoard.tsx` (the `pickem-under-qr` line; "Scan to play" once every open game has locked),
  `lib/venueScreenBrand.ts` (`rose400`), and tests in `tests/lib.tvPickEmBoard.test.ts`,
  `tests/venue-screen-board-slides.test.ts`. No new timer, request, server change, migration or env var.
- **Rules as built:** board games first, else the rest of the list. A game with no short code is not named. A lock a week or
  more away shows the date. A long line is set at 30 px so it stays in the column.
- **Verified:** `npm run test` (11,161 passed, 13 skipped, run before the last one-line font-size change; the
  Pick 'Em board tests were rerun after it), `npm run lint`, `npx tsc --noEmit`; in Chromium from a scratch copy with no `.env.local`, at 1920×1080
  and 1280×720, including the change at zero.
- **For Phase 8:** with a made-up five-letter code beside a spread ("UMASS −13.5"), the team name touches its box's edge
  (Phase 5 sizing, `teamSize`). Not checked against real team codes.
- **Branch:** `feat/tv-pickem-channel`, committed locally, not pushed. Phase 4's migration is still not applied.
- **Next:** Phase 7 (offer the app after a first pick, Sonnet 5.6 / medium) was being done in another session on
  2026-12-26; check `git log` for it. Then Phase 8, the code review (Opus 5.6 / high).
