# Crowd Sourced TV display — Phase 1 handoff (mockups)

## For Andrew

The mockups are ready: **https://claude.ai/artifact/4oJTqBjR5Gnq6yYoEUzxEm** (private to you). Pick a screen at the top; it
plays once, and its buttons replay each moment (for example Miss, Crude answer, Already said, Out of time). There is a
**Reduced motion** switch to see the calmer version. Mark each of the 13 screens **Keep** or **Change** (with a note), answer the
one question at the bottom, press **Copy** and paste the result into the chat. Nothing is built or live; no app code, database or
deploy changed.

The one question: **a lobby forming while people play another game (D8)** — does it wait its turn (recommended) or take the TV?

## For the next agent

**Next:** Andrew's answers to the mockups (no model). Phase 2 (guess log and MVP, Opus 5.5 / high) and Phase 7 (join path,
Opus 5.5 / high) don't depend on them and can start now. Phase 4 needs the answers. Model / effort used for Phase 1: Opus 5.5 /
high, as planned.

### Starting state

- Branch `feat/crowd-sourced-tv-display` (worktree `.claude/worktrees/cs-tv-display`), Phase 1 committed locally on top of
  Phase 0's `e09fc4b7`, **not pushed**. Docs only.
- Source: `docs/crowd-sourced-tv-display-plan_PHASE_1_MOCKUPS.src.html` (one self-contained page; Nunito from Google Fonts and
  `qrcode-generator` 1.4.4 from cdnjs). Published as artifact slug `1ec2641f-bdaa-4099-b20f-97e5851fd992`, version
  `1797208262-fa77`. To republish: `publish_files` that file as `index.html` with that slug and base version.
- An empty Design canvas, "Crowd Sourced on the TV — mockups" (slug `5c38dba3-65bc-456b-91de-38e0c2a15ec4`), was created
  first and not used: the canvas format can't run a canvas crowd engine or a QR library, and motion is the point of this
  phase. Andrew can delete it; nothing links to it.

### When Andrew answers

Record his answers as **D13+** in the plan's decisions table (one row per screen marked Change, plus D8's answer), then adjust
§5's table and Phases 4–5 where a screen changes. If he picks "takes the TV" for D8, change D8 and Phase 3's precedence
wording before Phase 3 runs. Don't treat anything below as decided until he does.

### What the frames propose (for Phases 4–5)

Sizes are TV px at 1920×1080; the page's CSS (`.tv` section) is the source. Colours: Regulars `#7DD3FC` (circle), Walk-Ins
`#FB923C` (diamond), lime `#BEF264`, cream `#FFF1C9`, crowd `#8C4A70 / #7A3B5E / #9A5A7E`, miss stroke rose-300 `#FDA4AF`,
stage = `CROWD_SOURCED_THEME.stageGradient`. No TV text under 28 px.

- **Round layout:** question band across the top (eyebrow "Round 3 of 5 · ×2" 34 px, question 64 px, "We asked 100 people"
  32 px). Dugouts 420 px wide at left 40 / right 40, top 250 to bottom 40: name 40 px, score odometer 88 px, players 32 px on
  46 px rows with a lime **beam** pill behind the active one (slides 0.6 s), then the **guess rail** (30 px, 46 px rows):
  hits tinted in the team colour with the crowd share in lime; misses muted with one rose stroke drawn left to right
  (380 ms); a crude/unchecked answer shows "—" with no stroke; a timeout shows "Out of time" in italics. Stage 940×610 at
  (490, 250); bottom strip (490, 880, 940×160): pot odometer, three spotlight-shaped miss lights, 150 px clock ring.
- **Crowd:** 100 people from `lib/crowdFigure.ts` in four rows at the bottom of the stage; each hidden answer is a dim cone
  (one per answer, evenly spaced). A hit takes that many people (nearest first, 16 ms stagger, 650–930 ms hop) into a
  7-wide group under the cone, tinted in the finding team's colour with darker back rows; the label card (answer, team mark,
  crowd share) pops above. Revealed-at-the-end answers group in cream. A miss: the crowd shrugs 0.9 s.
