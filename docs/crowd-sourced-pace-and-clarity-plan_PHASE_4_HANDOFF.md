# Crowd Sourced pace & clarity — Phase 4 handoff (big clock)

**For Andrew:** the clock is now big: a ring with the number inside, under the question on phones, and a 220 px ring in the middle of the TV stage. The old small clocks are gone. Not live (nothing pushed). **I haven't seen it in a browser**, only tests, lint and typecheck (all pass). Look at it on a phone and the TV before it ships.

## For the next agent
- **Branch:** `feat/crowd-sourced-pace-clarity`, Phase 4 committed locally, not pushed. No migration, data, env or native change.
- **Phone (D136, look A):** new `components/crowd-sourced/ClockRing.tsx` (self-ticking like `Countdown`, `role="timer"`, text still `clockText` e.g. `0:42`, so existing tests hold). `GameFrame.tsx` renders it under the question whenever `showsClock(view)`; `small` (96 px) when `compact` (keyboard up), else 96 px under 380 px and 124 px above. `ScoreBar.tsx` lost the clock and its `offsetMs` prop. New `clockSeconds(view)` in `lib/crowdSourced/words.ts` (total for the ring; shared by phone and TV).
- **TV (D137, look A):** `TvCsClockRing.tsx` is now 220 px (number 110 px), exports `CLOCK_SIZE`. `TvCsRound.tsx` places it at left 740, top 690 (`CLOCK_TOP`), z 3; `TvCsBottom.tsx` lost its clock prop (pot left, lamps right). `TvCsClosing.tsx` ring row moved from top 870 to 830 so 220 px fits. Last-5-seconds edge overlay kept.
- **Unverified / risks:** (1) the Steal/Swing banner (`TvCsStage`, stage top 360 = screen y 610, z 4) can overlap the ring's top (y 690); check it, and nudge `CLOCK_TOP` or hide the ring under the banner. (2) Keyboard-up height at 289 px and 350 px, light and dark theme. (3) Ring over crowd figures on the TV. No browser fixture route exists; needs a scratchpad clone with mocked routes (CLAUDE.md "Manual Testing").
- **Verified:** `npm run test` (724 files pass), `npx tsc --noEmit`, eslint on touched folders.
- **Next:** Phase 5a (wording table, doc only; Andrew approves before 5b). Sonnet 5.5 / medium. Phase 6 is on side branch `feat/crowd-sourced-pace-clarity-p6`: cherry-pick before CR1.
