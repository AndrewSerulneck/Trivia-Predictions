# Snatchphrase — Phase 3 handoff (phone game and keyboard)

Written 2026-12-07 by Claude Sonnet 5.5 (high), the model the plan names for Phase 3.

## Summary for Andrew

The phone game is built: tutorial cards, the tile board you type into with the phone's keyboard, the countdown to the
next letter, "Out this round.", who got it, and the standings after 5 puzzles. **Nothing is live:** it's behind the
Snatchphrase switch (off), saved on this computer only, and the database changes are still unapplied (Phase 7). There's
no Snatchphrase button on Venue Home yet (Phase 5). No app store release is needed.

It was tested in iPhone and Android-style browsers on this computer, **not on a real phone**. The real keyboard check is
part of Phase 7.

**Waiting on you (from C1, not this phase):** review the 400 puzzles in
`~/Documents/hightop-question-writer/snatchphrase/REVIEW.md`.

---

## For the next agent

### 1. Next phase, scope

**Phase 4.1: TV mode, precedence, Realtime on the TV** (Opus 5.5 / medium). Plan: `docs/snatchphrase-plan.md`
§Phase 4.1. **Out of scope:** TV visuals (4.2), venue tile and ads (5), tests-only edge cases (6).

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  the original game branch (PR #82). Commits on top of `origin/main` `cf781eea`: Phase 1 `9cee9e56`, Phase 2 `40be7007`, C1
  `b05a9c92` (committed by a parallel session during Phase 3), Phase 3 (this one). **Not pushed**, no PR (push once, in
  Phase 7).
- Database: **nothing applied or written** (see the Phase 1 handoff §2 for the `20261205130000` remote-only trap).
- The root checkout has other people's uncommitted edits. Don't touch it.

### 3. Decisions made in Phase 3 (don't re-ask)

- **Typing:** one invisible `<input>` holding a zero-width space, so Backspace always sends an event. Changes are read
  by comparing the value before and after (`diffInput`), **also while a keyboard is composing**; only the reset to the
  zero-width space waits for the composition to end. The plan said to ignore mid-composition values; that would show
  nothing on Android until a word was committed.
- **Backspace** clears the tile under the cursor if it holds a letter, else the previous editable tile.
- The field stays focused between puzzles (keyboard stays up), and is disabled for a player who is out (during that
  puzzle) and on the standings.
- A player who is out sees only revealed letters (their wrong letters are hidden).
- Submit's label is "Submit" ("Solve" is a Wheel of Fortune phrasing, D11). Enter / Go submits.
- Kicks: at `phaseEndsAtMs` plus 0–1.5 s, only if nothing changed the room first; two retries (1 s, 3 s), then the
  safety poll. A hidden page neither polls nor kicks.
- Dark only. Colours are `GAME_THEME.snatchphrase` in `lib/themeTokens.ts`.
- Tile theme in `gameTileThemes.tsx` is a **placeholder** for Phase 5.

### 4. Files

| File | What |
|---|---|
| `app/snatchphrase/page.tsx` | 404 when the switch is off. `?demo=1` (only under `npm run dev`) runs a made-up room. |
| `components/snatchphrase/Snatchphrase.tsx` | Page wrapper: player from storage, `GameLandingExperience`, tutorial art. |
| `components/snatchphrase/SnatchphraseGame.tsx` | The playing screen; takes a `SnatchphraseTransport`. |
| `components/snatchphrase/{SnatchphraseBoard,TileKeyboardInput,NextLetterRing,EliminatedBanner,SolvedCard,MatchStandings,TutorialArt}.tsx`, `useSecondsUntil.ts` | The parts. `tileSizeFor` picks one tile size from the longest word. |
| `components/snatchphrase/{DevSnatchphrase.tsx,devTransport.ts}` | Development-only fake room (4 s reveals). |
| `lib/snatchphraseBoard.ts` | Pure typing rules: `applyReveal`, `typeText`, `eraseOne`, `setCursor`, `isComplete`, `toGuess`, `applyInput`, `diffInput`, `INPUT_SENTINEL`. |
| `lib/snatchphraseLive.ts` | Pure: `mergeSnatchphraseState` (replies), `applySnatchphraseEvent` (broadcasts), `SNATCHPHRASE_EVENTS`, timing constants. |
| `lib/snatchphraseRealtime.ts` | `useSnatchphraseGame(transport)`: load, subscribe, clock offset, kicks, polls, submit. |
| `lib/snatchphraseTransport.ts` | The three requests and the channel subscription. Never throws. |
| `lib/snatchphraseHowToPlay.ts` | Tutorial cards, rules list, tagline. |
| Shared registries | `lib/venueGameCards.ts` (key `snatchphrase`, **not** in `VENUE_HOME_GAME_KEYS`), `GameIdentityPanel.tsx`, `venueHubShared.tsx`, `gameTileThemes.tsx`, `venueGameTransition.ts`, `lib/analytics.ts`, `GameLandingExperience.tsx`, `AppShell.tsx`, `AuthNavigationGuard.tsx`, `MobileAdhesionAd.tsx`, `tailwind.config.ts` (`snatchphrase-flip`). |
| Tests | `tests/lib.snatchphrase-board.test.ts`, `tests/lib.snatchphrase-live.test.ts`, `tests/components.snatchphrase-game.test.ts`, `tests/snatchphrase-phone-contract.test.ts`, `tests/snatchphrase-phone-server.test.ts`, `tests/helpers/snatchphrasePhone.ts`. |

### 5. Facts and traps

- **For 4.1:** reuse `applySnatchphraseEvent` / `mergeSnatchphraseState` on the TV (`viewer` is null there). Do **not**
  use `createSnatchphraseTransport().load` or `.kick` on the TV: both drive the room, and the TV only peeks. A reply is
  dropped if its `serverNowMs` is older than what is shown, so the TV's payload must carry a real one.
- **For 5:** popup ads already can't open on `/snatchphrase` (`resolvePageKey` in `PopupAds.tsx` returns null for it);
  pin that rather than adding a rule. The bottom banner is excluded already. `lib/pageNames.ts` has no entry yet.
- **For 6:** several edge cases in the plan's table are already covered (missed / out-of-order broadcast, background and
  reconnect, typing over revealed tiles, incomplete board). `tests/snatchphrase-phone-server.test.ts` runs the phone's
  code against the real routes and SQL, and is a base for more.
