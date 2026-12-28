# Crowd Sourced on the phone: everything visible, everyone knows what's happening

**Status (2026-12-25):** **All phases are done and shipped** (Phase 8: one PR from `feat/crowd-sourced-phone-clarity`). **Left, Andrew's:** one real
game on two phones with no TV ([checklist](#phase-8--ship), step 4). Latest handoff: [Phase 8](crowd-sourced-phone-clarity-plan_PHASE_8_HANDOFF.md).
**2026-12-28:** Andrew's game found that on iPhones the answer box can't be seen while typing. The checks here missed it. Fixed by
[crowd-sourced-typing-plan.md](crowd-sourced-typing-plan.md).
The approved mockup: https://claude.ai/artifact/Ak2tHp3fpaNkJ4RAZUyqFA (private to Andrew).

Owner plan: [crowd-sourced-plan.md](crowd-sourced-plan.md). Before any phase, read its **Standing rules** and §4
(originality), and the wording rules D135 and D143 in
[crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md).

## For Andrew

**The goal:** a phone shows the whole game without scrolling, and nobody ever wonders what is going on, with or without a TV.

What was found by drawing the real game screens at five phone sizes, keyboard down and up (210 checks):

1. **The number under the question.** The only count the game shows is "6 answers" / "3 answers left", under the crowd
   picture. It counts the answers still hidden in the round, but it can be read as how many people answered. It goes.
2. **The question sliding off the top: reproduced.** The game has a tidy "keyboard is up" screen, but it only switches on
   when less than 430 px of screen is left. Bigger phones have more than that left, so they keep the full screen,
   which doesn't fit, and the phone scrolls to the answer box. On the two larger sizes it failed to fit in all 28 checks,
   and the question or the box was partly or fully hidden in 25.
3. **"The other team can".** That is the first line of "The other team can / steal your 46 points", the last thing on the
   screen. Anything that covers the bottom of the phone cuts it in half. The most important message has the worst place.
4. **The crowd picture** takes whatever space is left: up to half the screen, while the messages sit squeezed below it.

### Suggestions (all approved by Andrew, 2026-12-25)

"Today" is what the code showed before this plan.

| # | Moment | Today | Suggestion |
|---|---|---|---|
| **S1** | Third miss | "Steal!" and one line at the bottom, for 3 seconds | **You asked for this.** A big banner slams into the middle, in the stealing team's colour, for 5 seconds. Player who missed: **"You missed! Now the other team can steal this round's points!"** Their teammates: "Jess missed! Now the other team can steal this round's points!" The other team: **"They missed! Steal their 46 points!"** |
| **S2** | During the Steal | Two lines at the bottom | **You asked for this.** The team waiting keeps a large panel in the middle the whole time: "The other team is trying to steal your 46 points", who is answering, and the clock. The stealing team sees "One answer steals all 46 points for your team!" above the answer box |
| **S3** | Steal result | "Stolen!" or "Safe!" at the bottom, 4 seconds | Same big banner, 6 seconds: "STOLEN! The other team takes your 46 points" / "SAFE! Your team keeps 46 points" |
| **S4** | Your turn | A buzz and a sound. Sound is off unless turned on, and iPhone browsers don't buzz, so many players get no signal | **"Your turn!"** pops for about a second, then shrinks into the line above the answer box. Typing works straight away |
| **S5** | Somebody else's turn | "Jess is up" at the bottom | A steady strip in the middle, in that team's colour: "Jess is answering for your team. Send ideas!" or "Big Mike is answering for the other team" |
| **S6** | Misses | Three little spotlights go dark. Nobody is told that is the count | A labelled counter that is always there: "Misses" with three dots that fill in. On a miss the dot fills with a thump and the banner says "Miss! 2 more and the other team can steal" |
| **S7** | Right answer | "29 points" at the bottom | The answer itself pops: "Singing! 29 points", then flies into the list of found answers |
| **S8** | Tip-Off | Two names and one long sentence. Everyone else sees nothing change until both are in | "Casey vs. Big Mike" as a face-to-face card, with "Locked in" appearing on each side. The result is held 6 seconds instead of 4: "Your team plays this round!" and what to do next |
| **S9** | Between rounds | The answers stay up for 20 seconds and nothing says what is next | "Next round in 0:14" and who is ahead: "Your team leads by 12". Before a double or triple round, a "Double points!" banner |
| **S10** | Closing Time | "Everybody answers. Best one counts.", for 4 seconds | A full-screen "Closing Time! 3 last questions. Everyone answers. Double points." the first time, 6 seconds. After you lock in: "Waiting for Jess and Tony" |
| **S11** | Clock running out | The number turns amber at 10 seconds | The clock also pulses for the last 10 seconds, and running out says so: "Out of time! That's a miss" |
| **S12** | Somebody drops out | Nothing | "Waiting for the other team to come back" when a whole team goes quiet, so it doesn't look frozen |

**Not suggested:** more tutorial cards or longer explanations. The one-time hint box goes too: it repeats the message
under it, and during a Steal it tells the wrong team "One right answer steals all the points."

**Time:** the longer banners add about 40 seconds to a game of about 27 minutes. **Cost:** none. No new requests, no
database change, no app store release (it is all website).

### Questions, answered by Andrew 2026-12-25

1. **Crowd picture:** thin strip with the clock on it.
2. **Empty spaces for answers left to find:** no.
3. **Ship Phase 1 first?** No: "let's commit things in bigger groups. We should keep builds to a minimum." One push at the end.
4. **His phone:** iPhone 16, in the app.

## Decisions

| # | Decision | Source |
|---|---|---|
| P1 | **No screen shows a count of answers.** `leftWords` goes ("6 answers", "3 answers left", "All 5 answers"), on every phase. Found answers and their points stay | Andrew, 2026-12-25 |
| P2 | **The question, the clock, whose turn it is and the answer box are always fully visible while anyone is answering**, at every size in "The yardstick" | Andrew, 2026-12-25 |
| P3 | **The game is fully playable with no TV.** Nothing a player needs is only on the TV | Andrew, 2026-12-25 |
| P4 | **Big moments pop with an animation, and the Steal message stays in the middle of the waiting team's screen** until the Steal is over | Andrew, 2026-12-25 |
| P5 | **The game screen never scrolls.** If something can't fit it gets smaller, moves into another line or is dropped in the order in "Layout". The found-answers list is the only part that may scroll inside itself | Planner, from P2 |
| P6 | **Words are never cut.** Only a person's or team's name may end in "…". An answer of up to 53 characters wraps to two lines | Planner, from Andrew's item 4 |
| P7 | **Layout follows measured space, not one keyboard number.** 430 px goes | Planner. Reason: the cause in finding 2 |
| P8 | **S1–S12 are all approved** as written in the table above | Andrew, 2026-12-25 |
| P9 | **The crowd is a thin strip with the clock on it** (Look A). Look B is dropped | Andrew, 2026-12-25 |
| P10 | **No empty spaces for answers not found yet**, on any screen | Andrew, 2026-12-25 |
| P11 | **Phases 1–7 ship together: one push, one PR, one production build** (Phase 8) | Andrew, 2026-12-25 |
| P12 | While typing, the row beside the clock uses the game's existing lines ("Your turn", "Jess is up", "One answer steals all 46 points for your team!"), not new short ones | Planner, Phase 1. They fit, and the Steal line keeps saying who gets the points (D135) |
| P13 | **The banner is Huge**: it fills everything between the question and the answer box. Big is dropped | Andrew, 2026-12-25 |
| P14 | **All 8 moments of the mockup are kept as shown**, with what it proposed beyond this plan (Phase 2 handoff §3): "I approve your default choices" | Andrew, 2026-12-25 |
| P15 | The strip also goes at the Closing Time result, not only at the round reveal; halftime and the finish keep the big stage, where the crowd mingles and cheers | Planner, Phase 3. The answers need the room; the mockup doesn't show these three |
| P16 | Halftime and the finish may scroll if a phone is too short for their buttons. They fit at every size in the yardstick | Planner, Phase 3. P5 is about not losing the question or the box, and there is neither |

| P17 | **A banner is cut to its room while it lands**, so at 1.7× its words are cut at the sides for about 0.2 s and nothing ever covers the question, the scores or the box | Planner, Phase 5, from P2. The mockup let it swell over the question |
| P18 | From the third miss on, the line under the scores lights for the team that may steal; points paid by a Steal set off from the top of the banner | Planner, Phase 5. The first is in the mockup; the banner covers the pot the points used to leave from |

| P19 | After a miss, a teammate's line still counts down to the Steal; "Send ideas!" shows before the first miss | Planner, Phase 6. D135 and its test; the mockup showed "Send ideas!" at one miss |
| P20 | With no room for the two Tip-Off cards (keyboard up, or a short screen), the line names the two players | Planner, Phase 6, from P3 |
| P21 | The "Miss!" banner also says the wrong answer (F5) | Andrew, 2026-12-25 |

D136 (large ring, centred, in a row of its own) is replaced by the strip (P9). D135, D143 and D144 still hold.

**Out of scope:** the TV's look and words, scoring, answer clocks (60 s), tutorial cards (Andrew's words, D126), the lobby,
other games. The lobby and TV must still work after the timing change in Phase 4.

## Phases

| Phase | What | Model / effort | Why | Needs |
|---|---|---|---|---|
| **1** ✅ | The yardstick; keyboard fix; the number goes (P1, P2, P7) | Opus 5.6 / medium | Small, but iPhone keyboard behaviour is subtle and the same frame carries every phase of the game | Nothing |
| **2** ✅ | Mockup: the strip layout and the moving banners, for Andrew | Opus 5.6 / medium | The look decides everything after it; one screen, so medium | Nothing |
| **3** ✅ | New layout | Opus 5.6 / high | Replaces the frame shared by 12 phases and game nights, and the crowd drawing sits in it | Phase 2 and Andrew's OK on it |
| **4** ✅ | Longer banners' time in the rules | Opus 5.6 / medium | Shared engine that phones, TV and game nights all read; few lines, so medium | Nothing (S1, S3, S8, S10 approved) |
| **5** ✅ | The banner system and the Steal (S1–S3) | Opus 5.6 / high | A new shared piece with three viewpoints that must never replay, block typing or cover the question | Phases 3, 4 |
| **6** ✅ | The other approved moments (S4–S12) | Sonnet 5.6 / medium | Words and entries in Phase 5's system, specified below | Phase 5 |
| **7** ✅ | CR1: code review; fixes become phases | Opus 5.6 / high | Last check on a live game | Phases 1–6 |
| **CR1.1** ✅ | What the screens say: F1, F4, F5, F7 | Sonnet 5.6 / medium | Four small, fully specified changes to words and one banner, each with its test | Done 2026-12-25 |
| **CR1.2** ✅ | What fits, and taking over a turn: F2, F3, F6, F8 | Opus 5.6 / medium | The frame every phase shares, keyboard timing and the play-once rule; few lines, so medium | Done 2026-12-25 |
| **8** ✅ | Ship, new /info picture, Andrew's real game | Sonnet 5.6 / medium | Usual steps, plus one picture to retake | CR1.1 and CR1.2, or Andrew's word to ship without them |

One branch, `feat/crowd-sourced-phone-clarity`, from `origin/main`, in its own worktree. Commit per phase locally
(free); push once, in Phase 8 (P11). `feat/tv-channels` also edits `lib/crowdSourced/rules.ts` (two lines): merge `main` in before Phase 4 if it has landed.

---

## The yardstick (every phase is measured with it)

`npm run crowd-sourced:screens` (`scripts/crowd-sourced-screens.cjs`), run by hand. It opens each state below in Playwright from a checkout
with no `.env.local`, `/api/*` mocked, on its own `next dev` on a free port, and fails on any problem. `-- --keyboard` for typing only,
`-- --shots <dir>` for pictures, `-- --only miss,halftime` for some states. 950 checks in about a minute. **All must fit before any phase is committed.**

**Sizes** (visible CSS px). The app's were measured in the iOS 27 simulator; the browsers' are estimates:

| | Keyboard down | Keyboard up |
|---|---|---|
| iPhone SE, browser | 375×553 | 375×290 |
| Small Android, browser | 360×640 | 360×330 |
| iPhone, browser | 390×664 | 390×330 |
| iPhone SE, app | 375×647 | 375×346 |
| **iPhone 16, app (Andrew's)** | 393×793 | 393×424, and 393×457 for a slightly shorter keyboard |
| Large Android, browser | 412×780 | 412×480 |
| iPhone Pro Max, app | 440×894 | 440×506 |

**States:** Tip-Off (answering, watching), turn (answering, answering with two ideas, teammate, other team), third miss (both
teams), Steal (answering, teammate, waiting team), Closing Time (answering, locked in), Tip-Off result, right answer, miss,
round reveal with 7 answers, halftime, finish. Added in Phase 3: round intro, Tip-Off checking and no match, Closing Time intro and result, two
screens with the connection gone, and phones 350 and 289 px wide and on their side. Each with the 62-character and a 120-character question (`SURVEY_RULES.questionMax`; the longest live one is 92),
two 16-character team names, a 53-character answer, and "Double points".

**Fails when:** the frame's `scrollHeight` is more than its `clientHeight`; the question, clock, status, answer box or button is not
100 % on screen; any clipped text isn't a name; any text is under 12 px; two of those boxes overlap.

**After Phase 1:** keyboard up, 128 of 128 fit. Keyboard down, 98 of 280 don't: long answers cut on the crowd picture, and 8 screens too tall
with the longest words. Phase 3 fixes those.

**After Phase 3:** 690 of 690 fit. **After Phase 5:** 950 of 950, with the third miss, the Steal's checks and results from both sides, a round with nothing in it,
a 25-letter name, and `&play=<ms>`: a banner held still while it lands.

**Baseline before, 2026-12-25:** keyboard up, 41 of 70 don't fit (all 28 on the two largest sizes); keyboard down, 4 of 140 (long
question with ideas). Those runs had no bottom safe area, so real phones are a little worse.

## Phase 1 — The yardstick, the keyboard, the number ✅

Done 2026-12-25. What was found and what differs from the steps below is in the handoff. In short: `offsetTop` does return to 0 when the
keyboard closes, so step 2's fix wasn't needed, and why Andrew saw only half the Steal message is still unproven.

**Cause, confirmed:** `COMPACT_HEIGHT_PX = 430` in `components/crowd-sourced/useGameFrame.ts:6`. At 480 px left, `compact` stays
false, `GameFrame` keeps the 124 px ring and the 96 px minimum stage, content is 104–213 px too tall, and focusing the input scrolls the
frame (`overflow-y-auto`) until the question is gone.

1. **Yardstick first.** Give `components/crowd-sourced/fx/DevMoments.tsx` a `&state=<name>` option and add the states above to
   `fx/devGames.ts` (dev only; `seatNow(view, seatId, heard, null)` gives any seat's viewpoint, and ideas need `view.turnKey` set).
   Write `scripts/crowd-sourced-screens.cjs`. It must fail on today's code. Keep the existing moment names:
   `scripts/capture-info-shots.cjs` and four test files use them.
2. **Real keyboards.** In the iOS Simulator (iPhone 17e and 18 Pro Max are installed), open the scratchpad dev page in Safari
   with the software keyboard up and record `visualViewport.height` and `offsetTop`: before, during, and after it closes. Correct the
   sizes table. **Check in particular that `offsetTop` returns to 0 when the keyboard closes.** If it doesn't, the
   frame stays shifted down by `--cs-top` and its last line is cut, which would explain Andrew's half message
   (plausible, unverified). Fix: when no input is focused, use `--cs-top: 0px` and re-read the height after the close.
3. **Typing mode.** `useGameFrame` returns true when a text field in the game is focused **and** the visible height is
   under 80 % of the tallest seen at this width, or whenever the height is under 430 (small or sideways phones). A
   Bluetooth keyboard shrinks nothing, so the full screen stays. Turning the phone resets the tallest height.
4. **No scrolling behind the player's back.** In typing mode the frame is `overflow-clip`, not `overflow-hidden`: a browser can
   still scroll `hidden` to a focused field. Outside typing mode scrolling stays until Phase 3.
5. **Make typing mode fit.** Ring 96 → 56 px, beside the status words rather than in its own row; question 18 px, or 16 px over 90
   characters; one row of ideas; the row above the box always says whose go it is ("Your turn" / "Steal: 46 points" /
   "Send an idea"). Keep the retry reason ("Already said. Try another.").
6. **The number goes (P1).** Remove `leftWords` and `Words.left` from `lib/crowdSourced/words.ts` and `GameFrame`'s line. The pot stays,
   at the right. `components.crowd-sourced-game.test.ts:104` and `:164` pin the old text: change them to assert that no
   phase shows `/\d+ answers?/`. The TV shows no count today; add the same assertion for `tvShot` text.
7. Tests: typing mode at 483 px and 290 px with focus; not at 600 px without focus; back to full on blur; the typed text
   survives both changes (existing test at `:902`).

**Done when:** the yardstick passes for every keyboard-up size and for P1; tests, lint and typecheck pass.

## Phase 2 — Mockup

Made 2026-12-25: `docs/crowd-sourced-mockups/phone-clarity/index.html`. What it proposes beyond the steps below is in the handoff, §3.

HTML in `docs/crowd-sourced-mockups/phone-clarity/`, published as one private artifact with keep / change per screen, as
the TV plan's Phase 1 did. At 393×793 (Andrew's phone), 393×424 (typing) and 375×553.

- **The strip (P9):** the crowd becomes an 88 px strip; a 72 px clock ring sits on it in the
  middle, the misses counter on its left, the pot on its right. Below: found answers (no empty spaces, P10), then the status panel.
- States: turn (yours, teammate's, other team's), third miss for both teams, the Steal for both teams, right answer,
  Tip-Off, round reveal, Closing Time.
- The banner moves in the mockup, so Andrew judges the slam itself. Two strengths: "big" and "huge".
- Follow the design system: one accent, few elements. Team colours (`THEME.takeover`) belong to the banner of the team whose moment it is.

Record his picks as decisions here.

## Phase 3 — New layout ✅

Done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_PHASE_3_HANDOFF.md). It differs from the steps below in this: what gives way is measured
(`useSqueeze.ts`), not written as container sizes, because it depends on the words as much as on the phone; `Hint.tsx` stays until Phase 6, and the
Steal's hint is no longer shown to the waiting team.

