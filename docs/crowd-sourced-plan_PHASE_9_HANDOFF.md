# Crowd Sourced: Phase 9 handoff (tutorial cards, rules sheet, first-time hints; done 2026-11-30)

## For Andrew

The game now teaches itself. A first-time player sees six cards, each showing one rule on a practice question (the first
one is tappable), then picks a team. "How to play" opens the rules from any screen, and one-line hints appear the first
time a player meets the Tip-Off, the Swing and Closing Time. Phase 10 (points) is merged in too.

- **Your choices, built:** cards come before picking a team; once seen or skipped they never come back on that phone.
- **Live?** No. Nothing pushed, the game is still off. No database change, no new running cost.
- **Checked:** in Chrome's and Safari's engines at 289, 350 and 390 px wide. Fixed before finishing: card 1 was cut off
  on small phones, and moving into the shared game page had inset the screens by 7 px.
- **Changed from the mockup:** the practice question is new ("Your karaoke was awful. What do you blame?"), because the
  mockup's is one of your real survey questions. Card 3 says "Teammates send ideas", not "Everyone else".
- **Needs you:** ask one person who has never seen this kind of game to play from the cards alone, and say what confused
  them. It can't be done until the game can be opened on a phone (rehearsal or Phase 12).
- **Seen, not changed:** on touch phones every game's tutorial shows tall page dots and scrolls a little below the
  buttons (Prop Bingo does the same).

## For the next agent

### 1. Next: Phase 11, wiring (Opus 5.5 / high). Needs nothing
Goal and scope: plan §11 Phase 11, including the note Phase 9 added there. The model went up from Sonnet 5.5 / medium
because it now has a production migration (play analytics). Out of scope: prizes and game nights (13, 14), questions and
scoring (D26, D27), the TV board (15).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. On top of `e52e68be`: `9a6b2907` (Phase 9),
  then the merge of `feat/crowd-sourced-points` (`0971693c`, Phase 10), which also carries this note and the plan update.
  Not pushed; no PR (Batch A pushes once, after CR1). The `-points`, `-screens` and `-judge` worktrees are spare.
- `origin/main` has PR #72 (basketball labels), which this branch lacks.
- Phase 9 itself: no migration, data, env var, flag, deploy or paid call. Phase 10's two migrations are already on
  production (its handoff §2).

### 3. Decisions
Plan §2, D50–D54. D50 and D51 are Andrew's answers on 2026-11-30: don't re-ask. D50 drops the old plan line "the lobby
shows who is still in it"; no "reading" state exists anywhere in the engine or the lobby.

### 4. Files
New:
- `lib/crowdSourced/howToPlay.ts`: the six cards, `PRACTICE`, the rules sheet, the three hints, all numbers from
  `rules.ts`. `lib/venueGameCards.ts` imports it, so it is in the shared bundle: keep it small.
- `lib/crowdSourced/learned.ts`: `hasLearned` / `markLearned`, key `tp_crowd_sourced_seen:<cards|hint:…>:<account or user>`.
- `components/crowd-sourced/tutorial/`: `CardArt.tsx` (the six pictures), `HowToPlay.tsx` (`useHowToPlay(asked)` gives
  `show` and `sheet`; `HowToPlayButton`), `Hint.tsx`.
- `components/crowd-sourced/BottomSheet.tsx`: the sheet shell, now shared with `LeaveSheet.tsx`.
- `tests/components.crowd-sourced-tutorial.test.ts`.

Changed:
- `CrowdSourced.tsx`: renders `GameLandingExperience` (D31 closed). Not signed in: "Open this from your venue", no cards.
- `GameLandingExperience.tsx`: optional `skipLabel` and `renderCardArt`; `analyticsGameType` returns null for this game.
- `GameIdentityPanel.tsx`: the key's records, `STATEMENT_LAYOUT_GAMES`, optional `art` on `GameOnboardingCard`.
- `lib/gameOnboarding.ts`: for `crowd-sourced`, "seen" means ever, per player.
- `venueGameCards.ts`, `venueHubShared.tsx`, `gameTileThemes.tsx` (from the `Tile` mockup), `venueGameTransition.ts`: the
  new key. It is **not** in `VENUE_HOME_GAME_KEYS`, so nothing shows on Venue Home.