- **Moments:** guess card at the stage centre (player name + words, 64 px) for 0.7 s, then it flies into the label (hit) or
  drops onto the rail (miss); "+points ×2" chip flies to the pot; pot pays out as 16 lime dots into the score, then the
  odometer rolls and the dugout flashes. Already said: the card wobbles with an "Already said" tag and fades. Swing: stage
  rotates 2.5° toward the swinging team, their dugout lights and the other dims, banner "Swing · One answer for all N" in
  their colour, then "Walk-Ins take N" / "Regulars keep N". Clear the round: every cone flares, "All found", pot pays.
- **Tip-Off:** an overlay over the stage only: two cards (name, then "Locked" lights as each answers), both turn together
  (2D squash, not a 3D flip), winner rises 22 px with a glow, loser dims, "Regulars play the round"; then the hit joins the stage.
- **Lobby:** title, two team columns of five slots (dashed when empty; a join drops in with a bounce; a switch slides the
  name across), "Ready" pill lights when both teams have a player, three-step how-to loop (2.8 s each): "Guess what 100
  people said", "Popular answers score more", "Three misses, the other team swings". Code (150 px lime) top right; join QR
  430 px in the corner (right 70, bottom 70) under "Scan to join" (D1). Start: full-screen 3-2-1.
- **Halftime:** "Halftime", both scores, a bar split by score share with a cream knot (springs into place), rosters,
  "2 rounds to go, then Closing Time".
- **Closing Time:** neon sign (cream with pink glow, text-shadow only, opacity flicker), then question + "Everybody
  answers" + a lamp per player that lights in the team colour as they lock in; reveal: two columns of rows (name, answer,
  share or "Miss"), others dim, each team's best lifts with a "×2" badge and its points fly to the score in the corner.
- **Winner:** colour wipe (clip-path), "Regulars win" 170 px, final score, roll call, MVP card and Best answer card,
  confetti in team colours (port of `drawConfetti`). Tie: split sky/orange, "Both teams win", shared MVP. Forfeit:
  "Walk-Ins left" then "Regulars win", no cards.
- **Rematch:** "Run it back?", final scores, code + join QR in the same corner; "Rematch opens" crossfades to the new lobby.
- **Idle slide:** "Play Crowd Sourced", one line, a looping mini crowd (groups run into one of three cones and back every
  3.2 s), QR to `/crowd-sourced` with "Scan to start a game", carousel dots; no corner app QR.
- **Reduced motion:** the crowd snaps instead of running, no shrug, tilt, flight, confetti or edge pulse; entrances fade in
  220 ms; odometers jump. State cues (beam, lights, edge glow) stay.

### Facts found

- Team names are fixed **Regulars** and **Walk-Ins** (`CROWD_SOURCED_TEAMS`); §5's "Lime" / "Pink team" were placeholders.
- The parent plan's D20 already fixes the look (wine stage, lime accent, circle/diamond marks, spotlights as misses,
  tilting stage), so the mockups follow it rather than propose a new one.
- The practice set is one question (`PRACTICE` in `lib/crowdSourced/howToPlay.ts`, 4 answers). The mockups use it for the
  round and a made-up Closing Time question, "Name a road trip snack.", checked absent from
  `docs/crowd-sourced-questions.md` and `docs/crowd-sourced-question-candidates.md`.
- §5 didn't place a clock on the Tip-Off; the mockup has none there. Phase 4 should decide whether the 20 s Tip-Off shows
  the ring.
- With a 7-answer round, a rail can outgrow its dugout; the mockup clips. Phase 4 should keep the latest entries visible.
- Animating the halftime bar and the knot uses transforms only; the Tip-Off turn is a 2D `scaleX`, cheaper than a 3D flip on
  a Fire TV Stick.

### Verified, and not

- Every screen and every moment button run in headless Chromium (Playwright 1.x from the repo) at a 1320 px page: no
  script errors or console errors; no TV text under 28 px; no sideways scroll at 390 px; Copy produces the expected text;
  the reduced-motion pass of "Swing: hit" runs. Frames checked by eye: lobby, round intro, Tip-Off, turn, hit, miss, swing,
  reveal, halftime, Closing Time, winner, idle.
- Not checked: on a real TV or a Fire TV Stick (frame rate, 10 ft readability, QR scan distance), in Safari, or the Copy
  button inside claude.ai's frame (there is a select-and-copy fallback).