### Layout

Fixed rows, top to bottom. Nothing scrolls.

| Row | Keyboard down | Typing |
|---|---|---|
| 1 Scores | Back, both scores, "You" on yours | The same |
| 2 Question | 24 → 20 → 18 px by length and width. Round name above; report, help and sound at its right | 18 → 16 px, no round name or icons |
| 3 Play strip | Misses, clock on the crowd, pot (88 px) | Clock 56 px, status words, pot (56 px) |
| 4 Found answers | Two columns, label and points, newest highlighted; scrolls inside itself if it must | Hidden |
| 5 Status | Who is doing what; the banner's resting place (min 72 px) | In row 3 |
| 6 Ideas | One row, only if there are any | The same |
| 7 Answer box | 52 px | The same |

**What gives way first when space is short:** found answers go to one line of chips, the crowd strip shrinks to 56 px, the
round name goes, the question drops a size. Never the question's words, the clock, the status or the box.

1. Rebuild `GameFrame.tsx` as a grid of these rows. Size by container height (`@container`, as `CrowdStage`'s `card` fit already
   does), not `min-[380px]` alone: a wide phone can be short.
2. **New `FoundAnswers.tsx`:** from `stageGroups(view)`. It keeps `data-fx="label-<key>"` and `count-<key>`, which the plays animate.
   At the round reveal it takes the crowd's space too, all 7 answers readable.
