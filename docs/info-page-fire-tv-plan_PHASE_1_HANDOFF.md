# /info Fire TV plan — Phase 1 handoff (assets and Amazon link)

**For Andrew:** Phase 1 is done and committed locally; nothing is pushed or live, and the website looks the same as
before. I prepared four TV pictures, the official Amazon Appstore badge, and reused the app's existing Amazon link.
Nothing needs you except the OK on the draft copy in the plan before Phase 2.

## For the next agent (Phase 2 — Sonnet 5.5 / high)

- **Goal/scope:** new hero + "On your TVs" section + `tests/info-fire-tv-contract.test.ts` (plan §Phase 2). Out of
  scope: Phase 3 consistency copy, Phase 4 metadata.
- **State:** worktree `.claude/worktrees/info-fire-tv`, branch `feat/info-fire-tv` cut from `origin/main` 789fbe07.
  Phase 1 is one local commit, unpushed. Work only in this worktree; the main checkout is on `feat/fire-tv-vega`
  with unrelated uncommitted edits. `node_modules` here is a symlink to the main checkout's (not committed). No
  database, env or deploy changes.
- **Decisions:** the plan's D1–D6. New in Phase 1: the Appstore URL stays in the existing `lib/tvApp.ts`
  (`FIRE_TV_APPSTORE_URL`, `https://www.amazon.com/dp/B0HSPFY1VD`, returned HTTP 200 on 2026-12-06; already used by
  `app/owner/display/page.tsx`). I added `FIRE_TV_APP_NAME = "Hightop Challenge TV"` beside it. Do not create
  `lib/fireTvApp.ts` (a second copy); the plan now says `lib/tvApp.ts`.
- **Files:**
  - `public/info/tv/tv-question.webp`, `tv-leaderboard.webp`, `tv-pregame.webp`, `tv-venue-home.webp` (1280×720,
    23–36 KB) and `*-960.webp` (960×540, 16–27 KB). Built by `node scripts/build-info-tv-images.cjs` from
    `docs/fire-tv-store/screenshots/` (01, 03, 05, 06). All show demo data only ("Demo Bar", Maya R., Dre T.…), plus
    a "DEMO" pill bottom-left — fine, but it is in the pictures.
  - `public/brand/stores/amazon-appstore.png` (572×168, 8 KB): official US badge, **black** version (for the dark hero).
    Sources (black/white, PNG/EPS) in `assets/partner-src/amazon-appstore-badge-english-*`.
  - `public/brand/stores/README.md`: Amazon's rules written down (from developer.amazon.com/support/legal/tuabg).
  - `lib/tvApp.ts`: `FIRE_TV_APP_NAME`.
- **Traps:**
  - Amazon's rules: link the badge only to the app's detail page; show it alone with reasonable space; never alter it;
    don't imply Amazon sponsors/endorses us ("Works with Amazon Fire TV" is fine; "official partner" is not); own
    website only. There is no published minimum size, so the README sets 40 px high / 12 px clear (my choice).
  - The README hints at an Amazon trademark credit in the footer; the guidelines text I read does not require one for
    the badge. Check the page footer and add a short credit only if you judge it needed.
  - Use `next/image` with `width={572} height={168}` for the badge; the badge PNG is not in `lib/themeTokens`.
  - `/info` already uses `public/info/live-trivia-question.png` for the phone picture.
- **Verified:** images viewed and measured; badge viewed; `npm run test`, `npm run lint`, `npx tsc --noEmit` run
  (see next line). Not yet verified: the images in a browser (Phase 2/5).
- **Test results:** lint clean. `npm run test`: 9324 passed; `tests/lib.sportsBingo.win-rate-calibration.test.ts` timed out
  once under full-suite load and passes alone (unrelated). `npx tsc --noEmit` shows only 2 `botid` "module not found"
  errors because this worktree's symlinked `node_modules` (main checkout's) lacks `botid`; run `npm ci` in the
  worktree (replace the symlink) before Phase 5's build.
- **Open questions:** Andrew's OK/edits of the draft copy; plan open questions 1–3 (defaults stand; Q3 is answered —
  the URL exists).
- **First steps:** read plan §Phase 2; write the contract test first and watch it fail; build `TvShowcase.tsx`.
