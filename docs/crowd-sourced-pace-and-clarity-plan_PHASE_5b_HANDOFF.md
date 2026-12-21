# Crowd Sourced pace & clarity — Phase 5b handoff (part done)

**For Andrew:** "Swing" now says "Steal" everywhere, the Tip-Off line is your new one, and the stealing team sees
"One answer steals all N points for your team!". Not live (nothing pushed). Checked in a browser with made-up data: the new phone lines fit at 289 px.
On the TV the Steal banner covers the top of the new clock ring; to fix with the TV lines. The other Steal
lines are **waiting on you**: Phase 5a had never been written, so there was no approved wording to build. It's now in
the plan under "Wording (Phase 5a)".

## For the next agent
- **Goal:** finish 5b by applying the approved table exactly (with any changes Andrew makes). Out of scope: internal ids
  (`swing`, `swing_result`, `swingResult`, TV sound id `"swing"`), new animations, clock work.
- **Branch:** `feat/crowd-sourced-pace-clarity`, committed locally, not pushed. No migration, data, env or native change.
  `data/crowd-sourced/boards.json` is untracked: leave it. Phase 6 is on `feat/crowd-sourced-pace-clarity-p6`
  (457249d6): cherry-pick before CR1.
- **Decided:** D128, D134, D135 (every Steal line says "points" and which team gets them; the stealing team's line is
  Andrew's words).
- **Built:** `lib/crowdSourced/words.ts` (`PLAYS_FIRST`, `swingSaid`: stealing team's headline; a teammate's sub is the
  ideas line, else "X is up"; "Steal" eyebrows), `howToPlay.ts` (cards 2 and 5 heading),
  `venueScreenCrowdSourcedRound.ts` (`swingBanner`), `TvCsHowTo.tsx`, `tutorial/CardArt.tsx` (`Steal`), `devGames.ts`
  names, owner plan §4/§5/§8. `tests/crowd-sourced-originality-contract.test.ts` no longer bans "steal" and fails on
  "Swing"/"swings" or the old Tip-Off line.
- **Still to write (after approval):** the table's other lines, in `words.ts` (`turnSaid`, `turnResultSaid`,
  `swingSaid`, `swingResultSaid`, `revealSaid`; most need the viewer's team, which the result functions don't take yet),
  `venueScreenCrowdSourcedRound.ts` (`bannerOf`: new banners for `turn` and the third miss; check `bannerPlay` timing
  doesn't replay on a poll), `howToPlay.ts` (card 5, hint), `CardArt.tsx` (`OUTCOMES`, "up for grabs"), `TvCsHowTo.tsx`.
  Write the D135 test first: every `turn` (with a miss), `swing` and `swing_result` line for every viewer and the TV
  banner contains "steal"/"stole"/"keep" and "points".
- **Verify:** `npm run test`, `npx tsc --noEmit`, `npm run lint`. Then a browser check at 350 px and 289 px from a
  scratchpad clone with mocked routes (CLAUDE.md "Manual Testing"), also still owed for Phase 4.
- **Model / effort:** Sonnet 5.5 / medium.
- **Browser check done for the built lines** (scratch clone, temporary preview page under `app/support/`, not committed):
  stealing team's line and Tip-Off line fit at 289 px. **Found (from Phase 4):** during `swing` the TV banner
  (`TvCsStage.tsx`, `BANNER_TOP`) overlaps the clock ring's top (`TvCsRound.tsx`, `CLOCK_TOP` 690). Fix it with the
  TV banner work, before shipping. Not checked: tutorial card 5 inside its real container, light theme, keyboard up.

## Update (2026-12-20, after Andrew's reply)
- **D143:** phone lines say "your team" / "the other team", never a team's name; the TV names the team. The Phase 5a
  table is rewritten for it (TV lines avoid a verb right after the name, since chosen names can be singular or plural).
- **D144:** teams name themselves. New Phases 7a (server, Opus 5.5 / high), 7b (screens, Sonnet 5.5 / medium), 8 (game
  nights, Opus 5.5 / high) in the plan. D145 (the naming rules) is proposed and waits on Andrew, as does the table.
- The rest of 5b needs the viewer's team in `turnResultSaid`, `swingResultSaid` and `revealSaid` (they take only the
  board today) to say "your team" / "the other team".

## Approved (2026-12-20)
Andrew approved the Phase 5a table as written and D145 as proposed. Build both unchanged. He'll continue in a new
session, starting with the owed **Phase 4 browser check** (clock on phone and TV, scratch clone, light theme, keyboard
up; fix the Steal banner / clock ring overlap with the TV lines), then the rest of 5b, cherry-pick Phase 6, then 7a.