3. **`CrowdStage`:** a new fit, `strip`. `fx/layout.ts` already has the case for a short stage (`roomy: false` lights people where
   they stand, no labels): use it. The labels list leaves the stage. The tutorial's `card` fit and the start screen must not change.
4. **`MissCount.tsx`:** from `view.board.misses`, three dots with the word "Misses". Dots or lamps only: no X, and never "strike" (§4).
5. `ClockRing`: one size prop instead of `small`; `Countdown` stays for halftime. The ring keeps `role="timer"`.
6. Delete `Hint.tsx` and `CROWD_SOURCED_HINTS`, and their tests, together with Phase 6 (S1–S10 replace it). Until then never show the Steal one to the waiting team.
7. The frame becomes `overflow-clip` in every mode (P5).
8. Check game nights (`night/NightRoom.tsx` wraps the same game), light theme, 289 px and 350 px wide, and Reduce Motion.

**Done when:** the whole yardstick passes, both keyboard states, and `data-fx` targets used by `fx/plays.ts` all exist on screen
(add a test that lists them, so a play never aims at nothing).

## Phase 4 — Time to read ✅

Done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_PHASE_4_HANDOFF.md). Adds about 27 s to a simulated game, not the 40 s
expected. The TV's Tip-Off cards now stay up until 4.3 s (they left at 2.4 s), so the added seconds aren't spent on a stage that
doesn't say who plays.

