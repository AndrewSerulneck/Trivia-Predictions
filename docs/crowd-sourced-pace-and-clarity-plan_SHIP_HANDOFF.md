# Crowd Sourced pace & clarity — Ship handoff

**For Andrew:** the whole pace plan (60 s clocks, the big clock, "Steal", names before picking a side, teams naming
themselves, switched-off questions kept out, game nights playing to the end) is merged with what was already live and
sent as one pull request. Where the two overlapped, the live version won, as you chose: your five tutorial cards (word for
word) and no "Scan QR code" row on the start screen. "How to play" now shows those same five cards. What's left needs you:
a rehearsal game on a phone (plus a second phone) and a TV; checklist below.

## For the next agent

**Done 2026-12-21 (Opus 5.5; the plan names Sonnet 5.5 / medium, but the merge needed product calls).**

1. **Scope of Ship:** push once, one PR, CI, merge; then the rehearsal game. Out of scope: any new copy or feature.
   No native release: nothing under `native/` or `native-tv/` changed.
2. **State:** branch `feat/crowd-sourced-pace-clarity`. `origin/main` (PRs #101–#105) was merged into it in one merge
   commit; PR #106, CI green, merged to `main` 2026-12-21 (production deploy follows the merge). Migrations `20261220223430`,
   `20261220224803`, `20261221031020` were already applied to production in Phases 1, 2b and 7a; no new migration.
   `data/crowd-sourced/boards.json` stays untracked (generated).
3. **Decisions at the merge (Andrew, 2026-12-21, by question):**
   - Tutorial: **main's five cards** in Andrew's words (owner plan D126), not the branch's six cards with the Phase 5a
     tutorial wording (those plan rows are marked superseded). The branch's "How to play = the cards" (rules sheet built
     from `CROWD_SOURCED_CARDS`) is kept, so How to play shows the five cards.
   - App scanner: **no "Scan QR code" row** (main's D127). `components/crowd-sourced/ScanLobbyRow.tsx` and
     `tests/components.crowd-sourced-scan-row.test.ts` deleted; `scanLobbyQr` stays gone from `lib/nativeQrScan.ts`.
   - Decision numbers: both lines had used D126, D127 and D136. The owner plan (`docs/crowd-sourced-plan.md`) keeps
     main's D126 (tutorial) and D127 (no typed codes, scanner gone), the branch's D128–D145, and main's QR-tap decision
     (was D136 on main, D126 on the branch) is now **D146**. Code comment `LobbyQr.tsx` and the lobby test say D146.
4. **Files changed by the merge resolution:** `lib/crowdSourced/howToPlay.ts` (main's cards + branch's rules sheet),
   `components/crowd-sourced/tutorial/CardArt.tsx` (main's; card component `Swing`/`SWING_TIMES` renamed
   `Steal`/`STEAL_TIMES` for the D128 contract), `StartScreen.tsx`, `LobbyQr.tsx` (main's), `CrowdSourcedScreens.tsx`,
   `GameRoom.tsx`, `TeamColumn.tsx` (both sides: `NameTeam`/`Pencil` from the branch, `Person` from main),
   `TvCsLobby.tsx`; tests `components.crowd-sourced-tutorial`, `components.crowd-sourced-lobby` (main's QR tests plus
   the branch's D133 test), `crowd-sourced-join-return`, `venue-screen-crowd-sourced-round`.
5. **Trap:** the original six-card tutorial wording in the Phase 5a table no longer exists in code; don't "restore" it.
   The Tip-Off rule is explained only on the game's own Tip-Off screen (D134 line) now.
6. **Verified locally:** `npm run test` (730 files passed, 1 skipped), `npm run lint`, `npx tsc --noEmit`. Not checked
   in a browser after the merge: main's tutorial was checked at 289/390 px on main; the merged lobby (naming box above
   "QR for friends") was not re-checked; the rehearsal covers it.
7. **Rehearsal checklist (Andrew; `CROWD_SOURCED_REHEARSAL_ENABLED` is on in production):** two phones and a TV.
   Clock big and readable at a glance (phone and TV); round reveal readable for its 20 s; Steal words clear before,
   during and after the Steal; the Tip-Off line "The player who gives the more popular answer plays first"; the second
   phone sees names on each side before picking; the first player on a team is asked to name it and the TV shows the
   name; "QR for friends" opens and hides the QR; none of the 8 switched-off questions appears.
8. **Next:** none in this plan after the rehearsal. If the rehearsal finds a problem, add it as a remedial phase.
