# Crowd Sourced pace & clarity — Phase 3 handoff

## For Andrew
I made the big-clock mockups: two looks for the phone, two for the TV, with toggles for 390/289 px and 38 s/4 s left.
Link: https://claude.ai/artifact/MFKrD1ocEQkcD17ymvjy2i (private). **Pick Phone A or B and TV A or B.** Nothing in the app changed.

## For the next agent
- **Next:** Phase 4 (build the chosen clock), blocked until Andrew picks. Phases 5a and 6 can run now.
- **State:** branch `feat/crowd-sourced-pace-clarity`, Phase 3 committed locally, not pushed. No code, migration or data change.
- **File:** `docs/crowd-sourced-mockups/BigClock.html` (self-contained; the artifact is a copy).
- **Looks:** Phone A = ring (124 px, 96 px at 289) with 60/44 px number centred under the question, score bar loses its clock.
  Phone B = full-width draining bar plus 48 px number under the question, visible over the keyboard. TV A = 220 px ring in
  the stage, bottom ring removed. TV B = 96 px number in the header beside the question, bottom ring removed.
  Scenarios on phone: your turn (keyboard up), other team's turn, Tip-Off, Closing Time. Low time uses amber (`THEME.clockLow`).
- **Not mocked:** the TV Closing Time screen and Tip-Off on the TV; both reuse the chosen TV look (`TvCsClosing.tsx` uses the
  same ring). Placeholder text in mockups is not final wording (Phase 5a owns wording).
- **Phase 4 traps:** current clock code: `ScoreBar.tsx` (24 px), `components/venue-screen/crowdSourced/TvCsClockRing.tsx` (ring, 150 px),
  `TvCsBottom.tsx` (top 880), last-5-s overlay in `TvCsRound.tsx`. Mockup was not browser-checked beyond load.
- **Open:** Andrew's pick (record as D136, D137 in the plan). Model for Phase 4: Sonnet 5.5 / medium.