In `lib/crowdSourced/rules.ts` `ms`, (all approved):

| Phase | Now | New | For |
|---|---|---|---|
| Third miss (`turn_result` when the Steal is next) | 3 s | `thirdMiss` 5 s | S1 |
| `swingResult` | 4 s | 6 s | S3 |
| `tipOffReveal` | 4 s | 6 s | S8 (who plays is only said at 1.7 s) |
| `closingIntro`, first question only | 4 s | `closingFirstIntro` 6 s | S10 |

1. `engine.ts:453` picks `thirdMiss` when misses reach `missesPerBoard` and the round isn't paid; `engine.ts:462` picks the first intro at
   index 0. No state shape change: a game in play when this deploys keeps the deadline it already has.
2. The answer clocks, `boardReveal` and `halftime` don't change.
3. The TV reads the same deadlines: rerun `tests/venue-screen-crowd-sourced-*.test.ts`, and check that its Tip-Off and Steal plays still
   end before the phase does and that nothing sits blank in the added seconds.
4. Update the engine and simulation tests and the owner plan's §5. Record the simulated length before and after (expected about +40 s).

## Phase 5 — Banners and the Steal ✅

Done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_PHASE_5_HANDOFF.md). It differs from the steps below in this: a callout has a `form` (`banner`,
`panel` or `pop`) instead of `stays`; the banner is cut to its room (P17); its words come from `wordsFor`, so the banner, the line under it and
`announcement()` can't disagree.