- **Cost (estimate, unmeasured):** with 8 phones and a 0–1.5 s jitter, a step probably draws 2–3 kicks before the
  broadcast lands, not the plan's 1.3: about +500 requests per venue-hour on the plan's 1,900 (a few dollars a month at
  50 venues). `snatchphrase:simulate` (Phase 6) should measure it; widen `KICK_JITTER_MS` if it matters.
- Global CSS restyles bare `<button>`s (padding and height with `!important` on small phones), so tiles are `<span>`s.

### 6. Verification (2026-12-07, in the worktree)

- `npm run test`: 675 files passed, 1 skipped; 9,530 tests passed, 13 skipped. `npm run lint` and `npx tsc --noEmit`:
  exit 0. `npm run build` with the switch on: passes, and the fake room's strings are in no production bundle.
- Production build served on :3217 (worktree has no `.env.local`), all `/api/**` mocked, Playwright WebKit (iPhone 13)
  and Chromium (Pixel 7): typing, Backspace, a reveal landing on the cursor, Backspace across revealed tiles, a block
  insert, paste, Enter, solved, out, standings; 390 px and 289 px; visible height shrunk to 460 and 330 px with Submit
  and the board still on screen; no jump on a reveal; no word split; no text under 12 px; no page errors. Tutorial cards
  checked at 350 and 289 px.
- Mutation-checked: sending an incomplete board, showing a struck player's letters, kicking while hidden, not reloading
  after a drop, and accepting a lower step each fail a test.
- `/verify`: its database seeding was **skipped** on purpose (it writes to production, and Snatchphrase's tables aren't
  there). The in-memory phone-and-server test stands in.
- **Not verified:** a real iPhone or Android keyboard (shrinking the browser window doesn't reproduce iOS drawing the
  keyboard over the page, or Gboard composition), both native apps, real Realtime delivery, and the `?demo=1` page in a
  dev server (its transport is unit-tested). All belong to Phase 7's device check.

### 7. Open questions for Andrew

- O1 (name trademark check), from the plan.
- C1's puzzle review.
- For Phase 5: should "every game" Prizes count Snatchphrase points? Default now: no.

### 8. Recommended first steps for Phase 4.1

1. `git log --oneline -4` in the worktree.
2. Read the plan's §Phase 4.1, the two display plans' §Standing rules it names, and §5 above.
3. Model / effort: **Opus 5.5 / medium**.
