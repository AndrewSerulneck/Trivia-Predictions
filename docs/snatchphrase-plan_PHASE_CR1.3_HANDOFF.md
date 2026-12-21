# Snatchphrase — CR1.3 handoff (reply order)

Written 2026-12-07 by Claude Sonnet 5.5 (medium), as the plan names.

**Summary for Andrew:** A phone no longer ignores the answer to your guess when another reply gets there first. Not live
and not pushed. CR1.4 (small tidy-ups) still needs your OK.

**For the next agent**
- **Changed:** `types/index.ts` (`SnatchphrasePublicState.snapshotAtMs`, the database's `now()` for that read);
  `lib/snatchphrasePublic.ts` (set by `toPublicState`, and sent in the `puzzle_started` broadcast);
  `lib/snatchphraseLive.ts` (`mergeSnatchphraseState` orders by `snapshotAtMs`, missing = 0, and ignores a reply for an
  earlier puzzle than the one shown). The TV uses the same function through `lib/venueScreenSnatchphrase.ts`.
  `serverNowMs` is now only the clock sample. Fixtures: `lib/venueScreenDebug.ts`,
  `components/snatchphrase/devTransport.ts`, `scripts/test-snatchphrase-keyboard.mjs`, `tests/helpers/snatchphrasePhone.ts`.
- **Why the earlier-puzzle check:** `now()` is when the database call began. A read that overlaps a drive saving the
  next puzzle can be stamped later yet still show the old one. For guesses the stamp is exact enough: the guess reply is
  read after the guess is saved, so any read that missed it is stamped earlier.
- **Verified:** new cases in `tests/lib.snatchphrase-live.test.ts` seen failing first. `npm run test` 682 files / 9,612
  tests passed (13 skipped); lint; `tsc`; `npm run build` (switch on); the 17 Snatchphrase files six runs in a row, 213
  passed each (the old Phase 3 flake did not appear). `npm run snatchphrase:simulate`: 8-phone requests unchanged (2,820
  per venue-hour). `npm run test:snatchphrase-keyboard` passed. In a browser with mocked replies, a late-leaving read
  arriving before the guess reply: "Out this round." shows with the fix, not without it.
- **Not verified:** a real database or Realtime (migrations still unapplied; Phase 7). No cost change.
- **State:** worktree `.claude/worktrees/snatchphrase`, branch the original game branch (PR #82), committed locally, not pushed (one PR
  in Phase 7). The main checkout's untracked `docs/snatchphrase-plan.md` is an old copy; use the worktree's.
- **Next:** Phase 7 (Sonnet 5.5 / medium), `docs/snatchphrase-plan.md` §"Phase 7". First step: `supabase migration list`
  and `supabase db push --dry-run`. CR1.4 (Haiku 5.5 / low) awaits Andrew's OK.