0. **Huge (P13):** the banner covers `[data-area]` in `GameFrame.tsx`, which is exactly rows 3–5. Numbers from the mockup: lands from 1.7× in 320 ms and nudges
   the question. "scale 1.25, 260 ms" and "band" below were Big's.
1. **`lib/crowdSourced/callouts.ts`, pure.** `calloutFor(game: GameNow): Callout | null` →
   `{ key, title, body, team | tone, stays }`. It reads only the public view and `me`. Every line a banner says lives here or in
   `words.ts`, never in a component. Follows D135 (say "points" and who gets them) and D143 ("your team" / "the other team").
2. **`Callout.tsx`, one component, two forms:**
   - **Pop:** slams in (scale 1.25 → 1 with a small overshoot, 260 ms) as a full-width band over rows 3–5, in the team's colour. Never over
     the question or scores. For a player who can type, it is over in 1.2 s, ignores touches, and never covers the answer box.
   - **Stay:** the pop settles into the status row and remains while the phase lasts. For the waiting team during a Steal
     it fills rows 4–5 and names who is answering.
3. **Plays once.** Fire from the existing moment keys (`hearMoments`, `useStageFx`); a late or returning phone sees the stay form with no
   animation; a poll or repeated message replays nothing. Add it to `fx/plays.ts` as a cue, so `fitPlay` keeps it inside the phase and a tap skips it.
