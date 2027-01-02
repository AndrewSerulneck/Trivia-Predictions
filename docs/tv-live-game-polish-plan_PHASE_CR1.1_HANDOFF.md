# TV games: Phase CR1.1 handoff, the first screen animates (2027-01-02)

**For Andrew:** the first Category Blitz letter and the first trivia question after "We're live" now move in like the later ones, the
last 5 seconds of that first question beat, and the gold glow on a Pick 'Em score always shows. A TV reloaded in the middle of a game
still shows its screen at once. Not live yet: it ships with the rest in Phase 9. Needs you: your OK for CR1.2 and CR1.3, and the highest
number of connections in Supabase (Reports → Realtime) before Phase 9. One more question: a TV that loses its connection shows a small notice that
covers part of the sixth Category Blitz category and the edge of the QR card. Move it?

**For the next agent** (small phase, short note):

- **Changed:** `components/venue-screen/ScreenTransition.tsx` has a new prop `enterFirst` (default off, read on the first render only);
  `VenueScreenClient.tsx` turns it on through `ScreenBody`'s `afterTakeover` while there is a go-live takeover; the glow in
  `TvPickEmBoard.tsx` and the seconds in `TvQuestionReveal.tsx` sit in `<PresenceContext.Provider value={null}>`. Tests: new
  `tests/tv-first-screen-entrances.test.ts`, and pins in `tests/tv-light-effects-contract.test.ts` and `tests/tv-screen-switching.test.ts`.
  No data, migration, env var or deploy.
- **Verified:** `npm run build && node --import tsx scripts/verify-tv-first-screen-entrances.mjs` failed on its four cases before the fix
  and passes all six after. The new tests fail when `enterFirst` is forced off, and when it is forced on. Typecheck and lint pass. Full suite in two
  shards side by side: 12,694 passed and two failed, `tests/lib.sportsBingo.win-rate-calibration.test.ts` (30 s setup limit) and
  `tests/api.crowd-sourced-nights.test.ts` (a 1 s margin on the real clock). Both are timing on a busy computer and pass alone.
  Chromium with the server rendering the page mid-game (`?mode=live-trivia`, `category-blitz`, `snatchphrase`; `intro=skip`), opened and
  reloaded: the panel is at full opacity and in place from its first frame.
- **Seen, not fixed (outside this phase):** when a TV loses its connection, the notices at the bottom (`VenueScreenStatus.tsx`, and the
  message in `VenueScreenClient.tsx`) cover the bottom white edge of the "Scan to play" card, not the code itself, and the left one covers
  part of Category Blitz's sixth category. That touches the rule "every QR is never covered". Ask Andrew whether to move them.
- **Not verified:** a real TV (Phase 10).
- **State:** branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, committed on top of `0e0ff52a`, not pushed.
  Starting state, decisions and traps for the remaining phases: `docs/tv-live-game-polish-plan_PHASE_CR1_HANDOFF.md`, sections 2, 3 and 6.
- **Next:** CR1.2 (Opus 5.6 / high), only after Andrew's OK. First step: read "Phase CR1.2" in the plan and write its failing test.
