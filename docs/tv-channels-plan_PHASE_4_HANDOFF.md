# TV channels, Phase 4 handoff (no more warnings), 2026-12-25

## For Andrew

- **The TV no longer warns about other games.** The Live Trivia pop-ups, the corner countdown, the title card and the
  Category Blitz / Snatchphrase pop-ups are removed. Auto still shows Live Trivia's countdown and game.
- A held slide's bottom ticker can still say when the next Live Trivia is. It is part of that screen; say if you want it gone.
- **Nothing is live.** It ships with the rest of the plan in Phase 9.
- **Your Phase 2 answers** came in this session and are recorded in the plan as C16–C19: two rows, keep the list, shrink the
  game for the bar. The ticker staying is C20.

## For the next agent (Phase 5, Opus 5.6 / high)

- **Goal / scope:** "Phase 5" in `docs/tv-channels-plan.md` (migration, state API, `lib/tvGroupGames.ts`). Out of scope:
  menu, list, arrows (6, 7). Does not need Phase 2's answers.
- **State:** branch `feat/tv-channels`, worktree `.claude/worktrees/tv-channels`; Phases 1, 3, 4 committed, nothing pushed
  or deployed. No migration, data change or env var so far. `node_modules` is a symlink to the main folder's.
- **Changed:** deleted `lib/tvReminders.ts`, `components/venue-screen/{useTvReminders.ts,TvReminders.tsx}` and their two
  tests; `useTvMenu.ts` (no `popupRef`), `VenueScreenClient.tsx` (asks for `tvMenu.view`), `lib/venueScreen.ts`
  (`upcoming`, `VenueScreenUpcoming` and `VenueScreenStateCore` gone), `lib/venueScreenDebug.ts`. New
  `tests/tv-no-channel-warnings-contract.test.ts`. Docs: D5, D16, D19, D21 and the standing rule in
  `docs/tv-remote-control-plan.md`.
- **Traps:** `auto-golden.json` must stay unedited. Don't name the old Snatchphrase index in docs
  (`tests/snatchphrase-name-contract.test.ts` fails on the old name). `docs/tv-display-physical-device-checklist.md`
  §H3/§H4 still describe the pop-ups: Phase 9 rewrites them.
- **Verified:** `npm run test`, `npm run lint`, `npx tsc --noEmit`. Not checked in a browser or on a TV.
- **First steps:** `cd` to the worktree, `git log --oneline -4`, check `git status` is clean, read Phase 5.