4. **Reduce Motion:** fades, same words, same time. **Screen readers:** `announcement()` reads the banner once; the band itself is `aria-hidden`.
5. **The Steal's words**, from each seat (S1–S3). N is `pot × multiplier`; with an empty pot say "this round's points":

| Moment | Player who missed | Their team | The other team |
|---|---|---|---|
| Third miss | You missed! · Now the other team can steal this round's points! | Jess missed! · Now the other team can steal this round's points! | They missed! · Steal their 46 points! |
| Third miss by the clock | Out of time! · Now the other team can steal this round's points! | Jess ran out of time! · (same) | They ran out of time! · Steal their 46 points! |
| Steal, waiting | The other team is trying to steal your 46 points · Big Mike is answering | (same) | — |
| Steal, stealing team | — | — | Answering: One answer steals all 46 points for your team! · Teammates: the same, then "Big Mike is answering. Send ideas!" |
| Checking | Checking their answer… | (same) | Checking… |
| Steal right | Stolen! · The other team takes your 46 points | (same) | Stolen! · Your team gets 46 points |
| Steal wrong | Safe! · Your team keeps 46 points | (same) | Missed! · The other team keeps 46 points |

6. `tests/crowd-sourced-steal-words.test.ts` pins the old lines: update it to this table for all five seats. New
   tests: each banner plays once however often the same view arrives; the answer box takes a tap and typing 0 ms into a pop; the
   waiting team's panel is on screen for every version of `swing` and its `judging`; blocked players' names stay hidden (D154:
   names come from the state `hideSeats` returns); no banner says a team's name.
7. Add banner states to the yardstick: mid-pop, the question is still 100 % visible.

## Phase 6 — The other moments ✅

Done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_PHASE_6_HANDOFF.md). S5 is a tint on the status row (`words.tint`), not a callout.

All approved (P8). Each is an entry in `callouts.ts` plus its yardstick state and a test. What the system still lacks for S7, S8 and S10 is in the Phase 5
handoff §1.

| # | How | Data |
|---|---|---|
| S4 | Pop on `yourTurn` in `fx/plays.ts`; stay line "Your turn" | `me.canSubmit` |
| S5 | Stay form, team colour | `board.activeSeatId`, `teamOf` |
| S6 | `MissCount` dot fills as the banner lands | `board.misses` |
| S7 | Pop with label and points; it flies to its row in `FoundAnswers` (the `fly` cue) | `board.turnResult` |
| S8 | A card per opener; "Locked in" from the team list only, never the text | `board.answered`, `board.openers` |
| S9 | `Countdown` to `deadlineAt` in the reveal; lead from `scores`; multiplier pop in `board_intro` | `view.scores`, `RULES.boardMultipliers` |
| S10 | Full-screen form of the pop for the first question; names of those not in | `closing.answered`, `seats.here` |
| S11 | Pulse on the ring under 10 s (none with Reduce Motion); no extra sound | `Countdown` tick |
| S12 | Stay line when every seat of one side has `here: false`; goes when one returns | `view.seats` |

Every value above is already in `PublicView` (`lib/crowdSourced/view.ts`). If something seems missing, stop and say so in the handoff: a new
field sent to phones needs a check against the hidden-answers rule.

## Phase 7 — CR1 ✅

Done 2026-12-25 on `e57c51ee` against `origin/main` (merge base 0af4aa4e): [handoff](crowd-sourced-phone-clarity-plan_CR1_HANDOFF.md). No wrong points, lost
answers, leaks or security holes. Every finding below was reproduced, in a browser or with a throwaway test.

**Looked at hardest, and clean:** hidden and secret answers (`lib/crowdSourced/view.ts` is unchanged, so phones are sent nothing new, and "Locked in" reads only
`board.answered`); banners after a reconnect or reload (`openMoments` / `hearMoments` replay nothing); focus and typed text when the layout switches; timers;
the TV after Phase 4 (every play ends inside its phase); game nights (same game component, no timing of their own); merging `main` (no conflict).