- `CrowdStage.tsx`: `fit="card"` sizes the answers by the stage's box. `Screen.tsx` and `GameFrame.tsx`: How to play.
  `CrowdSourcedGame.tsx`: the hint.

### 5. Facts and traps
- **Play analytics:** `game_sessions.game_type` has a check constraint (latest in `20261019045030`). A name it doesn't
  list fails the whole analytics batch. Category Blitz was silently rejected for months this way.
- **Inside the game wrapper:** global CSS pads `.tp-page-main` by 0.5rem on small screens (`!important`) and gives
  `.tp-game-page` 160% text. `CrowdSourced.tsx` puts the screens in a `fixed inset-0 … text-[1rem]` box for both.
- Pictures are passed in with `renderCardArt` on purpose: a dynamic import would make card 1 wait for the network, and an
  import in `GameIdentityPanel` would ship the crowd engine to Venue Home. `GameStepIllustration` returns null for this key.
- Cards show before the venue presence check (it wraps only the game).
- On a card the groups stand above their answers only on a stage 120 px or taller; shorter, those people light up where
  they are. Short cards drop the stage (cards 3 and 6) and card 6's question. Card 6 shows no stage at 390 px or below.
- Phones up to 380 px: global CSS forces button side padding, so card 1's three buttons have only a few pixels spare.
  Longer practice answers will wrap and cut the card.
- The "?" beside the sound button narrows the round line: at 289 px "… · Double points" now wraps to two lines.
  Nothing scrolls or is cut.
- A test that reads a file under `docs/` must be re-included in `ci.yml` (`tests/build-skip-contract.test.ts`).
- Browser check: copy the tracked files without env files to a scratch folder, link `node_modules`, run
  `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=1 next dev --webpack -p 3421`, set the `tp_user_id` / `tp_venue_id` cookies and
  `tp:user-id` / `tp:venue-id` in storage, and mock `**/api/**`. Real game states can be built by running the engine
  under `tsx` (boards need `people` at least the sum of their answers). No Supabase stand-in is needed for this.
- The shell jumps back to the main checkout. Start commands with `cd <worktree> &&`.

### 6. Verified / not verified
- 2026-11-30, merged tree: `npm run test` 638 files, 8,653 passed, 13 skipped; `npm run lint`, `npx tsc --noEmit`,
  `npm run test:crowd-sourced-sql` and `npm run test:account-deletion-sql` pass. Run:
  `npm run test && npm run lint && npx tsc --noEmit`.
- Production build (`next build --webpack`, scratch copy, no env file) passed on Phase 9 before the merge.
- `/verify` with mocked routes, Chromium and WebKit, 289×568, 350×667, 390×844: all six cards, taps on cards 1 and 3,
  cards not returning after a reload, start, pick and rules sheet. Lobby, Tip-Off, turn, Swing and Closing Time inside
  the wrapper, with a 340 px tall "keyboard" screen: nothing off screen, scrolling, cut or under 12 px (14 px in card
  pictures). Reduce Motion in Chromium. After the merge, Chromium at 289 and 390: Skip to a finish screen with points.
- Measured below 44 px: Back, Skip and Next on the cards (40–43 px), as in the other games' shared tutorial.
- Not done: mutation testing (earlier phases broke their code on purpose; this one didn't), real phones, the native app,
  a screen reader, the new-player test (plan §10).
- **Cost:** nothing recurring (plan §8).

### 7. Open questions
Only plan §10.

### 8. First steps
Run the three commands, read plan §11 Phase 11 and D54, this §5, the Phase 10 handoff §5 ("For Phase 11"), and
`docs/game-themes-plan.md` "Standing rules".
