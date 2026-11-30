# Crowd Sourced: Phase 8 handoff (animation, sound, haptics; done 2026-11-30)

## For Andrew

The crowd now moves: both teams sweep in at the start, a right answer's people run on stage and cheer, a miss gets a shrug
and a light goes out, the third miss tips the stage, the pot flies to the winners, and the crowd goes over to whoever wins.

- **Watch it:** a full two-phone game with sound, 4 min 43 s (78 MB):
  `~/Movies/Hightop Challenge/Crowd Sourced - full game (Phase 8).mp4`. The answers are made up and it's sped along;
  a real game is about 15 minutes.
- **Sound is off** until a player taps the speaker. Every sound is made by our code; nothing is sampled or licensed.
- **Phones set to reduce motion** get fades instead of movement, with the same information.
- **Not live.** Switched off, nothing links to it, nothing pushed. It adds no running cost.
- **Not tried on a real phone yet.** With the computer's processor slowed six times it still ran above 80 frames a second.
- **Needs you:** nothing. If a moment or a sound feels wrong in the recording, say which.

## For the next agent

### 1. Next: Phase 9, tutorial and rules (Sonnet 5.5 / medium). Needs nothing
Goal and tests: plan §11 Phase 9. Out of scope: points (10), Venue Home wiring (11), questions and scoring (D26, D27).
Phase 10 (Opus 5.5 / high) also needs nothing now.

### 2. Starting state
- `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`: Phase 8 is the commit on top of `33c819db`. Not pushed;
  no PR (Batch A pushes once, after CR1). `-screens` and `-judge` worktrees are spare.
- `origin/main` has PR #72 (basketball labels), which this branch lacks.
- No migration, data, env var, flag, deploy or paid call. Production was not touched.

### 3. Decisions
Plan §2, D48 and D49. Nothing new from Andrew.

### 4. Files
`components/crowd-sourced/fx/`, nothing outside this game imports it:
- Pure: `layout.ts` (`spotsFor`: where 100 people stand for a `Scene`), `crowd.ts` (`createCrowd`: motion as a function of
  time), `plays.ts` (`playFor`: what a moment plays; `sceneOf`; `fitPlay`; `TAKEOVER`), `quality.ts` (full / lite / low).
- Drawing: `draw.ts` (people baked once into a sheet, confetti), `stage.ts` (`createStageEngine`: one canvas, one loop),
  `dom.ts` (words: Web Animations and number counts, found by `data-fx`).
- `useStageFx.ts` (the hook in `CrowdSourcedGame`), `Takeover.tsx`, `StageCountdown.tsx`, `SoundToggle.tsx`, `sound.ts`.
- Dev only: `DevMoments.tsx`, `devGames.ts`. Open `/crowd-sourced?moments` under `next dev` with the flag on.

Changed: `CrowdStage.tsx` (the SVG people are now a canvas; labels, lamps and the accessible name are still DOM),
`GameFrame.tsx`, `CrowdSourcedGame.tsx`, `Duo`, `Headline`, `ScoreBar`, `Scores`, `HalftimePhase`, `FinishPhase` (`data-fx`
names), `words.ts` (`leaning` from the third miss on), `themeTokens.ts` (`takeover`; `personLit`/`personNew` removed),
`CLAUDE.md` (styling exception), the page (dev panel).

Tests: `tests/lib.crowdSourced.fx.test.ts`, `tests/components.crowd-sourced-fx.test.ts`, and "the crowd's animation" in
`tests/crowd-sourced-server-contract.test.ts`.

**Sounds (all in `sound.ts`, from tones and noise):** takeover, question, cards, join (feet, then a chord that climbs with
the points), miss, tilt, pot, lights, tick, turn, win, lose, tie. No recording, sample, tune, bell or buzz.

