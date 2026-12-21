# Snatchphrase — Phase 4.2 handoff (TV visuals)

Written 2026-12-07 by Claude Sonnet 5.5 (medium), the model the plan names for Phase 4.2.

## Summary for Andrew

The TV now has its real Snatchphrase look: the category, a large tile board with letters flipping in, a 10-second ring
for the next letter, "<name> got it +18" or "No one got it", the standings after 5 puzzles, and the "Get the app" QR in
the corner throughout. **Nothing is live:** it's behind the Snatchphrase switch (off), saved on this computer only, and
the database changes are still unapplied (Phase 7). It was checked in a browser at TV size with made-up data, **not on a
real TV**. Nothing needs you for this phase.

---

## For the next agent

### 1. Next phase, scope

**Phase 5: venue integration** (Sonnet 5.5 / high), `docs/snatchphrase-plan.md` §Phase 5: Venue Home tile and real theme
(Phase 3 left a placeholder), Prizes game type in the wizards, Share to social design, analytics, popup-ad pin.
**Out of scope:** edge-case test suite (6), shipping (7), `/info` copy, partner Results, career stats.

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  the original game branch (PR #82), on top of `origin/main` `cf781eea`: Phase 1 `9cee9e56`, Phase 2 `40be7007`, C1 `b05a9c92`,
  Phase 3 `7803188d`, Phase 4.1 `25f537d5`, Phase 4.2 (the commit "Snatchphrase Phase 4.2: …"). **Not pushed**, no PR.
- Database: nothing applied or written. No env var added.
- The root checkout has other people's uncommitted edits. Don't touch it.

### 3. Decisions made (don't re-ask)

- QR on every Snatchphrase screen, including the puzzle in play (the plan asks for it); D16 list updated in
  `docs/live-trivia-pregame-and-display-cleanup-plan.md`.
- The answer isn't repeated as text: the full board is the answer.
- Standings: up to 5 in one column, 6–10 in two.
- A nameless (deleted) winner reads "Someone got it".

### 4. Files

| File | What |
|---|---|
| `components/venue-screen/SnatchphraseScreen.tsx` | Category, next-letter ring (server clock), result card, standings. Bottom 320 px band keeps clear of the QR. |
| `components/venue-screen/TvSnatchphraseBoard.tsx` | Tiles, `tvTileSize`, flip on newly arrived letters only. |
| `components/venue-screen/VenueScreenClient.tsx` | `showsCornerQr` includes `snatchphrase`; `SnatchphraseScreen` no longer takes `accent`. |
| `components/venue-screen/TvAppDock.tsx` | Comment only. |
| `scripts/verify-venue-screen-overflow.mjs` | Five Snatchphrase fixtures at the content limits, plus an "under the QR" check. |
| `tests/components.venue-screen-snatchphrase.test.ts`, `…-flip.test.ts` | What each phase shows; flip once, never on load or a repeat poll. |

### 5. Facts and traps

- **Framer entrances don't run for elements added inside a `ScreenTransition` that was just mounted**
  (`AnimatePresence initial={false}`). Use CSS keyframes. By the same rule the winner card's `OneShotShine` is probably
  skipped on the first puzzle shown after entering the mode (not checked; cosmetic).
- `next dev` inside this nested worktree fails to compile the CSS (`Can't resolve './lib/textSizeFloor'`). Use
  `npm run build` + `npx next start -p <port>`.
- To see the TV page with no `.env.local`: run a tiny local server that answers `/rest/v1/venues` with one venue and
  `[]` for everything else, and build with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:<port>`, fake anon and service
  keys, and `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true`. Then `/venue/<id>/screen?mode=snatchphrase&intro=0`.
- `npm run test:venue-screen-overflow` has two failing fixtures, `idle` and `category-blitz:intermission` ("marker never
  appeared"). Neither screen changed here; the markers look out of date. Not run on the previous commit.

### 6. Verification (2026-12-07)

- `npm run test`: 678 files passed, 1 skipped. `npm run lint`, `npx tsc --noEmit`: exit 0. `npm run build`: passes.
- Production build, mocked data, 1920×1080: puzzle, solved, unsolved, standings screenshots; flip animates on a new
  letter and not under reduced motion; no console errors; all five Snatchphrase overflow fixtures pass.
- `/verify` database seeding skipped on purpose (writes to production; tables not applied).
- **Not verified:** a real TV (readability across a bar, flip smoothness on a Fire Stick), real Realtime delivery, Fire
  OS / Vega websockets. All Phase 7.

### 7. Open questions for Andrew

Unchanged: O1 (name trademark check), C1's puzzle review, and for Phase 5 whether "every game" Prizes count Snatchphrase.

### 8. Recommended first steps for Phase 5

1. `git log --oneline -7` in the worktree.
2. Read the plan's §Phase 5, the Phase 3 handoff §5 ("For 5"), and the Standing rules of the docs it names.
3. Model / effort: **Sonnet 5.5 / high**.