| # | Finding | Where | Kind | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|---|
| **F1** | The full-screen "Closing Time!" hides "Reconnecting. Your seat is safe." and Back | `components/crowd-sourced/GameFrame.tsx:233` | Introduced (Phase 6) | Medium | Wi-Fi drops during the first Closing Time intro. The phase can't move on, so the phone stays on a plain green screen with no reason and no visible way out. Taps go through it: the top left corner still presses the hidden Back | While `offline` or `notice`, draw it inside `[data-area]` like the other banners. Otherwise it takes the taps itself | CR1.1 |
| **F2** | When every squeeze step is used and it still doesn't fit, nothing can be scrolled | `components/crowd-sourced/useSqueeze.ts:35`, `GameFrame.tsx:129`, `:182` | Introduced (Phase 3) | Medium | Android's own large-font setting enlarges the app's text (the TV shell pins `textZoom`, the phone shell doesn't). Measured with the 120-character question on 360×640: at 1.3× with the keyboard up, the bottom 5 px of the box are cut; at 1.5× the status words lie over the box and "Lock it", and results lose up to 192 px. Also 15 px of the Tip-Off result at 320×454, normal text | After the last step, check again, the area's own overflow included. If it still doesn't fit, let the frame scroll | CR1.2 |
| **F3** | Report, How to play and Sound go when the round name does | `GameFrame.tsx:158` | Introduced (Phase 3) | Low | `name` hides the wrapper that holds both. "Layout" gives up only the round name, and D53 keeps How to play on every screen. Rare: at the yardstick's sizes, one state at 289×560 (a teammate's turn with the longest words); at 320×454 (an iPhone SE browser with Display Zoom) in 17 of 38 states, three of them with everyday words | Hide the round name only | CR1.2 |
| **F4** | "Waiting for the other team to come back" while this player's own teammate is still answering | `lib/crowdSourced/words.ts`, `waitingOnAway`, the `tip_off` line | Introduced (Phase 6) | Low | Tip-Off, the whole other team away: a teammate of the player answering is told the wrong thing is being waited for | `return board !== null && board.answered.includes(me.team)` | CR1.1 |
| **F5** | After a miss, the wrong answer can be read for only about 0.4 s | `lib/crowdSourced/callouts.ts:64` (`turnResultCallout`), `:50` (`POP_MS.miss`) | Introduced (Phase 6), as in the approved mockup | Medium | The "Miss!" pop covers the line that quotes it for 2.6 of the 3 seconds. With no TV (P3) the team doesn't see what was tried, and saying it again is another miss | Say it in the pop: "Miss!" · "“Parallel parking” · 2 more misses and the other team can steal 46 points". **Andrew decides:** it adds words to a screen he approved | CR1.1 |
| **F6** | Taking over a turn gives no "Your turn!", sound or buzz | `components/crowd-sourced/fx/useStageFx.ts` (`whole`); cause in `lib/crowdSourced/engine.ts:607` (`handOff`) | Pre-existing; the new pop inherits it | Medium | The player who is up leaves with 25 s left. A teammate is up on the same clock, but the moment's key is the old one, so nothing plays. They don't notice, and it's a miss | Play it from the phone when the turn becomes theirs within the same moment | CR1.2 |
| **F7** | On a short screen, somebody watching the Tip-Off never sees "Checking…" | `GameFrame.tsx:121` | Introduced (Phase 6) | Nit | Phone on its side (852×393): the line stays "Casey vs. Big Mike" while the answers are checked, and in place of "Waiting for the other team to come back". A screen reader does hear "Checking…" | Names only in `board_intro` and `tip_off`, and never over the away line | CR1.1 |
| **F8** | The keyboard layout can stay after the keyboard has gone | `components/crowd-sourced/useGameFrame.ts:52` | Introduced (Phase 1) | Nit | Android split screen opened while typing: 780 → 500 px at the same width. 500 is under 80 % of 780, so Misses, Report, How to play and Sound stay hidden for the rest of the game | With no box focused and the height steady, start again from this height | CR1.2 |

### CR1.1 — What the screens say ✅

Done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_CR1.1_HANDOFF.md). F5 is in (P21). Sonnet 5.6 / medium. For each: write the test, see it fail, then fix.

1. **F1.** In `GameFrame.tsx`, `const cut = offline || notice;`. The `[data-area]` callout renders when `callout && !panel && (!callout.full || cut)`, the full one when
   `callout?.full && !cut`. `Callout.tsx` picks its place from `callout.full`: give it a `full` prop instead, so the caller decides. While it is full it must not have
   `pointer-events-none` (a tap still reaches `skip`, which listens on the root). Tests in `tests/components.crowd-sourced-callout.test.ts`: first Closing Time intro
   with `offline`, the status line and Back are not under the callout, and the callout is inside `[data-area]`; without it, it covers the screen and takes taps.
   Yardstick: add `closing-intro-long&offline` to `STATES`, and in `look()` make `full` false when the search has `offline`.
2. **F4.** The one-line fix in the table. Test in `tests/crowd-sourced-phone-moments.test.ts`: state `tipoff-watching` with every Walk-In `here: false`. With `answered: []` r2 gets the
   normal Tip-Off line (today: the away line); with `answered: ["regulars"]`, the away line.
3. **F5, only if Andrew says yes.** In `turnResultCallout`, a plain miss's body is all of `words.sub`, which already starts with the quote; a timed-out one keeps its own. If he says
   no, close it as his choice. Test in `tests/lib.crowdSourced.callouts.test.ts`: the miss pop's body has the quoted answer. An answer whose text isn't sent
   quotes as "—": leave it out of the pop. Rerun the yardstick's `miss` states: the longest answer must still fit.