### 5. Facts and traps
**For Phase 9**
- The cards can use the real crowd: `<CrowdStage groups slots lights lean />` without `stage` shows the waiting crowd only
  (its own engine is never told about groups). To animate a card, make an engine with `createStageEngine()`, pass it as
  `stage`, and call `stage.show(scene, { beats, confetti: null })`. `devGames.ts` shows how to make views by hand.
- Two stages on one screen are two loops. Show one at a time.
- Moving the page inside `GameLandingExperience` (D31): `GameFrame` and `Takeover` are `fixed`; a transformed ancestor would
  trap them. `useStageFx` must stay mounted from the first question to the finish.
- `StageCountdown` and the plays assume server deadlines; the practice question has none (`deadlineAt: null` is allowed).

**General**
- The screen is already right when a play starts; a play only brings it in. Cancelling at any point must leave the
  correct screen: never put information only in an animation.
- A play must end inside its phase (a test checks every play of 25 games). Open phases play a buzz and a sound, nothing else.
- The lean, lamps and beams are CSS transitions, timed by `CrowdStage`/`ScoreBar` classes (`delay-[1150ms]`,
  `delay-[1700ms]`) that repeat numbers in `plays.ts` (`lean.at`, `TIP_OFF_SAID_MS`). Change both.
- Reduce Motion is read when a play starts. The stage's groups need a viewport over 700 px tall; below it people light up
  in place (the same breakpoint as the label classes).
- `stage.show` without a canvas only remembers the scene; `attach` starts from it, so the keyboard closing replays nothing.
- An invisible pot chip stays in the DOM while a pot is paid: geometry checks must skip elements at opacity 0.
- Browsers refuse to vibrate before the first tap on the page and log a console line. Harmless.

**Tooling**
- The scratch copy for browser work: rsync the tracked files without env files, link `node_modules` to the main checkout,
  replace `lib/supabase.ts` and `lib/supabaseAdmin.ts` with stand-ins, `next dev --webpack`. See Phase 7 handoff §5.
- A loop on `pgrep -f name` run from the shell tool finds its own command line and never ends.
- A video from Playwright: CDP screencast frames plus a small Swift `AVAssetWriter` script (there is no ffmpeg here).
- The shell jumps back to the main checkout. Start commands with `cd <worktree> &&`.

### 6. Verified / not verified
- 2026-11-30: `npm run test` 636 files, 8,589 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` clean, on top of `33c819db`.
  A production build (no env file) compiles; the dev panel is in none of its browser files.
- Broken on purpose 66 ways; all caught (18 were missed at first: tests were added and needless code removed).
- Every moment photographed frame by frame in Chromium at 390×844 and 289×568, WebKit at 350×667, and Reduce Motion.
- Full five-phone games on the real routes and SQL, in Chromium and WebKit, at 390, 350 and 289 px and keyboard height:
  no page errors, nothing under 12 px, nothing scrolls. Known cut, as in Phase 7: "Order another drink" at 350 px and below.
- Every moment once settled, both engines, three sizes (108 screens): nothing cut, off screen, scrolling or under 12 px.
- `/verify` with the stand-in instead of production, both engines: a tap ends the takeover; no audio exists before the
  toggle and it runs after; keyboard up and down mid-moment, and a reload, come back to the right crowd and replay nothing.
- Frame rate, Chromium, 412×915 at 2.6×, seven moments: 120 fps at full speed, 114 or more at 4× slowdown, 82 or more at
  6×; quality never stepped down. Measured before drawing was capped at 60 a second.
- 11.6 KB gzipped (limit 60).
- **Not verified:** a real phone of any kind (frame rate, battery, heat), iOS sound and its silent switch, haptics in the
  app, a screen reader, how the sounds feel in a loud bar. Sounds were rendered to the recording, not heard by the agent.
- **Cost:** nothing recurring (plan §8).

### 7. Open questions
None.

### 8. First steps
Read plan §11 Phase 9 and D23, D31; the mockups `Card`, `Learn` and `Tutorial`; §5 above; then `GameLandingExperience` and
`TutorialStatementPanel`. Run the three commands first.
