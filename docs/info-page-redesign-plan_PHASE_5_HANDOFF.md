# /info redesign Phase 5 handoff (Snatchphrase card)

**For Andrew:** `/info` now shows a Snatchphrase card under Bar Trivia & Party Games (after Category Blitz), with your
approved description and the three approved callouts, and Snatchphrase is in the footer's Games list. The picture is
the game's own screen on a made-up puzzle ("A PURPLE TOASTER", half its letters showing), never a real puzzle. Ships in
one small PR; no new words beyond the approved copy (the picture's screen-reader text is "Snatchphrase puzzle in
progress"). This finishes the /info redesign plan.

**Changed (branch `feat/info-snatchphrase`, from `main` `7019ce5b`):**
- `components/info/infoContent.ts`: `snatchphraseShowcase()` built from `SNATCHPHRASE_COPY` (name from
  `SNATCHPHRASE_NAME`), callout spots in `SNATCHPHRASE_CALLOUT_SPOTS`; `barGames()` adds it while
  `isSnatchphraseEnabled()` (the game's one flag reader) is on, before Crowd Sourced. `footerGames()` follows.
- `public/info/snatchphrase.webp` (new file, 750×1484).
- `scripts/capture-info-shots.cjs`: `--only snatchphrase` shot from `/snatchphrase?demo=1` (the demo room exists only
  under `next dev`: run the scratchpad copy with `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true npx next dev -p 3103`; the
  script hides the Next.js dev badge).
- `tests/info-snatchphrase-contract.test.ts` (new; 2 of 3 failed before the card existed): off = no card or footer
  link; on = order, approved copy, slug `snatchphrase`, footer link, picture file and size.
- The plan's "never the old name on /info" test is the repo-wide tripwire `tests/snatchphrase-name-contract.test.ts`.
- Also carries the corrected Phase 8 handoff (commit from `docs/info-redesign-phase-8`, which can now be deleted).

**Verified:** `npm run test` (737 files pass), `npm run lint`, `npx tsc --noEmit` clean. Browser check from a
scratchpad copy (no `.env*`, own dev server on :3103, other origins blocked) at 390 and 1440 px: card in place,
detail opens with three markers beside their targets, footer lists the game, no sideways scroll, no page errors.

**Next:** none in this plan. After merge, check `hightopchallenge.com/info#snatchphrase` live.