4. **F7.** `names` also needs `view.phase === "board_intro" || view.phase === "tip_off"`, and the headline not to be the away line (export `AWAY`, or have `openerCards`' caller ask
   `waitingOnAway`). Test in `tests/components.crowd-sourced-layout.test.ts`: at 393 px high, `tipoff-checking` shows "Checking…".

**Done when:** the new tests pass, then `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, and `npm run crowd-sourced:screens` with every check fitting.

### CR1.2 — What fits, and taking over a turn

Done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_CR1.2_HANDOFF.md), which says where the work differs from the steps below. Opus 5.6 / medium.

1. **F2.** In `squeeze`, check `fits()` once more after the last step. `bottomOf` can't see the `list` step's damage, because `[data-area]` shrinks under rows that can't: also compare the end of the
   area's last in-flow row with the area's own height (skip `[data-callout]`, which is absolute and sticks out on purpose). If it doesn't fit, add the word `scroll` to `data-give` and set
   `data-scroll` on the frame; clear both at the start of every squeeze. `scroll` means: frame `overflow-y-auto` instead of `overflow-clip`, rows `min-h-full` instead of `h-full`, and the area
   doesn't shrink. It must never be set where everything fits (P2, P5). Don't pin `textZoom` in the phone shell instead: people who need large text would lose it.
   Yardstick: add 320×454 and 320×568 keyboard down, and `&zoom=1.3` / `&zoom=1.5` states at 360×640 (multiply every px `font-size` and `line-height` in `document.styleSheets`, then
   dispatch `resize`). There the rule is "all on screen, or reachable by scrolling, and nothing over the box". Note that a normal squeeze must be tested in a browser: jsdom has no layout.
2. **F3.** Put `group-data-[give~=name]/frame:hidden` on the round name `<p>` alone. The icons are `absolute` beside it, so without it they need a place: keep them where they are and give
   the question the `<p>`'s right padding on its first line, or move them to the scores row if that is what fits at 320×454. Yardstick: the three buttons are on screen in every
   keyboard-down state.
3. **F6.** Don't change the moment's key in the engine: `hearMoments` drops a moment heard more than 2.5 s after `phaseStartedAt`, and a hand-off keeps the old one, so a new key would play
   nothing. In `fx/plays.ts` add `tookOver(prev, game)`: `me.canSubmit`, same `view.moment` and same phase as `prev`, and `prev`'s `activeSeatId` (or `openers[me.team]` in a Tip-Off) was
   somebody else. In `useStageFx.ts`, when `fresh` is false and `tookOver` is true, play `withCallout(yourTurn(game), game)`. The next view of the same turn has the player as `prev`'s
   active seat, so it plays once. Tests: r2 leaves mid-turn and r3's phone plays `your_turn` with the pop once, however often the view arrives; nobody else's phone plays anything; a Steal
   and a Tip-Off play the sound and buzz without a pop. The TV reads the engine, which doesn't change.
4. **F8.** In `useFrame`, when `keyboard` is true and no text field has focus, start a 700 ms timer on each `apply`. If it ends with still no focus and the same height, set `tallest` to
   that height and `keyboard` to false, and pick again. Clear it on focus, on every `apply` and on unmount. 700 ms because iPhones keep the keyboard up for about 300 ms after the box goes.
   Listen to `focusout` too. Tests in `tests/components.crowd-sourced-layout.test.ts`: 780 → 500 px while focused, blur, wait: full layout; and a keyboard that closes normally never flashes the
   full layout at the short height.

**Done when:** as CR1.1, and typing on every keyboard-up size still fits.

## Phase 8 — Ship

Steps 1–3 and 5 done 2026-12-25: [handoff](crowd-sourced-phone-clarity-plan_PHASE_8_HANDOFF.md). Step 4 is Andrew's.

1. Merge `main`, full tests, lint, typecheck, yardstick. One PR, CI once, merge.
2. **/info shows the old game screen** (`public/info/crowd-sourced-v4.webp`, used in `components/info/infoContent.ts:62`). Retake it with
   `scripts/capture-info-shots.cjs --only crowd-sourced` (moment "Your turn, practice question") and save it as `crowd-sourced-v5.webp`: `/info` pictures are cached,
   so a new picture needs a new name. The wording there is frozen.
3. No native release: phone apps load the website. Tell Andrew if a store screenshot shows the old screen; changing those is his call.
4. **Andrew's check, no TV on:** one game, two phones, one of them his iPhone 16 in the app. Type on every turn; miss three times; steal once and fail
   to steal once; reach Closing Time. Can each player say what is happening at every moment without asking?
5. Move the lasting rules (P1–P7) into the owner plan's Standing rules, with the tests that pin them.
