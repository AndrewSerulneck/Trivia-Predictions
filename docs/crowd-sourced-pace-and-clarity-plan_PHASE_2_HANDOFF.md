# Crowd Sourced pace & clarity — Phase 2 handoff

## For Andrew
Every answer clock is now 60 s; the round reveal stays up 20 s and the Closing Time reveal 15 s. Not live (nothing pushed;
the game's switch is off in production). **One thing needs you:** a 3-team game night may no longer fit its 90-minute
window if players are slow (see "Night window"). I did not change the window.

## For the next agent
1. **Next:** Phase 3 (big-clock mockups, wait for Andrew's pick), then 4. 5a and 6 can run any time.
2. **State:** branch `feat/crowd-sourced-pace-clarity`, Phase 2 committed locally, not pushed. No migration, no data change.
3. **Decisions:** D129/D130 as in the plan. **New (mine, needs Andrew's nod at review):** `forfeitAfterMs` 45 s → 75 s. With
   60 s clocks a whole-bar cut-off of 33–66 s began and ended inside one question, so the first phone back found the
   others "gone" and won (simulation: 9 failures). A first fix in `engine.ts` (`welcomeBack` for a quiet bar) broke 14
   engine tests and was reverted. `awayAfterMs` stays 45 s (typing phones heartbeat every 20 s). A team that walks away
   now forfeits about 75–66 s later than before at worst one phase; the engine test bound is `turn + 10 s`.
4. **Files:** `lib/crowdSourced/rules.ts` (the numbers); tests: `crowd-sourced-originality-contract`,
   `lib.crowdSourced.engine`, `api.crowd-sourced`, `crowd-sourced-game-flow`, `components.crowd-sourced-game`;
   `tests/helpers/crowdSourcedSim.ts` gained optional `thinkMs`; owner plan §5 text updated.
5. **Traps:** another session edited the engine/originality tests in the same tree at the same time (it has stopped).
   TV plays and the phone `plays.ts` needed no change (nothing failed). Reveal-shows-unfound-answers check (plan step 3)
   was not separately verified in a browser: the reveal logic is unchanged, only its length.
6. **Verify:** `npx vitest run` (full), `npm run lint`, `npx tsc --noEmit`.
7. **Night window (measured, 3v3 simulation, 200 games, `thinkMs` = average answer time):**

   | Average answer time | Game before → now (median / max) | 3-team night, 4 games before the last starts |
   |---|---|---|
   | 13 s | 13.8 / 16.8 → 15.3 / 20.5 min | ~64 min: fits 90 |
   | 25 s | 21.2 / 25.1 → 23.1 / 31.1 min | ~96 min: **misses** 90 (before: ~88) |
   | nobody answers | 19.1 → 40.2 min | 4 × 41 = 164 min: **misses** (before: 80) |

   A round starts only within `windowMinutes` (90) of the start; 3 teams need 5 sequential rounds with a 45 s break.
   Options for Andrew: raise `CROWD_SOURCED_NIGHT.windowMinutes` to ~120 (prizes and schedules read it), keep 90 and
   accept that slow nights end early, or have 3-team nights play fewer games each. Not decided.
8. **Open question:** the window choice above, and OK for `forfeitAfterMs` 75 s.
