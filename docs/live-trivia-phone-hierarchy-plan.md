# Live Trivia on the phone: always know where to look

**Status (2026-12-31):** Phase 9 (Ship) done: the redesign and all code-review fixes go live with this pull request: [handoff](live-trivia-phone-hierarchy-plan_PHASE_9_HANDOFF.md). CR1.10 is dropped. Left: Andrew's real game (Phase 9, step 6). CR-LT1 ([rewards-system-plan.md](rewards-system-plan.md)) is built, not live yet.

**Earlier:** Phase 1 done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_1_HANDOFF.md). Phase 2 done: Andrew's changes of 2026-12-30 are in the [mockup](https://claude.ai/artifact/DPPbg3JwaSmuwtvpQ82ADg) and in H21–H30 below: [handoff](live-trivia-phone-hierarchy-plan_PHASE_2_HANDOFF.md). Phase 3 (the rule fixes) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_3_HANDOFF.md). Phase 3.1 (one closest guess can no longer pay two players) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_3_1_HANDOFF.md). Phase 3.2 (a closest guess nobody was awake for is paid in the break) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_3_2_HANDOFF.md). Phase 3.3 (every number answer goes to the closest guess) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_3_3_HANDOFF.md). Phase 4 (top bar, question and answer screens) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_4_HANDOFF.md). Phase 5 (round break) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_5_HANDOFF.md). Phase 6 (before the game, and arriving in the middle) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_6_HANDOFF.md). Phase 7 (final screen, small messages, share buttons) done, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_7_HANDOFF.md). Phase 8 (CR1, the code review) done 2026-12-30: 25 findings, [handoff](live-trivia-phone-hierarchy-plan_PHASE_8_HANDOFF.md). CR1.1 and CR1.2 (the answers stay on the server) are **live since 2026-12-30** (PR #143): [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_1_CR1_2_HANDOFF.md). CR1.6 (a phone can't write its own trivia answers) is **live since 2026-12-31** (PR #144): [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_6_HANDOFF.md). CR1.7 (the same for Bingo and the other games) is **live since 2026-12-31** (PR #145): [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_7_HANDOFF.md). CR1.8 (Category Blitz back on the filtered leaderboards) and CR1.9 (its answers stay private during a round) are **live since 2026-12-31** (PR #148): [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_8_CR1_9_HANDOFF.md). CR1.3 (who gets paid) done 2026-12-31, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_3_HANDOFF.md). CR1.4 (the clock, refreshes and coming back) done 2026-12-31, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_4_HANDOFF.md). CR1.5 (ads and animations) done 2026-12-31, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_5_HANDOFF.md). CR1.11 (the site-wide pop-up stays off Live Trivia) done 2026-12-31, committed locally, not live: [handoff](live-trivia-phone-hierarchy-plan_PHASE_CR1_11_HANDOFF.md). CR1.10 dropped: Andrew said no on 2026-12-31 (H35). **Next: Phase 9 (ship). Nothing waits on Andrew before it.**
Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`, cut from `origin/main` at `509073bf`. Not pushed.

Read first: Standing rules in [live-trivia-pregame-and-display-cleanup-plan.md](live-trivia-pregame-and-display-cleanup-plan.md), and
[crowd-sourced-typing-plan.md](crowd-sourced-typing-plan.md) (why an iPhone can hide the answer box).

## For Andrew

**The goal:** one glance at the phone answers "what do I do now?", the way the Fire TV screens do.

**The cause.** Every screen is a stack of outlined boxes of about the same weight, so nothing stands out. The biggest thing on all of them is the title
"Live Trivia Showdown", which players already know.

What was measured by drawing the real screens at the size of your iPhone 16 ([pictures of today](live-trivia-phone-hierarchy-mockups/today-393.png)):

| Screen | Today | What it should say first |
|---|---|---|
| Join | 14 boxes, 96 words; a third of it is off the bottom | When the game starts |
| Lobby | 9 boxes, 102 words; the countdown is the second box down | When the game starts |
| Question | The category is a small grey line. With the keyboard up, the question and the answer box don't fit together | The question, then the clock |
| Answer | The category is gone | Right or wrong, then the answer |
| Round break | The countdown is a small number in the corner, the next category smaller still | When to come back, then the category |
| Final | 15 boxes, 94 words | Your place |

**Faults found on the way, all fixed by this plan:**

1. After the last round, anyone who opens or reloads the game sees **"Next round begins in 5:12"**. There is no next round.
2. With nothing scheduled it says **"Next Live Trivia Showdown in 00:00:00"** above a greyed-out Join button.
3. A game three days away shows **"73:59:59"**.
4. By round 3 the leaderboard is too wide, and the **totals are cut off**.
5. A sponsor ad opened during the break never closes by itself, so it can **cover the first question** of the next round.
6. **Leaving after you've answered still says "Forfeited"**, then "Wrong", until the phone catches up and shows the right result. The points are right: the server keeps
   the first answer. The phone's rule simply never checks whether you've answered.
7. **The closest guess can be told "Wrong".** While the server settles the winner it marks everyone wrong for a moment, then the winner right. A phone that asks in that moment
   shows "Wrong", and never takes the animation back. Found by reading the code; Phase 3 reproduces it before fixing it.
8. **Everyone else on that question is told nothing.** Their phone says "CLOSEST GUESS SCORING" until the next question.
9. **The last question of the game has no right-or-wrong animation.** A joke line took its place.
10. The rules say any number question goes to the closest guess. In fact only answers of 100 or more do: 91 of the 190 answers that begin with a number. The rule changes to match the words: Phase 3.3.

**Cost:** none. No new requests, no database change, no app store release (the apps load the website).

### Suggestions, for you to accept or drop in the mockup (Phase 2)

**All eight are approved as the mockup shows them** (S1: in the top row). Andrew, 2026-12-30: "For anything that I didn't comment on, keep it as it was shown in the mockup. That means I approve." The mockup's own list of choices is settled; nobody needs to fill it in.

| # | Suggestion | Why |
|---|---|---|
| **S1** | The category takes the title's place at the top of every screen, in large type | It's the best spot on the screen, and it's always there, keyboard up or not |
| **S2** | Under the break countdown: "Back by 8:42 PM" | Someone walking to the bar remembers a time, not a countdown |
| **S3** | The phone stays awake during the whole game, not only the break | iPhones can lock after 30 seconds without a touch, and a question lasts 60. A locked phone forfeits the question. Uses some battery |
| **S4** | The full-screen "Round 2: Science & Nature" at the start of a break lasts 3 seconds, not 8 | It hides the countdown just when people decide whether to get up |
| **S5** | The countdown stays visible above a sponsor ad, and the ad closes when the round starts | Fixes fault 5 and keeps the ad's time on screen |
| **S6** | The leaderboard shows place, name, this round and total. The round-by-round columns go | Fixes fault 4. Your own rounds are still on the final screen |
| **S7** | Venue Home's button says "Join game" on the day of a game and "Details" before that, not "Enter lobby" | There's no lobby any more (H22), and nothing to join on another day (H21) |
| **S8** | The Right / Wrong stamp shows for 2 seconds, not 5½ | It sits over the middle of the screen, where the correct answer is |

## Decisions

| # | Decision | Source |
|---|---|---|
| H1 | **Phone screens only.** Nothing in `components/venue-screen/`, `app/venue/[venueId]/screen/`, `app/tv*` or `native-tv/` changes | Andrew, 2026-12-30 |
| H2 | **Round break: the countdown is the biggest thing, the next category is under it, then the full top 10** | Andrew, 2026-12-30 |
| H3 | **The lobby exists only when no game is in play.** Then it says when the next game is. With nothing scheduled: no game is scheduled, check back regularly | Andrew, 2026-12-30 |
| H4 | **Before a game: two short screens, Join and Lobby, with the rules behind "How to play".** "I like cleaner" | Andrew, 2026-12-30 |
| H5 | **The phone stays awake in the break and buzzes at 1:00 and 0:10.** Only with the game open; no notification, no app release | Andrew, 2026-12-30 |
| H6 | **The joke lines ("emcee comments") are removed everywhere**, and so is the word "Emcee" | Andrew, 2026-12-30, twice |
| H7 | A game in play opens **straight into the game**, with no Join tap. A reload in mid-game no longer asks to join again | Andrew, 2026-12-30 (confirmed) |
| H8 | Who won a closest-guess question stays, in plain words: "Jess was closest: 1,450". The server's joke wording around it ("GREAT MINDS THINK ALIKE!") goes | Planner. It says who got the points |
| H9 | Except for H31, scoring, timing, prizes and the 1-second refresh don't change. Forfeits change only as in H12, H14 and H15. A sponsor ad may wait a few seconds for the break pop-up (H18) | Planner |
| H10 | H4 hides the rule about not switching apps, so the answer box carries it until the player's first answer: "Leave before answering and you forfeit the question." | Planner. It's the one rule that costs a question |
| H11 | Everything ships together, the fixes too: one push, one PR, one production build | Andrew, 2026-12-30 (offered "fixes first") |
| H12 | **A player who goes straight in counts as playing from their first tap in the answer box**, not from opening the page | Planner. Otherwise a peek would count towards a partner's minimum players for a weekly prize |
| H13 | **The game is called Live Trivia.** "Live Trivia Showdown" appears nowhere a player can see. Code names (`live_showdown`) stay | Andrew, 2026-12-30 |
| H14 | **Once an answer is in, the player may leave**: switch tabs, close the app or the browser. No forfeit, no "Wrong", then or on return | Andrew, 2026-12-30 |
| H15 | **The forfeit message fits where the player is.** App: "Question forfeited. Stay in the app until you've answered." Browser: "Question forfeited. Stay on this page until you've answered." | Andrew asked for an app version, or one message for all: "No closing the app, your browser, or changing tabs between questions." Planner's wording, because H14 *allows* leaving between questions. His to change in the mockup |
| H16 | **Winning on the closest guess gets its own reaction: "Closest guess!" with the points.** Never "Wrong", never plain "Right" unless it was exact | Andrew, 2026-12-30 |
| H17 | **Arriving during a question:** 45 or more of the 60 seconds left, they go in. Less, they wait for it to end, on a screen that says why and counts down | Andrew, 2026-12-30 |
| H18 | **Between rounds a pop-up animation says it's a good time to order another round or use the restroom** | Andrew, 2026-12-30 |
| H19 | **Someone already in the game never waits.** Coming back to a later question, however late, they can answer it | Andrew, 2026-12-30. He was told this leaves a way to look up a question seen on the TV, and chose it |
| H20 | Closing the app fully counts as leaving, the same as switching away. Today a full close escapes the forfeit | Planner. Follows from H15's message being true |
| H21 | **A game on another day has no Join button.** In its place: "See you then!" Join appears on the day of the game (`showCountdown` in `formatNextLiveTriviaWhen`) | Andrew, 2026-12-30 |
| H22 | **There is no "lobby".** After Join: "You're in, Andrew. Stay on this screen." The word appears nowhere a player can see | Andrew, 2026-12-30 |
| H23 | **"How to play" is these three lines, word for word:** "60 seconds to answer. 10 points each." "If the answer is a number, the player with the closest guess wins." "If you close the game before answering, you forfeit the question." The third also replaces H10's warning on the question. The second becomes true with H31 | Andrew, 2026-12-30 |
| H24 | **The keyboard opens by itself when a question appears**, so the player starts on the typing layout. The keyboard-down layout is for a player who closes it, or a phone that won't open it | Andrew, 2026-12-30. Tested: Phase 4, step 9 |
| H25 | **Except on a picture question.** The keyboard stays closed until the box is tapped, so the picture is seen large first. While typing, the words shrink (20 px down to 15) and the picture takes all the room left | Planner, from Andrew's worry about small pictures |
| H26 | **A closest-guess winner reads "Your guess was the closest!"** (was "Closest guess!"), on the answer and in the animation. Tied: the same, with "Tied with Jess" | Andrew, 2026-12-30. Replaces H16's words |
| H27 | **The final screen says "4th place"**, not "4th" | Andrew, 2026-12-30 |
| H28 | **The break opens with "Round 1 over", then "Up next: Round 2" and the category** | Andrew, 2026-12-30 |
| H29 | **Share buttons.** Won: "Take a victory selfie" and "Design a victory post". Otherwise: "Take a selfie" and "Design a post". Never "Use a design" | Andrew, 2026-12-30, for "Take a victory selfie" and dropping "Use a design". The "Design…" words are the planner's, which he asked for |
| H30 | The $100 question reads "Which founding father appears on the front of the one-hundred-dollar bill, even though he was never president?" It's made up for the mockup and the screen check, and isn't in the game's questions | Andrew, 2026-12-30 |
| H31 | **If the answer is a number, the closest guess wins, whatever the number.** The game's rule changes to match H23's second line, which stays word for word. Phase 3.3 | Andrew, 2026-12-30 (Q1, option B) |
| H32 | **"A number" means an amount, a year, an age, a score or a code:** 6, "Six", "12 yards", 1969, 007, jersey 42. Not a name with a number in it ("1984" the novel, "Twenty-One" the quiz show, "60 Minutes"), and not "19th", "1970s" or "3/4" | Planner, from H31 |
| H33 | **Nobody who would be right today becomes wrong.** Whatever the grading rules accept today for a number question still counts as exact: "six", "98" for 98.6°F, "46" where the key also accepts it | Planner, from H31 |
| H34 | **Everything in the mockup Andrew didn't comment on is approved as shown:** S1–S8, both forfeit messages (H15), the picture question's keyboard (H25), the "Design…" button words (H29) | Andrew, 2026-12-30 |
| H35 | **Near misses and "5m" stay as they are** (C33, C34): "26.9" still ties with "26.2" miles, and "98" is still right for 98.6°F. CR1.10 is dropped | Andrew, 2026-12-31: "leave it how it is" |

**Out of scope:** the TV, Speed Trivia, other games, Venue Home's card (except the name and S7), the tutorial card, questions and categories themselves.

## The rules every screen follows

1. **One thing is biggest.** The second is clearly smaller, the third smaller again. Nothing else competes.

| Moment | 1st | 2nd | 3rd | Everything else |
|---|---|---|---|---|
| Join (game today) | Countdown | Round 1 category | Join button | "How to play" link |
| Game on another day | Day and time | Round 1 category | "See you then!" | "How to play" link |
| Joined, waiting | Countdown | Round 1 category | "You're in" | "How to play" link |
| Nothing scheduled | "No game scheduled" | "Check back regularly." | – | – |
| Arrived mid-question | "You join in 0:32" | "Question 4 has already started. You'll play from question 5." | Category | – |
| Question | Question | Clock | Answer box and button | Category and question number, in the top bar |
| Answer | Right / Wrong / Closest guess, with points | The correct answer | "Next question 0:11" | Report |
| Round break | Countdown | Next category | Top 10, yours highlighted | "Round 1 of 3 done". The pop-up (H18) never covers the 1st or 2nd |
| Final | Your place and points | Top 3 | Share | Your rounds, invite, Back to venue |

2. **The same top bar everywhere:** Back, the category, "Question 4 of 15" (S1). One row, about 48 px.
3. **No box around content.** Only the answer box, buttons, and the player's own leaderboard row have an outline or a fill.
4. **One accent, cyan.** Green and red mean right and wrong. Amber and red on the clock mean time is short. Fuchsia and purple go.
5. **The question, the clock and the answer box always fit together**, keyboard up, on every size below.
6. **Fewest words** (project rule). No text under 12 px. Dark theme only: this page has no light version.

## Phases

| Phase | What | Model / effort | Why | Needs |
|---|---|---|---|---|
| **1** ✅ | The check; the iPhone keyboard; split the 2,084-line page | Opus 5.6 / high | iPhone keyboard behaviour is subtle, and the page holds joining, forfeits and submitting answers | Nothing |
| **2** ✅ | Mockup of every screen, for Andrew | Opus 5.6 / medium | The look decides everything after it | Nothing |
| **3** ✅ | The rule fixes: leaving after answering, closest guess, the forfeit message, the name, joke lines | Opus 5.6 / high | Touches the server code that pays points, and the forfeit rules | 1 |
| **3.1** ✅ | Pay the closest guess only once every answer is in (finding F1) | Opus 5.6 / high | One line, but it decides who is paid | 3 |
| **3.2** ✅ | Pay a closest guess nobody was awake for (finding F2) | Opus 5.6 / high | Pays points; must never pay twice | 3.1 |
| **3.3** ✅ | Every number answer goes to the closest guess (H31) | Opus 5.6 / high | Changes who is paid on about 100 questions | 3.2 |
| **4** ✅ | Top bar, question and answer screens | Opus 5.6 / medium | The core of the game under a keyboard; one mistake closes it mid-word | Nothing |
| **5** ✅ | Round break, pop-up, buzz, stay awake, sponsor ad | Opus 5.6 / medium | Must fire once per break and keep the ads working | 4 |
| **6** ✅ | Join, lobby, nothing scheduled, straight in, arriving mid-question | Opus 5.6 / high | Changes who counts as playing, which forfeits depend on | 3.3, 4 |
| **7** ✅ | Final screen, small messages | Sonnet 5.6 / medium | Well specified below | 5, 6 |
| **8** ✅ | CR1: code review; fixes become phases | Opus 5.6 / high | Last check on a live game | 1–7, with 3.1–3.3 |
| **CR1.1** ✅ | The server stops sending the answer early, and stops taking a player's word for who they are (C1, C2, C4). Own branch from `main`, shipped with CR1.2 | Opus 5.6 / high | Live security hole, sign-in code | Andrew's OK |
| **CR1.2** ✅ | Migration: the public key can no longer read `trivia_questions`, nor a signed-in phone each game's list (C3, C26) | Opus 5.6 / high | Migration on production | Andrew's OK; ships with CR1.1 |
| **CR1.3** ✅ | Points: wrong exact guesses, late answers, lost points, big games (C5–C11) | Opus 5.6 / high | Decides who is paid | Andrew's OK (given 2026-12-31) |
| **CR1.4** ✅ | The phone's clock, refreshes and coming back (C12–C14, C20, C35) | Opus 5.6 / high | Forfeits and typing depend on it | Andrew's OK (given 2026-12-31) |
| **CR1.5** ✅ | Ads and animations (C15–C19, C21–C23) | Sonnet 5.6 / medium | Small, well specified, one test each | Andrew's OK (given 2026-12-31) |
| **CR1.6** ✅ | Migration: a phone can no longer write its own Live Trivia score (C27) | Opus 5.6 / high | Live hole, migration on production, prizes | Andrew's OK (given 2026-12-31) |
| **CR1.7** ✅ | Migration: the same for Bingo, Category Blitz, Fantasy, Predictions, old prizes, challenges and notifications (C28) | Opus 5.6 / high | Live hole, migration on production, points | Andrew's OK (given 2026-12-31) |
| **CR1.8** ✅ | Weekly, monthly and Category Blitz leaderboards count Category Blitz again (C29) | Sonnet 5.6 / medium | One table name and its tests, but it changes the standings people see | Andrew's OK (given 2026-12-31) |
| **CR1.9** ✅ | Migration: a phone can no longer read other players' Category Blitz answers (C30) | Opus 5.6 / high | Live fairness hole, migration on production | Andrew's OK (given 2026-12-31) |
| ~~CR1.10~~ dropped | A near miss no longer ties with the exact answer when the answer has a decimal; "5m" is five million (C33, C34) | Opus 5.6 / medium | Two small rules with tests, but they decide who is paid | None: Andrew said no on 2026-12-31 (H35) |
| **CR1.11** ✅ | The site-wide pop-up stays off the Live Trivia page (C36) | Sonnet 5.6 / medium | One component and its tests, but it decides which ads players see | Andrew's OK (given 2026-12-31) |
| **9** ✅ | Ship; Andrew's real game | Sonnet 5.6 / medium | Usual steps | CR1.9 live, and any other CR1.x he OKs |

Commit after each phase locally. Push once, in Phase 9. Each phase ends with `docs/live-trivia-phone-hierarchy-plan_PHASE_<N>_HANDOFF.md`.

---

## How it works today

Since Phase 1, `app/trivia/live/page.tsx` keeps the state, refreshing, submitting, forfeits and overlays. Each screen is a file in `components/live-trivia/`. `lib/liveTriviaPhoneScreen.ts` picks one; the
first line that holds wins:

| Screen | When | File |
|---|---|---|
| Loading | A game is on, and the phone hasn't settled how this player came in | The page |
| Final | Has played, and the game is over or in its final results | `FinalScreen.tsx` |
| None, later, join, joined | No game on: nothing scheduled, another day, today, today and they tapped Join | `BeforeGameScreen.tsx` |
| Late | `answering`, and they are new with less than 45 s left | `LateScreen.tsx` |
| Question | `answering` | `QuestionScreen.tsx` |
| Answer | `rest_warning` | `AnswerScreen.tsx` |
| Round break | Anything else. Fault 1: also the final results, for someone who hasn't played | `RoundBreakScreen.tsx` |

Line numbers below and in the later phases are the old page's, at `509073bf` (`git show 509073bf:app/trivia/live/page.tsx`). The Phase 1 handoff says where each part is now.

Over them: `RoundStartCountdownOverlay` (last 10 s before the game and of a break), the "How to play" sheet (`HowToPlay.tsx`), the `LIVE_TRIVIA_*` animations, the sponsor ad, the forfeit notice, the report sheet.

- **Timing:** 60 s to answer, 15 s for the answer, 15 questions a round, 8 min 45 s break (`lib/liveTriviaShared.ts`). The last round's break is the final results.
- **The server already sends everything needed:** `currentRoundCategory`, `upcomingRoundCategory`, `upcomingRoundNumber`, `nextSchedule.firstRoundCategory`. A category can be null: then the bar says "Live Trivia".
- **Refresh:** 1 s during a game, and from 10 s before it starts; 15 s otherwise.

### Why faults 6–9 happen (line numbers at `509073bf`)

- **6, forfeit after answering.** `forfeitEligibleRef` (page, 923–933) checks everything except `submittedKey`. After 5 s hidden, `triggerForfeit` sends `__FORFEIT__`. The server finds the first answer and
  keeps it (`alreadySubmitted`), but `submit` (890–892) writes `isCorrect: false, forfeited: true` on the phone. That is the "Forfeited" notice, then `LIVE_TRIVIA_WRONG`. The next refresh brings the true result.
- **7, "Wrong" for the closest guess.** `settleClosestGuessQuestion` (`lib/liveShowdownEngine.ts`, 1351) runs on **every** refresh of **every** phone and the TV. Any of them that read the answers before the
  winner was marked sets `is_correct = false` on all rows, then `true` on the winners. Another phone's `loadViewerResult` (1307) can read between the two: points 10, `is_correct` false, so
  `pendingClosestGuess` is false and the phone shows "wrong". `correctWrongFiredForKeyRef` then stops the right animation from ever playing.
- **8.** `loadViewerResult` calls a loser "pending" for good: 0 points and not correct is also what losing looks like.
- **9.** `nextCommentEvent` returns `game_final_question` in place of `answer_correct` / `answer_incorrect`, and only those two play an animation.

### Traps

- **iPhones freeze a hidden page.** The 5-second forfeit timer may fire on return, before or after the page learns it's visible again. Don't count time away with a timer (Phase 3).
- `submit` returns the **first** answer's result when the player has already answered, whatever was sent.
- `AnimationOverlay` ignores taps (`pointer-events-none`), so anything that can be closed by a tap can't be a `triggerAnimation`.
- "+10" is written into the page and the animation, but a challenge can pay more. `pointsAwarded` is in the answers already.

- **The joke lines drive the animations.** `nextCommentEvent` (1001) and the effect after it (1083) also fire `LIVE_TRIVIA_CORRECT`, `_WRONG` and `_STREAK`, and those carry the
  buzz (`lib/nativeHaptics.ts`). Remove the words, keep the events. Test it.
- **`emceeAnnouncement` is who won a closest-guess question** (H8), wrapped in joke wording. The TV doesn't use it. `lib/liveShowdownEmcee.ts`, which is jokes, is imported nowhere.
- `LiveTriviaRoundBreakAnimation` finds the player's row with `tr[class*="bg-fuchsia-950"]`. Changing that row's colour or tag silently kills the highlight. Give the row a `data-` attribute.
- **Tests read the page's source**, so moved code must stay visible to them or they must follow it: `tests/share-win-button.test.ts` (two `StoryShareLauncher`, both `key="share"`: an open sheet
  must survive the final screen's layout change), `tests/components.report-question-sheet.test.ts`, `tests/native-back-review-fixes.test.ts`, `tests/native-share-haptics-contract.test.ts`.
- The report sheet's state lives in the page on purpose: the next question must not close it.
- `document.hasFocus()` and the refs around forfeits (lines 899–985) are deliberate. Move them whole; don't tidy them.
- Inside a game use `text-caption` / `text-footnote`, never `text-xs` / `text-sm` (they are inflated there). Tailwind only, no inline styles: today's page breaks this in several places.

---

## The yardstick

```
npm run live-trivia:screens      # every state, every size, keyboard down and up: 546 checks
npm run live-trivia:iphone       # the real iPhone keyboard, and leaving for 20 seconds, in the simulator: 14 screens, about 5 minutes. Needs Xcode
```

Both start their own `next dev` in this worktree, which has no `.env.local`. Add `-- --shots <dir>` for pictures, `-- --only <state>` for one state, `-- --url http://localhost:<port>` for a server you
started (never Andrew's :3000). `live-trivia:iphone -- --box` asks only for what Phase 1 gives: the box, the button and the clock.

**After Phase 1:** 7 of 347 checks pass and no state passes at every size, as expected: the screens still look the same. Each later phase makes its own states pass.

The worktree's `node_modules` is a copy (`cp -cR` from the main checkout): Turbopack refuses a link.

**Before Phase 1, px off the bottom:**

| State | iPhone 16 in the app (393×793, typing 393×424) | iPhone SE in the browser (375×553, typing 375×290) |
|---|---|---|
| Join | 388 | 545 |
| Lobby | 242 | 410 |
| Question, keyboard down | 0 | 0 |
| Question, typing | 133 | 228 |
| Long closest-guess question, typing | 217 | 306 |
| Round break | 33 | 219 |
| Final | 295 | 498 |

**Target:** 0 for all but the break and the final screen. There the first and second thing never scroll away; only the list under them may.

**Sizes to cover from Phase 1 on:** the list in [crowd-sourced-phone-clarity-plan.md](crowd-sourced-phone-clarity-plan.md#the-yardstick-every-phase-is-measured-with-it), plus 350 and 289 px wide.

## Phase 1 — The check, the keyboard, the split

1. **Make the yardstick fail.** Turn the draft into a check with exit code 1: anything clipped; the question, clock, answer box or button not fully on screen; two of them overlapping; text under 12 px;
   the category missing on question, answer and break; the biggest text not the "1st" in the table above. Expect it to fail on today's code. It opens its own `next dev`, as
   `scripts/crowd-sourced-screens.cjs` does. Add `npm run live-trivia:screens`. Add states: picture question, answer locked, closest guess pending, no answer, a 16-letter name,
   the longest live question, the longest category, category null, ad open, arrived mid-question, forfeited, closest guess won / tied / lost, `ReadyPrompt`, `RoundStartCountdownOverlay`.
2. **Real iPhone.** Whether the answer box can be seen while typing is **not known**: it hid in Crowd Sourced, and this page has both ingredients. `minHeight: "100dvh"`
   (line 1267) keeps the page full height when the keyboard opens, and `.tp-app-shell` adds 5.75rem under it. Extend `scripts/crowd-sourced-iphone.cjs` and `scripts/ios-typing-check/` to take a
   Live Trivia page (types with the real keyboard, reads the words off a picture). **Don't trust DOM measurements for this.** Record the result before changing anything.
3. **Fix the frame.** Follow the visible area, as `components/crowd-sourced/useGameFrame.ts` does (move its generic part to `lib/`, don't copy it). The page never scrolls behind the keyboard. If
   the wrapper clips it, use the portal (`GameLayer.tsx`) and keep `VenueAccessOverlay` winning.
4. **Split the page, changing nothing on screen.** The page keeps state, polling, submitting, forfeits and overlays; each screen moves to `components/live-trivia/`: `JoinScreen`, `LobbyScreen`,
   `QuestionScreen`, `AnswerScreen`, `RoundBreakScreen`, `FinalScreen`. The choice above becomes one pure function, `lib/liveTriviaPhoneScreen.ts`, with a test per row. Delete the spectating screen and its state (Phase 6 adds H17's in its place).
5. Prove the split: every yardstick picture before and after is the same.

**Done when:** the iPhone check passes; pictures match except the keyboard states; tests, lint, typecheck pass.

**Result (2026-12-30).** iPhone, before: the page slid about 80 px too far and hid the top of the question; on the longest question the box was cut in half and Submit was gone. After: the box, the button and the clock are visible on
all 6 screens (`--box`). The whole question isn't yet, and the page still scrolls inside its frame when dragged: Phase 4's layout fixes both, and is measured without `--box`. Keyboard-down pictures are identical.

## Phase 2 — Mockup

One HTML page in `docs/live-trivia-phone-hierarchy-mockups/`, published as a private artifact. **Today beside new** for each screen, at 393×793, typing at 393×424, and 375×553. Real words, a real question.

- Every row of the hierarchy table, plus: "How to play" open, a picture question, a long question, the ad over a break.
- Join in all three forms: starts today (countdown), another day ("Thursday · 8:00 PM"), nothing scheduled.
- The pop-up (H18), **moving**, over a real break screen, so he can judge the timing. "Good time to order another round or use the restroom."
- "Closest guess!" won, tied and lost; the forfeit message in the app and in a browser (H15), with his own wording beside it.
- S1–S8, each with keep / drop. S1 in two strengths: category as the bar's title, and as a large line under it.
- Andrew's answers become decisions here.

Wording to propose, his to change: **"No game scheduled. Check back regularly."**; "How to play": "60 seconds to answer. 10 points each. Some number questions go to the closest guess. Leave before answering and you forfeit the question. Once you've answered, you're free to go until the next one."

**Done when:** Andrew has approved it. Phases 4–7 follow the mockup where it differs from this page.

**Result (2026-12-30).** He sent changes, not a list of keeps and drops. All are in the mockup and in H21–H30, which win over older wording anywhere in this plan. The same day he approved everything else as shown (H34) and answered Q1 (H31).

## Phase 3 — The rule fixes

No new look: today's screens with the right words and the right behaviour. Write each failing test first.

**A. Leaving (H14, H15, H19, H20, fault 6).** Put the rules in one pure file, `lib/liveTriviaPresence.ts`, with a test per row. The page only calls it.

| The player leaves, then comes back | Result |
|---|---|
| Answered, or the answer was still sending | Nothing. The box still says "Locked in" |
| Not answered, away 5 s or less | Carries on |
| Not answered, away longer, same question still on | Forfeited |
| Not answered, now a later question | The old question is forfeited; they can answer this one (H19) |
| Left during the answer or a break | Nothing |

1. **Measure by the clock.** On hide, store the time and the question; on return, compare. Keep the 5-second timer as well, for browsers that keep running, but it too must ask the pure function. Listen to `pagehide`
   as well as `visibilitychange`. For a reload, "away" ends when the new page **starts** loading (`performance.timeOrigin`), so slow Wi-Fi can't forfeit anyone.
2. **Remember across a full close**, in `localStorage`, keyed by player, `scheduleId` and `occurrenceDate`: in this game (for H17 and H19), the question being answered and when they left, and the last question
   answered with the text. Clear it when another game starts. A reopened app then shows "Locked in", not an empty box. No extra server read.
3. **An answer still sending counts as answered.** Today a forfeit can overtake a slow answer and be saved in its place. If sending fails, no forfeit: the text stays in the box with "Didn't send. Try again."
4. A late forfeit (the later-question row) is shown nowhere and sent nowhere: the server accepts only the current question, so **sending it would forfeit the wrong one**.
   Check the key again at the moment of sending: `submitLiveShowdownAnswer` ignores the question number the phone sends and writes to whichever is on now.
5. `alreadySubmitted` on a forfeit never overwrites the phone's result. On a normal answer it locks the box with the stored text.
6. On return, refresh at once instead of waiting for the next second.
7. The message (H15) uses `useIsNativeApp()`. One sentence, once: today the box repeats its own title.

**B. Closest guess (H16, H8, faults 7–9).** Server: `lib/liveShowdownEngine.ts`. Who wins, ties and points must not change.

1. Reproduce first: a test that interleaves two refreshes and gets `isCorrect: false` for the winner.
2. In `settleClosestGuessQuestion`, stop clearing everyone. Set `is_correct = false` only on rows that are true and aren't winners. A winner is never false, even for a moment.
3. Return the outcome as data in place of the joke text, and work out the viewer's result from **that same list**, not from a second read. New optional field on `viewerResult`:
   `closestGuess: { outcome: "exact" | "closest" | "not_closest", tied: boolean, winners: string[], winningGuess: string }`. Names only, never user ids. Someone who didn't answer still gets the winners' names.
   Remove `emceeAnnouncement` and `buildClosestGuessAnnouncement` once nothing reads them (`tests/` fixtures name the field).
4. No new database reads and no migration.
5. The phone:

| Outcome | Words | Reaction |
|---|---|---|
| Exact | "Right", points | As any right answer |
| Closest, not exact | **"Closest guess!"**, points, "You said 1,450" | New `LIVE_TRIVIA_CLOSEST`: a celebration in the accent colour, `success` buzz |
| Tied for closest | The same, with "Tied with Jess" | The same |
| Not closest | "Not the closest", "Jess was closest: 1,450", or "Jess got it exactly" | No red stamp |
| Not settled yet | "Checking guesses…" | None. Never show a result early and correct it |

6. Closest beats the streak animation. The last question of the game gets the normal animation (fault 9). Points shown are `pointsAwarded`, not a written-in 10.

**C. Joke lines (H6).** Delete the words and the box, `lib/liveShowdownComments.ts`'s lists, and `lib/liveShowdownEmcee.ts` (unused). Keep the events that play the animations (see Traps), as a pure function with a test per event.

**D. The name (H13).** Page lines 1146, 1273, 1288, 1373, 1533 and `components/venue/VenueGamesPanel.tsx:206`. The two fallbacks that could print a schedule's own title say "Live Trivia" instead. `submit` prints the server's error
as it is, and several say "Live Showdown": show players a plain sentence instead ("Time's up." when the question has ended, "Didn't send. Try again." otherwise). Add a test that no player screen contains "Showdown" as words.
`venueHubShared.tsx:253` *reads* the word in old titles: leave it.

**Done when:** every row above has a test; tests, lint and typecheck pass; the TV code is untouched; and in the iPhone simulator, in the app and in Safari: answer, leave for 20 seconds, return, and see no "Forfeited" and no "Wrong".

**Result (2026-12-30).** All of it holds, in the app's web view and in Safari, and leaving **without** answering still forfeits there. "Wrong" for the winner was reproduced first, by letting refreshes overtake each other, and doesn't
happen in 150 random orders now. The screen check passes 12 of 347 (7 before): the forfeit screen passes at every size, the rest needs Phases 4–7. Found on the way: F1, Phase 3.1.

## Phase 3.1 — Pay the closest guess once every answer is in

Andrew asked for it on 2026-12-30.

| # | Finding | Where | Kind | Severity | What happens | Fix |
|---|---|---|---|---|---|---|
| F1 | Two players are paid for one closest guess | `settleClosestGuessQuestion`, `lib/liveShowdownEngine.ts` | Pre-existing, live | Medium: wrong points, rare | Sam guesses 900, Jess sends 1,450 in the last second. The first refresh after time runs out pays Sam 10. Jess's answer is saved a moment later and the next refresh pays her 10 too. Sam keeps his. Reproduced in a test on 2026-12-30 | Don't pay in the first 2 seconds of the answer |

1. Phase 3 already shows nobody a result in those 2 seconds (`CLOSEST_GUESS_HOLD_MS`). In `settleClosestGuessQuestion`, when `isHeld`, return the pending result **before** the loop that claims the points.
   The first refresh after 2 seconds, from any phone or the TV, pays as today. The break also settles question 15, so nothing is left unpaid.
2. Test first, in `tests/lib.live-showdown-closest-guess.test.ts`: refresh at 60.1 s with Sam's 900, add Jess's 1,450, refresh at 62.1 s. Today both have 110 points; after, Sam 100 and Jess 110.
3. The test "nothing is said in the first two seconds" must also find nobody paid at 60.5 s.
4. Cost: none. Points already paid in past games are not touched.

**Result (2026-12-30).** Done as written. Both tests failed first (110 and 110), and pass now. Step 1's "nothing is left unpaid" is true only for question 15: F2, Phase 3.2.

## Phase 3.2 — Pay a closest guess nobody was awake for

Andrew asked for it on 2026-12-30.

| # | Finding | Where | Kind | Severity | What happens | Fix |
|---|---|---|---|---|---|---|
| F2 | A closest guess is never paid | `getLiveShowdownState`, `lib/liveShowdownEngine.ts` | Pre-existing, live. Phase 3 makes it likelier, and 3.1 slightly (13 seconds to pay in, was 15) | Medium: missing points, rare | Payment happens only when a phone or TV refreshes during that question's own answer. In a bar with no TV display open, everyone answers and locks their phone, which Phase 3 allows. Nobody refreshes, the next question starts, and the 10 points are never paid. Reproduced in a throwaway test on 2026-12-30: refreshes at 80 s, 140 s and in the break leave Jess on 100 | In the break, settle the round's closest-guess questions that were missed |

1. Test first, in `tests/lib.live-showdown-closest-guess.test.ts`: Jess answers question 1, nobody refreshes from 60 to 75 s, one refresh in the break. Today she has 100; after, 110. The file's `game()` seeds one question: add a way to seed more.
2. In the `mid_game_break` branch, before `loadGameLeaderboard` so the top 10 is right, settle questions 1–14 of the round just played. Reuse `settleClosestGuessQuestion` with an empty viewer.
3. **Skip a question if any of its rows that isn't a winner has points.** It was settled already, and paying again would bring F1 back. Tied winners not yet paid still are. Claiming by `points_awarded = 0` keeps each row paid once.
4. **Cost.** Breaks refresh every second per phone, so don't do this on every refresh. Read the round's 14 questions and its answers in one query each, once per round per server instance (a guard like `lazySeedInFlight`,
   cleared on failure). That is a few reads per round. Then only the missed questions cost more.
5. Tests: a round already settled pays nobody again; refreshes overtaking each other in the break pay once; a missed tie pays both; the board shown in the same refresh has the points.
6. Not covered: a game where nobody looks for the whole break. Points missed in past games aren't paid back.

**Result (2026-12-30).** Done as written, in `settleMissedClosestGuesses`. The new tests failed first (Jess on 100) and pass now. They also proved F3, fixed here because paying in the break makes it likelier:

| # | Finding | Where | Kind | Severity | What happened | Fix |
|---|---|---|---|---|---|---|
| F3 | Two payments to one player at the same moment lose one | `awardTriviaPointsForLiveShowdown`, `lib/liveShowdownEngine.ts` | Pre-existing, live | Medium: missing points, rare | Two servers each read 100 and write 110; the player was owed 120. Reproduced with two copies of the engine in a test | The write happens only if the total is still the one that was read; if not, read again and retry |

## Phase 3.3 — Every number answer goes to the closest guess

Andrew asked for it on 2026-12-30 (H31–H33). It ships with everything else in Phase 9, so the new rule and "How to play" (Phase 6) go live together.

**What changes for players.** "How many wives did Henry VIII have?" Today only 6 is right. After: anyone with 6 gets the points, as now. If nobody has 6, the nearest guess gets them, and 5 and 7 tie. As with years today, someone playing alone wins every number question with any number.

**Which questions** (`data/live-trivia/categories/`, 4,117 questions, counted 2026-12-30):

| Answers | How many | Today | After |
|---|---|---|---|
| Digits, 100 or more, and "753 BC" | 91 | Closest | Closest, except the three "1984" below |
| Digits under 100 | 70 | Exact | Closest |
| In words ("Six", "Twenty-seven") | 16 | Exact | Closest |
| With a unit: 12 yards, 23 pairs, 2 points, 120 yards, 18 inches, 26.2 miles, 10km, 10 minutes, 15 minutes, 98.6°F, 0 K, $4.56 million, "Four years" | 13 | Exact | Closest |
| Names (H32), by slug: `it-was-a-bright-cold-day`, `1984-classic`, `1984-truth-is-what-state-says`, `quiz-show-scandals-1950s-show-name`, `eminem-lose-yourself-movie` (8 Mile), `first-tv-network-news-magazine` (60 Minutes) | 6 | The three "1984" go to the closest guess: "1983" can win, "Nineteen Eighty-Four" can't | Graded like any other answer |

That makes 187 closest-guess questions, was 91. Still graded as words: 19th, 6th, "18th Amendment", 1970s, 3/4, 4D, 76ers, 49ers, "1972 Dolphins", "2 Point Conversion".

**Where it's decided.** `parseLargePureNumberAnswer` (`lib/liveShowdownClosestGuess.ts:66`) is the only test, and six places call it. They must all agree, or a question is graded one way and paid another:

| Caller | Uses it for |
|---|---|
| `mapQuestionInternal`, `lib/liveShowdownEngine.ts:964` | `isClosestGuess`: the phone's label, who settles, and Phase 3.2's check in the break |
| `settleClosestGuessQuestion`, `lib/liveShowdownEngine.ts:1394` | Who is paid |
| `getCorrectAnswerForScheduleSlot`, `lib/liveShowdownSubmission.ts:241` | Whether an answer is graded when it's sent |
| `liveJudgeable`, `lib/liveTriviaAiJudge.ts:61` | Never asks the AI judge about these |
| `isClosestGuess`, `lib/liveTriviaAnswerAudit.ts:66` | Never adds accepted answers to these |
| `isLiveTriviaSeedAnswerAllowed`, `lib/liveTriviaCategoryGate.ts:31` | Which questions can fill a round. This must not change |

**Steps**

1. **Tests first**, in `tests/lib.live-showdown-closest-guess.test.ts`; its `game()` already takes any answer, but needs accepted answers and a slug added. Failing today: answer 6, Jess 5, Sam 9, and Jess is paid; answer "Six" and answer "12 yards", the same. Also: "six" typed for answer 6 is still exact, and "Nineteen Eighty-Four" is right for the novel.
2. **One function decides**, in `lib/liveShowdownClosestGuess.ts`: given the question's slug and official answer, the number, or null. It replaces `parseLargePureNumberAnswer` in every caller above, and the old name goes. It accepts digits (commas, decimals, `$`), numbers in words, "million", "billion", BC / BCE / AD / CE, and the units in the table, and only when **nothing else** is in the answer.
   The six names are a list of slugs beside it: "60 Minutes" and "8 Mile" look exactly like amounts. `LiveJudgeItem` and the settle function don't carry the slug today, so pass it through. No database column, no change to the question files.
3. **Guesses in words mostly work already, by a side door.** `extractNumericValue` sees only digits, but `computeClosestGuessWinners` then tries the saved `normalized_answer`, where "six" is 6 and "one hundred" is 100 (checked 2026-12-30). Keep that fallback and pin it with a test. Wrong today: "one hundred twenty" reads as 100, "nineteen eighty-four" as 19, and ".5" as 5. Fix those in `lib/liveShowdownClosestGuess.ts`, because "120 yards" joins.
   Don't change `normalizeSpelledNumbersToDigits` (`lib/text/answerMatching.ts`): Crowd Sourced shares it. `__FORFEIT__` must stay "no number". Don't read "k" or "m" as thousand or million: "10k" and "100m" are races.
4. **Exact comes first (H33).** A guess is exact when its number equals the answer's, or when `gradeWriteInAnswer` accepts it for the official answer or any accepted one (`options`). If anyone is exact, only they win. Otherwise the smallest distance from the **official** answer wins; ties all win, as today.
   Compare the text for accepted answers, not their numbers: "12 pairs" is accepted for 24 ribs, "11 meters" for 12 yards, "46" for 23 pairs, "23" for 24 perfect games.
   `computeClosestGuessWinners` gets the accepted answers from both of its callers: the settle function and the check in the break.
5. **Nothing else about paying changes:** the 2-second hold (F1), the check in the break (F2), the safe write (F3), 10 points, each row paid once.
6. **What the phone does differently, with no code:** these questions show the "Closest Guess" label, say "Checking guesses…" for the first 2 seconds of the answer, and use Phase 3's outcomes. An exact answer still says "Right". The last lines on Join and in the lobby ("Some number questions…") stay until Phase 6 replaces them.
7. **A test over the real question files:** the counts above, the six names, and the words-only list. Plus a guard for new questions: an answer that is only a number, in a question without "how many", "how old", "what year", "number" and the like, fails until someone says whether it's an amount or a name.
8. Before finishing, run the new function over the live questions in the database, read only: they can differ from the files. List any that change and aren't in the table.

**Cost:** no migration, no new scheduled job. A closest-guess question costs one more small read per phone refresh during its 15-second answer. About 1 question in 40 joins them, so about one more in a 45-question game. The AI judge is asked slightly less.

**Not covered:** a guess only the AI judge would have accepted, such as "half a dozen", now loses unless it holds a number. A two-digit year ("69" for 1969) is far off, as today. Past games aren't rescored.

**Done when:** every caller uses the one function; the new tests fail before and pass after; Phase 3–3.2's tests still pass, including the 150 random orders; no TV file changes (H1); `npm run test`, lint and typecheck pass; and the handoff lists the questions that changed.

**Result (2026-12-30).** Done as written: `closestGuessNumber` in `lib/liveShowdownClosestGuess.ts` decides, everywhere. 187 closest-guess questions, was 91; the lists above match the files, and the files match every active question in the database.
28 of the 29 new payment and sending tests fail on the old code, and all pass now. Three things the steps didn't say:

- Decimals joined, so distances are rounded: 98.5 and 98.7 now tie for 98.6, which plain subtraction doesn't give.
- A unit alone ("yards" for "12 yards") isn't exact, though the grading rules let it through to the AI judge today.
- `isLiveTriviaSeedAnswerAllowed` no longer asks about numbers: any answer the old test let in was already two words or fewer, so nothing changes there.

## Phase 4 — Top bar, question, answer

1. **`TopBar.tsx`**, on all six screens: `ExitBackButton`, category, and at the right "4 of 15" (questions) or nothing. The category never ends in "…": two lines or a smaller size. The h1 title goes.
2. **Question, keyboard down:** question 28–32 px, dropping by length and never cut. The clock is a number of at least 40 px with its bar. Then the box and the button.
3. **Typing:** Back, category and clock in one row; question; box and button side by side. "Closest guess wins" is one short line. A picture question shrinks its words, not its picture (H25). A tap on the picture does nothing: pictures are never clickable (`QuestionImage.tsx`).
4. **Never remount the `<input>`** between the two layouts, or the keyboard closes. Keep the tree, reorder with `order-*`, and test that it is the same element.
5. Clock colour starts at 8 s and 4 s today; the TV uses 10 and 5. Match the TV's timing, in the phone's own code (H1).
6. **Answer:** "Right" with "+10 points", or "Wrong"; the correct answer large; then "Next question 0:11", small. "No answer" and Phase 3's closest-guess outcomes follow the same shape. The category stays in the bar.
   The stamp animation is short enough, or high enough, that the correct answer can be read (S8).
7. After an answer is locked: the box shows it with "Locked in", and under it, once a game, "You can leave until the next question." (H14).
8. H23's third line under the box until the first answer of the game. It shows while typing too: with the keyboard opening by itself, nobody would see it otherwise.
9. **The keyboard opens by itself (H24), except on a picture question (H25).** The page already asks for it and it never works: the effect on `activeKey` (`app/trivia/live/page.tsx`, "Auto-focus the answer input") runs one frame after
   the question arrives, but `<AnimatePresence mode="wait">` first plays the old screen out, so `answerInputRef.current` is still null. Focus when the box **mounts** instead, with `preventScroll`. Keep the guard for an open report sheet, and the refocus when it closes.
   - Tested 2026-12-30 on the real page in the iOS 27 simulator. Today: no keyboard on either of two questions. With the focus sent when the box appears: it opened on both, in a web view and in Safari, with no tap on the box.
   - The player must have touched the page once since it loaded; any tap counts, even 20 seconds before. A page opened or reloaded and never touched stays closed in the app's web view. That's the keyboard-down layout, and one tap fixes it.
   - **Not tested:** older iOS versions (only 27 is installed) and Android. Check Android in the `hightop_api36` emulator in this phase, not in Phase 9.
   - Focus the page gives doesn't count as playing (H12): the first typed letter or tap does.
   - `scripts/ios-typing-check/UITests/T.swift` taps the box. Add a state that doesn't, and fails if the keyboard is down.
   - Give the box `autoComplete="off" autoCorrect="off" spellCheck={false}`, as `components/crowd-sourced/AnswerBox.tsx` does, so the phone can't change an answer.
10. **"Your guess was the closest!" (H26):** `AnswerScreen.tsx:14`, `components/animations/LiveTriviaClosestAnimation.tsx:56` and `tests/components.live-trivia-leaving.test.ts:283–292`.

**Done when:** the yardstick and the iPhone check pass for these states.

**Result (2026-12-30):** all 18 question and answer states pass at every size; the iPhone check passes 14 of 14. In Android's Chrome the keyboard opens by itself too. Not checked: a real phone, the Android app, older iOS.

## Phase 5 — Round break

1. **Pinned at the top:** "Round 2 starts in", the countdown at 88 px or more, "Back by 8:42 PM" (S2), the category at 28 px or more. The top 10 scrolls under it on small phones. No "Break", no tabs, no divider, no closest-guess line.
2. **The countdown runs on the phone.** Today it only moves when a refresh arrives, so weak Wi-Fi freezes it. Work out the end time from each refresh and tick locally; ignore corrections under 2 s. "Back by"
   rounds **down** to the minute and must not flicker between two.
3. **Leaderboard (S6):** place, name, this round, total. Your row is highlighted; outside the top 10 it's a last row. Up and down arrows stay.
4. **Buzz (H5):** `haptic("warning")` when the countdown passes 60 and 10. Once each per break (`scheduleId:round`), never on a reload past the mark, never in the final results.
   Passing means going from above to at or below: refreshes can skip a number. Browsers on iPhone have no vibration; that's accepted.
5. **Awake:** `useKeepScreenAwake(enabled)`, in the break, or for the whole game if S3 is approved; never in the lobby or on the final screen. It falls back to a tiny silent video meant for TVs: check on a
   real iPhone that this doesn't stop a player's music. If it does, use only the screen lock, as `LiveCouponFrame.tsx` does.
6. **Category announcement (S4, H28):** "Round 1 over", 2 s, then "Up next: Round 2" and the category, 3 s. The next-round overlay for the last 10 s stays: it's already the right hierarchy. Recolour both to the accent.
7. **The pop-up (H18):** "Good time to order another round or use the restroom."
   - It slides up from the bottom, over the leaderboard only. **It never covers the countdown, "Back by" or the category.** A small drawn glass and door icon, one gentle movement, no loop. Reduce Motion: a fade.
   - It stays 6 seconds and leaves by itself; a tap closes it. No buzz: buzzing means "come back" (H5).
   - Once per break per phone (`scheduleId:round`, remembered across a reload), only with 3 minutes or more left, and never in the final results.
   - **One thing at a time, in this order:** "Round 1 over", "Up next: Round 2" (S4), the pop-up, then the sponsor ad. The ad's delay is the partner's setting (10 s by default, 0–300): if the ad is due while the
     pop-up is up, it waits for it. If the ad comes first, the pop-up follows once it's closed, if 3 minutes are left.
   - It's its own component in `components/live-trivia/`, not a `triggerAnimation` (see Traps). Phone only (H1).
   - The store listings already declare mild alcohol references, so this wording needs no new store answers.
8. **Ad (S5):** countdown above it, and it closes when the phase leaves `mid_game_break`. Its timing, tracking and links don't change. `useNativeBackHandler("overlay", popupAd ?` stays.

**Tests:** each buzz once, none after a reload at 0:40 except the 0:10 one, none in the final; the ad gone when a question starts; the countdown moving with no refresh for 5 s; the pop-up once per break, not after a reload, not in the final, not under 3 minutes, never at the same time as the ad.

**Result (2026-12-30).** Done as written; every break state passes the yardstick at every size. Four things the steps didn't say:

- **Awake uses only the screen lock** (`lib/useScreenWakeLock.ts`, now shared with the coupon), never the silent video: whether that stops a player's music can't be tested without a real iPhone.
- **An iPhone refuses the lock unless the page is being tapped the first time it asks** (iOS 27 simulator, app web view and Safari). Join therefore asks once and gives it back; after that it's granted at any time. If refused, the next tap or key asks again.
- "Round 1 over" and "Up next" are one animation (`LIVE_TRIVIA_ROUND_BREAK`); `LIVE_TRIVIA_NEXT_CATEGORY` is gone.
- An ad opened **before** the game also closes when a question starts. It had fault 5 too.

## Phase 6 — Before the game, and arriving in the middle

| Situation | What the player sees |
|---|---|
| Game in play: a break, an answer, or a question with 45 s or more left | Straight into it (H7) |
| Game in play: a question with less than 45 s left, first time in this game | The waiting screen (H17) |
| Game in play, and they were already in it | Straight back in, whatever the clock says (H19) |
| Game later today | Join: countdown, Round 1 category, Join. Then "You're in" |
| Game another day | "Thursday · 8:00 PM", Round 1 category, "See you then!" No Join button (H21) |
| Nothing scheduled | "No game scheduled. Check back regularly." No Join button |

A page left open overnight must grow its Join button when the game's day comes. Someone who joined on an earlier day under the old page isn't "in" until they tap Join.

1. Dates: `formatNextLiveTriviaWhen` in `lib/venueScreenIdleLine.ts` already writes these lines and says when to show a countdown. Import it; don't change it (H1). The payload's `nextSchedule` has `recurringDays`; add
   it to the page's type.
2. Countdown without leading zeros: "12:26", "2:05:10".
3. **"How to play"** is a sheet, one component for all the screens before a game. Its words are H23's, word for word. They are true only once Phase 3.3 is in. `RULE_LINES` and "What to Expect" go, with the one-at-a-time animation. Android's Back closes it.
4. **After Join (`LobbyScreen.tsx`; players never see "lobby", H22):** "You're in, Andrew", countdown, category, "Stay on this screen." Nothing else. A schedule change still shows `ScheduleUpdatedToast`.
5. **Straight in:** `hasOnboarded` becomes true when a game is in play. Check each of these:
   - A player sitting on Join when the game starts goes in.
   - The effect that clears `participatingQuestionKeys` while not onboarded doesn't wipe a game.
   - Opened during the answer, a break or the final results: the right screen, with no forfeit.
   - **A peek isn't playing (H12).** Today only a player who tapped Join can forfeit. Straight in, someone who looks and leaves would send a forfeit, which is a 0-point row. No prize is paid
     for 0 points, but the row counts towards a partner's **minimum players** for the weekly prize (`participantCount` in `rankWeekPlaces`, `lib/rankedPlaceRewards.ts`), so peeks could trigger a payout. So until this player has tapped the
     answer box, typed or answered in this game, leaving for 5 s locks the question on the phone and sends nothing. The automatic focus doesn't count. Once they have, it's remembered for that game across a
     reload, and forfeits work as today.
   - iPhones don't open a keyboard without a tap. The box must look tappable; don't fight it.
6. **The waiting screen (H17).** It must be impossible to mistake for a broken page:
   - Top bar with the category. Then "Game in progress". Large: **"You join in 0:32"**, ticking on the phone. Under it: "Question 4 has already started. You'll play from question 5."
   - It doesn't show the question or a greyed-out box: both look like something to do.
   - Question 15: "You'll play from round 2." The last question of the game: "This is the last question. Results are next."
   - The countdown runs to the end of the question, then the answer screen shows the correct answer and "Next question 0:15", with no verdict on them (not "Wrong", not "No answer").
   - The choice is made **once**, on the first state received: a player let in at 46 s is never moved to the waiting screen at 44. It's a row in `lib/liveTriviaPhoneScreen.ts`; 45 is one named constant.
   - Waiting sends nothing, can't forfeit, and isn't "in this game" until the wait ends. Joining from the lobby is, from the tap.
7. **Venue Home (S7):** the button at `VenueGamesPanel.tsx:235` says "Join game" while a game is on and on the day of one, "Details" otherwise. `liveTriviaStatus.live` and `.nextStartAtMs` are already there. Fits at 350 and 289 px.
8. The lobby's sponsor ad (`lobbyAdEnabled`) shows as today, and not for someone going straight in.

**Tests:** the table above, each arrival moment, a reload mid-game keeps the player in, 46 / 45 / 44 seconds left, a returning player at 5 seconds left, the wait ending in an answer, a break and the final results, a peek sends nothing to `submit-answer`, and a player who has typed still forfeits after a reload.

**Result (2026-12-30).** Done as written. Every state before the game and every arrival passes the yardstick at every size; what still fails is the final screen (Phase 7). What the steps didn't say:

- **A fault from before this plan, fixed:** the fast refresh at the start of a game cancelled itself after about a second, so a phone could learn up to 15 s late that the game had begun. It now refreshes every second from 10 s before the start.
- **`useLeaving` let a waiting player in.** Coming back wrote "in this game" for anyone, so leaving the waiting screen and reloading skipped the wait. It now clears only what leaving wrote.
- **Last game's answers could show again.** A weekly game repeats the same question keys, so a page left open could show "Locked in" from last week. Arriving clears them.
- The countdown before a game uses the start time and the phone's clock: the server's answer is cached and can be 30 s old.
- `ReadyPrompt` is gone. The last 10 s use the overlay the breaks use, for everyone looking, joined or not.
- The sponsor ad before a game shows only to someone who tapped Join.

## Phase 7 — Final screen and small messages

1. **Final:** place ("4th place", H27) and points largest, then the top 3, then Share, then your rounds as a plain list, then Invite and Back to venue. The three stat boxes become one line. A winner gets "You won!".
2. **Fault 1:** the screen follows `isFinalResultsWindow`, whether or not this phone took part. The two layouts (with and without standings) become one if the open share sheet still survives; else keep both and their `key="share"`.
   Someone who didn't play sees the standings only.
3. **Use the server's numbers** (`viewerRoundByRound`, the leaderboard), not the phone's own count. Players may now leave between questions (H14), so a phone can miss closest-guess results.
4. **Messages:** loading uses `HightopLoader`; "Live Trivia unavailable" is one sentence and "Try again"; a lost connection is one line that never covers the question; the forfeit notice doesn't say the same thing twice.
5. Remove every inline `style` on the page and its screens.
6. **Share buttons (H29).** The words live in `lib/socialShare/copyPresets.ts` (`SHARE_USE_DESIGN_LABEL`) and `StoryShareLauncher.tsx:68–70`, and **every game uses them**, so this changes all of them. "Won" is the existing `isVictory`: first, second or third.
   `SelfieCamera.tsx:119` and `StoryCaptureModal.tsx:446` use the same label: "Design a post" there. Tests that look for "Use a design": `tests/selfie-first.test.ts`, `tests/share-pictures-stability.test.ts`, `tests/browser/victory-selfie.mjs`.
   Branch `feat/funny-selfie-filters` edits `StoryShareLauncher.tsx` too, without touching these lines: expect a small merge.

**Result (2026-12-30).** Done. The whole yardstick passes (537 of 537 before the last small fix, then 73 of 73 on the states it touched). Where the steps and the approved mockup differ, the mockup won (H34):

- **No stats line.** The mockup has none, so rank gained, correct rate and best streak are gone from the screen.
- **One layout.** Results are kept from the final window only, so round 2's standings can never be shown as the final ones. A phone that slept through them says "Game over".
- **"You won!" needs 1st place and more than 0 points.** Ties for first both win.
- The lost-connection line moved under the top bar, where the sponsor banner can't cover it.

## Phase 8 — CR1

`/code-review` at high effort on the branch. Findings become `CR1.x` here, per `CLAUDE.md`. Look hard at: forfeits after H7 and H14, closest-guess points paid exactly once, who wins a number question after Phase 3.3, anything firing twice, the `<input>` surviving, ads still being counted, and that
`git diff --stat origin/main -- components/venue-screen app/venue native-tv` is **empty** (H1).

Three things Phase 3.2 saw but didn't verify, and one odd case from Phase 3.3 (4). The first three aren't new:

1. **A right answer's points can still be lost as in F3.** `lib/liveShowdownSubmission.ts:245` has its own copy of `awardTriviaPointsForLiveShowdown` that reads the total, then writes it. It needs another payment to the same player at that moment.
2. **Prize progress has the same shape.** `applyChallengeCampaignPoints` (`lib/challengeCampaigns.ts:3081`) reads `points_earned`, then writes it. Two payments at once could count as one toward a prize.
3. **The break's top 10 may be short in a big game.** `loadGameLeaderboard` reads every answer of the game in one request with no paging. If the database stops at 1,000 rows, that is 23 players over 3 rounds. `loadOccurrenceFinalStandings`, which decides prizes, does page. Check the project's row limit first.
4. **An accepted answer with several numbers makes its first one exact.** "12" is exact for the year 2009, because that key also accepts "June 12, 2009". Known, not a payment fault; nobody is likely to type it.

**Result (2026-12-30).** `/code-review` at high effort on `origin/main...HEAD`; each finding was then checked against the code. The TV files are unchanged from `origin/main` (H1 holds). The answer box survives the keyboard. Four of the findings are on the live site today and let someone cheat: C1–C4.

What the four questions above came to: 1 is C7. 2 is C24. 3 is C9: the limit **is** 1,000 rows (asked production for 5,000 and got 1,000), but the biggest game ever had 83 answers from 4 players. 4 stays as it is.

| # | Finding | Where | Kind | Severity | What happens | Fix | Phase |
|---|---|---|---|---|---|---|---|
| C1 | The answer is sent to every phone while the question is open | `toPublicQuestion`, `lib/liveShowdownEngine.ts:989` | Pre-existing, live | **High: cheating, prizes** | `activeQuestion.options` in `/api/trivia/live/state` is the list of accepted answers. Anyone can open that address, no sign-in needed. Nothing reads it | Don't send `options` | CR1.1 |
| C2 | The question's slug often names the answer | The same function, `questionId` | Pre-existing, live | **High: the same** | `quote-oscar-wilde-themselves`. 1,273 of 4,117 live slugs contain the answer | Send `questionId` only once the answer is shown. Only "Report" uses it, on the answer screen | CR1.1 |
| C3 | Anyone can read the whole question table, answers included | Policy "Public can view trivia questions", `supabase/migrations/20260214153000_initial_schema.sql:135`, and the grants in `20260923130841_explicit_api_grants_baseline.sql:107` | Pre-existing, live | **High: the same, Speed Trivia too** | The public key is in every browser. Asked with it on 2026-12-30, production returned `options` and `correct_answer` | Take the access away: no browser code uses it | CR1.2 |
| C4 | A phone can answer or forfeit for another player | `app/api/trivia/live/submit-answer/route.ts:38` | Pre-existing, live | **High: wrong points** | The route believes the `userId` it is sent, and the leaderboard hands out everyone's. The first answer counts, so one forfeit sent in a rival's name costs them the question. Pick 'Em, prizes and Crowd Sourced already check | `resolveRequestUserId` (`lib/serverSession.ts`) | CR1.1 |
| C5 | A badly wrong number wins as an exact answer | `isAccepted`, `lib/liveShowdownClosestGuess.ts:162` | Introduced, Phase 3.3 | High: wrong points | House seats, 435: "4" is paid as exact and 434 gets nothing, because the key also has "Four hundred thirty-five". Also "2" for 270, 250 and 200, and "5" for 554 | Compare numbers when the accepted answer is in words | CR1.3 ✅ |
| C6 | An answer to a question that has ended is saved for the next one | `lib/liveShowdownSubmission.ts:349` | Pre-existing, live | Medium: a lost question | Wi-Fi drops with "Franklin" typed for question 4. It is sent once question 5 is on, saved there, wrong, and question 5 is gone | Refuse it, as a late forfeit is | CR1.3 ✅ |
| C7 | Points for a right answer can be lost | `awardTriviaPointsForLiveShowdown`, `lib/liveShowdownSubmission.ts:245` | Pre-existing, live | Medium: missing points, rare | F3's fault in the other copy: two payments at once both read 100 and write 110 | Use the engine's safe one | CR1.3 ✅ |
| C8 | A closest-guess winner can be marked paid without the points | `settleClosestGuessQuestion`, `lib/liveShowdownEngine.ts:1475` | Pre-existing, live | Medium: missing points, rare | The row is claimed, then the payment fails. No refresh tries again | Give the claim back when nothing was written | CR1.3 ✅ |
| C9 | In a big game the top 10 and the places can be wrong | `loadGameLeaderboard`, `lib/liveShowdownEngine.ts:2657` | Pre-existing, live | Low today | Over 1,000 answers (23 players, 3 rounds) the rest are missing. Prizes read every page, so the phone could say "4th place" to a prize winner | Read page by page | CR1.3 ✅ |
| C10 | "240k" counts as 240 | `digitsIn`, `lib/liveShowdownClosestGuess.ts:42` | Pre-existing, live | Low | Miles to the Moon, 238,900: "240k" loses to "5000" | Read "k" as thousand in a guess | CR1.3 ✅ |
| C11 | "half a million" is 1,000,000; "one twenty" is 1 | `wordsIn`, `lib/liveShowdownClosestGuess.ts:54` | Nit | Low | A close guess in words loses | Read both | CR1.3 ✅ |
| C12 | A slow refresh wipes what a player is typing | `fetchState`, `app/trivia/live/page.tsx:206` | Pre-existing, live | Medium | A refresh asked for in question 4 arrives late: question 5 goes back to question 4 and returns with an empty box | Ignore a refresh older than the last one used | CR1.4 ✅ |
| C13 | The question's clock stops when the Wi-Fi does | `app/trivia/live/page.tsx:764` | Pre-existing, live | Medium | The clock says 55 for 80 seconds, then "Time's up." | Count on the phone, as the break does | CR1.4 ✅ |
| C14 | A question already answered looks open again | Arriving, `app/trivia/live/page.tsx:284` | Introduced, Phase 6 | Medium, rare | The page reloads while the phone is locked. On return the box is open; leaving again says "Question forfeited", which H14 rules out. The points are safe | Arriving must not undo what was just restored | CR1.4 ✅ |
| C15 | A closed sponsor ad keeps coming back before a game | `app/trivia/live/page.tsx:448` | Pre-existing, live; worse here | Medium | It opens again at every refresh, every 15 seconds. Reproduced: 4 times in 47 seconds. In the last 10 seconds it now asks every second | Once per game | CR1.5 |
| C16 | A black "Round 3 over" covers "You won!" | `app/trivia/live/page.tsx:705`–`726` | Introduced, Phase 5 | Medium | 6 seconds of confetti, then 2 seconds of black over the result | "Round 3 over" first | CR1.5 |
| C17 | The sponsor banner is counted while hidden | `components/ui/MobileAdhesionAd.tsx:404` | Introduced, Phase 4 | Medium: ad counts | It arrives during a question, hidden, and counts a view nobody had | Don't mount it for the first time during a question | CR1.5 |
| C18 | The sponsor pop-up is never counted | `components/live-trivia/SponsorAd.tsx:18` | Pre-existing, live | Medium: ad counts | No views and no clicks in the ad report | Count both, as `AdBanner` does | CR1.5 |
| C19 | A second win on the same open page has no celebration | `app/trivia/live/page.tsx:703` | Pre-existing | Low | The first win switches it off for good | Once per game | CR1.5 |
| C20 | The final screen disappears after a reload | `hasPlayed`, `app/trivia/live/page.tsx:154` | Introduced, Phase 7 | Low | Reload in the final results, open the selfie camera: it closes when the game goes off | Having a place counts as having played | CR1.4 ✅ |
| C21 | The "+10" in the animation can be missing or too low | `app/trivia/live/page.tsx:696` | Nit | Low | It plays before the server has written the final points. The screen under it is right | Update it when the points change | CR1.5 |
| C22 | "Round over" covers "Game over" when a game is called off | `app/trivia/live/page.tsx:715` | Nit | Low | 2 seconds of black | Only while a game is on | CR1.5 |
| C23 | "Take a victory selfie" with 0 points | `isVictory`, `components/social-share/StoryShareLauncher.tsx:21` | Nit, every game | Low | Everyone on 0 shares 1st place | Needs points too | CR1.5 |
| C24 | Progress toward a prize can miss points | `applyChallengeCampaignPoints`, `lib/challengeCampaigns.ts:3081` | Pre-existing, live, every game | Medium, rare | Two payments at once count as one | One database statement | **CR-LT1** in [rewards-system-plan.md](rewards-system-plan.md) |
| C25 | A picture's file name can name the answer | `activeQuestion.imageUrl` | Pre-existing, live | Low | 204 of 334 live pictures ("The_Scream.jpg"). Only someone who inspects the picture's link sees it | None planned: hiding it means sending every picture through our own server, which costs bandwidth | – |
| C26 | A signed-in phone can read each game's question list, up to a day ahead | Policy "Authenticated can view trivia session questions", `supabase/migrations/20260516170000_add_live_showdown_schedule_tables.sql:58` | Pre-existing, was live | **High: the same as C2** | Found while doing CR1.2. Joining signs a phone in (`signInAnonymously`), so it could read the slugs; many name the answer. The public key alone could not | Same as C3 | CR1.2 ✅ |
| C27 | A signed-in phone can write its own answers, marked right, with any points | Policy "Users can insert own live showdown answers", `supabase/migrations/20260516183000_add_live_showdown_answers.sql:36`, and `grant all` in `20260923130841_explicit_api_grants_baseline.sql:74`. `trivia_answers` (Speed Trivia) is the same | Pre-existing, **live** | **High: wrong points, prizes** | Found while doing CR1.2; read in production's settings on 2026-12-30, not tried. The only limit is points of 0 or more. `liveTriviaRankedRewards.ts` adds these points up for the weekly prize. Pick 'Em had the same fault (its F1) | Take the write away: only the server writes these tables | CR1.6 ✅ |
| C28 | A signed-in phone can write its own rows in eight more tables | "Users can insert/update own …" policies plus the grants in `20260923130841_explicit_api_grants_baseline.sql`, on `sports_bingo_cards`, `sports_bingo_squares`, `fantasy_entries`, `user_predictions`, `challenge_invites`, `category_blitz_submissions`, `category_blitz_session_participants`, `prize_wins` (update only) | Pre-existing, **live** | **High: wrong points** | Found while doing CR1.6; read in production's settings on 2026-12-31, not tried. A Bingo card inserted as `won` with any `reward_points` is counted by `lib/leaderboard.ts:234`, and `claimSportsBingoReward` (`lib/sportsBingo.ts:12297`) adds those points to the player's total. The others were not traced to the end. No sign of use: production has 20 Bingo cards, all lost | As CR1.6 | CR1.7 ✅ |
| C29 | Category Blitz points are missing from every leaderboard with a filter (week, month, year, or Category Blitz alone) | `lib/leaderboard.ts:222` reads `scategories_submissions`, which production no longer has (`20260628170000_rename_scategories_to_category_blitz.sql`). The error is swallowed by `.catch` and a missing `data` | Pre-existing, **live**, every venue with Category Blitz | Medium: wrong standings; totals (all time, all games) are right | Read in the code and checked against production's table list on 2026-12-31; not seen on a screen. `tests/lib.leaderboard.test.ts` mocks the old name, so it passes | Read `category_blitz_submissions` | CR1.8 |
| C30 | A signed-in phone can read the Category Blitz answers of everyone at its bar, during the round too | Policies "players can view submissions at their venue" and "players can view participants at their venue", first made in `supabase/migrations/20260628130000_scategories.sql:110`. The rule checks the bar only, not whether the round is over | Pre-existing, **live** | Medium: unfair play, no points written | Found while doing CR1.7; read in production's settings on 2026-12-31, not tried. In Majority Rules matching others is what scores, so reading them helps most there. The app shows answers only after the round, through the server; no browser code reads either table | Take the read away: only the server reads them | CR1.9 |
| C31 | Anyone could ask the website for a round's answers while it was on, without signing in | `GET /api/category-blitz/rounds/[id]/results` → `getRoundResults` (`lib/categoryBlitz.ts`) never looked at the round's status | Pre-existing, was live | Medium: the same as C30, and easier | Found while doing CR1.9 on 2026-12-31, read in the code, not tried. The phone and the TV only ask after a round | Until the round closes, the answer lists are empty; the standings still come | CR1.9 |
| C32 | A filtered leaderboard counts at most 1,000 rows per game | `lib/leaderboard.ts` asked for 5,000, but the database API returns 1,000 at most | Pre-existing | Medium: wrong totals at a busy bar | Measured 2026-12-31: one bar has 1,308 scoring Category Blitz answers, and the busiest Speed Trivia bar has 972 correct ones | Speed Trivia, Live Trivia and Category Blitz are read in pages, up to 5,000 rows | CR1.8 |
| C33 | A near miss on an answer with a decimal is paid as exact | `isAccepted` → `gradeWriteInAnswer`, which forgives one mistyped character | Pre-existing: the live site grades these five questions as ordinary answers and accepts the same | Low | Five of 187 number questions: 98.6°F, 23.5, 3.14, 26.2 miles, $4.56 million. "26.9" and "3.41" win beside an exact "26.2" and "3.14". Found while doing CR1.3, 2026-12-31, by grading every value within 3 of the answer | A number that differs from every accepted number isn't exact; the nearest still wins | CR1.10 |
| C34 | "5m" is 5, and "two and a half million" is 2 | `digitsIn`, `wordsIn`, `lib/liveShowdownClosestGuess.ts` | Nit | Low | One question today, $4.56 million: "5m" loses to "1 million" | Read both in a guess, "m" only when the answer is a million or more | CR1.10 |
| C35 | A forfeit can be sent twice | `back`, `components/live-trivia/useLeaving.ts` | Introduced, Phase 3 | Nit | Leave for 6 seconds, come back, reload during the same question: "Question forfeited" is right, but it is sent again. The server keeps the first, so no points change. Found by a CR1.4 test, 2026-12-31 | Clear the note that they left whenever this page wrote it | CR1.4 ✅ |
| C36 | The site-wide pop-up shows Live Trivia's sponsor ad as the page opens, over a live question too | `components/ui/PopupAds.tsx` (`resolvePageKey`, `popup-on-entry`) | Pre-existing: `main` has it | Medium if such an ad is running: it hides a question; none if not | Seen in a browser with a made-up ad on 2026-12-31. It shows before Join, and in the middle of a question, though the page's own pop-up is for those who joined and never covers a question. None is running: production has one pop-up ad, on Venue Home (read 2026-12-31) | Leave Live Trivia's pop-ups to its own page | CR1.11 |

**Beyond the code:** the live questions and answers are also in this public repository (`data/live-trivia/categories/`). CR1.1 and CR1.2 stop the game from handing over the answer; they don't stop someone who finds that file. Andrew chose to keep the repository public.

## CR1.1 — The answer stays on the server (✅ live 2026-12-30, PR #143)

C1, C2, C4. **Its own branch from `origin/main`** (`fix/live-trivia-answers`), not this one, so it can be live long before the redesign. Write nothing in that PR or its commits that explains the hole. CR1.2 goes in the same PR.

1. **Failing tests first.** In `tests/lib.live-showdown-closest-guess.test.ts` or a new file with its fake database: the whole state response, as JSON, contains none of the accepted answers and not the slug while `activePhase` is `answering`; the slug is there in `rest_warning`. A route test for step 3.
2. `toPublicQuestion(question, isRevealed)` in `lib/liveShowdownEngine.ts`: drop `options` altogether (also from `LiveShowdownQuestionPublic`, the phone's `LiveState` and any test fixture); `questionId` only when revealed. Keep `id`: once CR1.2 is live it leads nowhere. `main`'s page uses `questionId` as a React key for the picture (lines 1726 and 1795): use `activeQuestion.id`. This branch no longer does.
3. In the submit route, `const actor = resolveRequestUserId(request, body.userId)` before anything else, as `lib/crowdSourced/server/http.ts` does. `forbidden` or no user: 403, with a plain sentence for the player ("Rejoin your venue to play."). Pass `actor.userId` on, never the body's. Tests: another player's id, no cookie, and a changed cookie are all refused and save nothing; your own passes. Set `SESSION_SECRET` in the test.
4. Every player gets the signed cookie when joining (`app/api/join/profile`, `app/api/player/venues/open`), and it lasts 90 days. Check that the phone apps send it on this route: Pick 'Em already depends on it there.
5. Ship: tests, lint, typecheck, one PR, CI, merge. Then ask the live state address during a game and look for `options` and the slug.
6. Merge `main` into this branch. In `page.tsx` keep this branch's version.

**Cost:** none; each refresh gets slightly smaller.

## CR1.2 — Close the question table (✅ live 2026-12-30, PR #143)

C3. Same branch and PR as CR1.1.

1. Check again that nothing in a browser reads the table: every `from("trivia_questions")` in `app`, `lib` and `components` uses `supabaseAdmin` today, and none subscribes to it. Check `scripts/` and the private writer repo for the public key too.
2. `supabase migration new close_trivia_questions`: `drop policy "Public can view trivia questions" on public.trivia_questions;` and `revoke all on table public.trivia_questions from anon, authenticated;`. `service_role` keeps its access. Look for views or functions that show the same columns to `anon`.
3. A contract test: no later migration grants `anon` or `authenticated` anything on this table.
4. Look at the other question tables (`trivia_session_questions`, `trivia_schedules`) the same way. On 2026-12-30 both returned no rows to the public key.
5. `supabase migration list` and `supabase db push --dry-run` show only this migration, then `supabase db push`. The live site doesn't need the access, so the order against the deploy doesn't matter.
6. After: the public key gets an error (`42501`), and a Speed Trivia and a Live Trivia page still load questions.
7. **Undo:** `create policy "Public can view trivia questions" on public.trivia_questions for select using (true);` and `grant select on table public.trivia_questions to anon, authenticated;` in a new migration. Write it in the handoff.

**Cost:** none.

## CR1.3 — Points (✅ done 2026-12-31, local)

C5–C11, on this branch. Test first for each. F1, F2 and F3's tests must keep passing.

1. **C5.** In `isAccepted`: when the accepted answer has no digit but reads as a number (`readGuess`), and the guess does too, it's exact only if the two are equal. Everything else is graded as now. Tried on all 187 number questions on 2026-12-30: it removes "2" (270, 250, 200), "4" (435), "5" (554) and "100" (120 yards), and every accepted answer stays exact.
   "100" for the 120-yard field is right on the live site and becomes wrong: that departs from H33 on purpose, because 100 is the mistake the question is about. Left alone, by H33: 12 for 24 ribs (12 pairs), 46 for 23 pairs, 23 for 24 perfect games, 11 for 12 yards, 20 for 268 (under par), 98, 23, 3, 26 and 4 for 98.6, 23.5, 3.14, 26.2 and $4.56 million, and 12 for 2009.
   Test over the real files: for each question, every whole number from 0 to 560 that counts as exact is on that list.
2. **C6.** In `submitLiveShowdownAnswer`, any schedule, round or question that doesn't match throws "This question has ended." The route already turns it into `question_ended`, and the phone into "Time's up." `tests/lib.live-showdown-submission.test.ts:69` pins the old behaviour ("uses the server's active schedule slot…"): replace it.
3. **C7.** Export the engine's `awardTriviaPointsForLiveShowdown` and delete the copy. Test as F3's: two copies at once, 100 becomes 120.
4. **C8.** The payment reads the player first, before prize progress. If **that read** fails, nothing was written: set the row back to 0 where it is still 10, so the next refresh pays. If the write itself fails nobody can tell whether it arrived, and prize progress has been counted: leave the row and log one line with the row's id. Never risk paying twice.
5. **C9.** `loadGameLeaderboard` reads pages of `FINAL_STANDINGS_PAGE_SIZE` ordered by `id`, as `loadOccurrenceFinalStandings` does. Test with 1,001 rows and a fake that stops at 1,000. **Cost:** a game under 1,000 answers still takes one read; stop on a short page.
6. **C10, C11.** For guesses only, never for answers: digits then "k" are thousands when the correct answer is 1,000 or more; "half a million"; one digit then a tens word is hundreds ("one twenty"), but "six seven" stays 6. `tests/lib.live-trivia-number-answers.test.ts` pins "10k" as 10: keep that for small answers.

**Cost:** none.

**What was built differently.** Step 3: the engine's payment is now two functions, `loadLivePlayerTotal` and `payLiveTriviaPoints`, and the copy is gone. Step 4: the total is read *before* the guess is marked as paid, so there is nothing to set back; a right answer is treated the same way, because it had the same fault. Step 5: prizes and the phone's board now read the same ordered pages; the prize read had no order. Step 6: "one ten" (110) and "one oh five" (105) are read too.

## CR1.4 — The clock, refreshes and coming back (✅ done 2026-12-31, local)

C12–C14 and C20, on this branch, in `app/trivia/live/page.tsx`. Test first for each, in the `tests/components.live-trivia-*` files.

1. **C12.** Number the requests in `fetchState`. An answer older than the last one used is dropped whole: the state, the ends, the arrival and the error line. A failed old one must not show "Can't connect" either. Test: type, let a delayed old answer arrive, and the text and the question are still there.
2. **C13.** The clock and its bar count from `questionEndsAt` with `useSecondsUntil`. At 0 the box locks and says "Time's up." until the next state. Don't let it jump: small corrections are ignored, as `breakEndsAt` does. An answer sent in the last second must still go. The answer screen's "Next question 0:11" has the same fault: give it the same clock.
3. **C14.** Clear the last game's state only when the phone really had another game before. After arriving, what `onReopen` restored must stand. Test: open hidden with "Rome" answered, become visible, and it says "Locked in"; leave for 6 seconds and nothing is sent.
4. **C20.** `hasPlayed` is also true when `savedResults` has a place for this player. Someone who only watched still goes back to the screen before a game.
5. `npm run live-trivia:screens` and `npm run live-trivia:iphone`: this touches the question screen.

**Cost:** none.

**What was built differently.** Step 2: `questionEndsAt` and `breakEnd` are now one clock, `phaseEnd`, for the question, its answer, the break and the waiting screen; `breakEndsAt` is called `phaseEndsAt`. Step 3: clearing no longer belongs to arriving. It happens when the phone hears of a different game, looked at or not, so an answer restored on a locked phone isn't kept for the next evening's game; it empties the box too. Added: C35, and a screen check with the time up and no connection.

## CR1.5 — Ads and animations (✅ done 2026-12-31, local)

C15–C19 and C21–C23, on this branch. One failing test first for each.

1. **C15.** Don't clear `lobbyAdKeyRef` while no game is on; key it by `nextOccasion` instead of the schedule's id, so next week's game shows its ad. Make "the sponsor ad is for those who joined" (`tests/components.live-trivia-arriving.test.ts:171`) wait 47 seconds: 4 requests today, 1 after.
2. **C16, C22.** One effect decides both: only while `isGameActive`, "Round 3 over" first, then the champion animation.
3. **C17.** `MobileAdhesionAd` doesn't mount `AdBanner` for the first time while `data-live-question` is set. Once shown, hiding it is right: mounting again would count again. It must notice the attribute change without polling.
4. **C18.** `SponsorAd` posts one view when it's first on screen, and its link goes through `/api/ads/click` with the ad, page and venue, as `components/ui/AdBanner.tsx` does. Reuse that code. Numbers for Live Trivia pop-ups start at 0 on the day this ships: say so in the handoff. **Cost:** one small request per pop-up shown.
5. **C19.** Remember which game was celebrated, not that one was.
6. **C21.** `updateAnimationPayload` when `pointsAwarded` changes while it plays.
7. **C23.** `isVictory` also needs more than 0 points where the payload has points. This is every game's share button: a prize win without points must stay a victory.

**What was built differently.** Step 4: the counting is now `useAdTracking` in `AdBanner.tsx`, used by both. Step 7: 0 points also rules out "victory" for a champion.

## CR1.11 — The site-wide pop-up stays off Live Trivia (✅ done 2026-12-31, local)

C36, on this branch. `resolvePageKey` in `components/ui/PopupAds.tsx` returns null for `/trivia/live`, so the site-wide pop-up asks for nothing there: on arrival, on a scroll or at a round's end. The page's own pop-up (`SponsorAd`) still shows after Join and in the break. Tests: `tests/components.popupAds.liveTrivia.test.ts`.

No Live Trivia pop-up is running in production, so nothing players see changes today.

**Cost:** one ad request fewer per visit.

## CR1.10 — Near misses and millions (dropped: Andrew said no, 2026-12-31)

**Don't build this** (H35). Kept as a record. C33 and C34, in `lib/liveShowdownClosestGuess.ts`.

1. **Ask first.** It departs from H33: "98" for 98.6°F, "3" for 3.14, "26" for 26.2 miles and "23" for 23.5 are right today and would only win as the nearest guess.
2. **Failing tests first**, in `tests/lib.live-showdown-closest-guess.test.ts`: for "3.14", "3.14" beats "3.15" and "3.41"; for "26.2 miles", "26.9" isn't exact; for "$4.56 million", "5m" beats "1 million" and "two and a half million" is 2,500,000.
3. **C33.** `isAnotherNumber` returns early when the accepted answer has a digit. For an accepted answer that `closestGuessNumber` reads as one number, compare that too. Keep every other accepted form: 46 for 23 pairs, "12 pairs" for 24, 11 metres, 20 under par, 23.4 for 23.5.
4. **C34.** In a guess only: "m" or "mil" straight after digits is millions when the correct number is 1,000,000 or more; "and a half" before a scale adds a half.
5. Shorten `ALSO_EXACT` in `tests/lib.live-trivia-number-answers.test.ts` to match. Every accepted answer must stay exact.

**Cost:** none.

## CR1.6 — A phone can't write its own score (✅ live 2026-12-31, PR #144)

C27. Its own branch from `origin/main` (`fix/trivia-answers-server-only`), before CR1.3, with wording that doesn't explain the hole.

1. **Failing test first:** add `live_showdown_answers` and `trivia_answers` to `LOCKDOWNS` in `tests/player-table-write-lockdown-contract.test.ts`, each with its "insert own" policy.
2. Check that no browser file names either table (none did on 2026-12-30), and that every write in `lib` uses `supabaseAdmin`.
3. `supabase migration new trivia_answers_server_only_writes </dev/null`. Copy `20261101150024_pickem_picks_server_only_writes.sql`: revoke `insert, update, delete, truncate, references, trigger` on both tables from `anon, authenticated`, and drop "Users can insert own live showdown answers" and "Users can insert own trivia answers". Reading your own rows stays.
4. Consider `user_seen_questions` too: "Users can insert own seen questions" lets a phone add rows, but no points hang on it.
5. Look for past misuse, read only: rows in `live_showdown_answers` with `points_awarded` above 10, or `is_correct` with 0 points on a finished game. Tell Andrew what you find; change nothing.
6. Dry run, push, check with `has_table_privilege`, PR, CI, merge. See the CR1.1/CR1.2 handoff for how to push with another branch's migration in production.
7. **Undo:** a new migration that grants the same back and creates the two policies again.

**Cost:** none.

## CR1.7 — The same for the other games (✅ live 2026-12-31, PR #145)

C28. Its own branch from `origin/main` (`fix/game-tables-server-only`). Nothing in the PR or its commits may explain the hole. It sits in this plan, not in Bingo's, because one migration covers several games.

1. **Failing test first:** add the eight tables of C28 to `LOCKDOWNS` in `tests/player-table-write-lockdown-contract.test.ts`, each with the names of its insert and update policies. Read the names from production: `select tablename, policyname, cmd from pg_policies where schemaname='public' and cmd <> 'SELECT'`.
2. Check again that no browser file names these tables and that every write uses `supabaseAdmin`. Use `grep -a`: `lib/categoryBlitz.ts` holds a NUL byte, and plain `grep` skips the whole file without a word. On 2026-12-31 none of the 11 files that import `@/lib/supabase` named any of them.
3. One migration, copied from `20261231150736_trivia_answers_server_only_writes.sql`: one `revoke` statement per table (the test needs that), then the `drop policy` lines. Reading stays, because Category Blitz's live updates may depend on it.
4. Look at `notifications` ("Users can update own notifications"): no points hang on it. Add it if nothing in the browser marks messages read directly. The "Admins can manage …" policies need `users.is_admin`, which a phone can't set since 2026-11-01: leave them.
5. Look for misuse, read only, and tell Andrew: Bingo cards `won` without 25 squares; Category Blitz rows above 3 points; Fantasy entries paid since June.
6. Extend `scripts/test-player-write-lockdown-sql.cjs` (add to `TRIVIA_TABLES`, and rename it).
7. Dry run, push the migration, check with `has_table_privilege`, then PR, CI, merge.
8. **Undo:** a new migration that grants the same back and creates the policies again.

**Cost:** none.

## CR1.8 — Category Blitz on the filtered leaderboards (✅ live 2026-12-31, PR #148)

C29. Its own branch from `origin/main`.

1. **Failing test first:** in `tests/lib.leaderboard.test.ts`, change the three `scategories_submissions` to `category_blitz_submissions`.
2. The same name in `lib/leaderboard.ts:222`. The columns (`user_id`, `points_awarded`, `venue_id`, `submitted_at`) are the same.
3. Log one line when a source fails, so a missing table can't hide again.
4. After the deploy, compare one venue's month on the leaderboard with a read-only sum from the table.
5. Tell Andrew before it ships: standings for this week, month and year change on the day it goes live.

**Cost:** one more bounded read (`MAX_POINT_ROWS_PER_SOURCE`) that succeeds where it failed before.

## CR1.9 — Category Blitz answers stay private during a round (✅ live 2026-12-31, PR #148)

C30. Its own branch from `origin/main` (`fix/category-blitz-reads-server-only`); can share a PR with CR1.8. Nothing in the PR or its commits may explain the hole.

1. **Failing test first:** model it on `tests/question-tables-server-only-contract.test.ts` (the tables of CR1.2), for `category_blitz_submissions` and `category_blitz_session_participants`.
2. Check again that nothing in the browser reads either table: no file importing `@/lib/supabase` names them (true on 2026-12-31), and nothing uses `postgres_changes`. Use `grep -a`.
3. One migration, copied from `20261230210703_question_tables_server_only.sql`: revoke `select` on both from `anon, authenticated`, and drop the two policies.
4. `scripts/test-player-write-lockdown-sql.cjs` applies every migration on its list; don't add this one there without changing its "still reads" check for the two tables.
5. Dry run, push the migration, check with `has_table_privilege`, then PR, CI, merge.
6. **Undo:** a new migration that grants `select` to `authenticated` and creates both policies again (text in `20260628130000_scategories.sql`).

**Cost:** none.

## Phase 9 — Ship

0. This plan becomes public with the push. Every hole it describes is closed (CR1.1, CR1.2, CR1.6, CR1.7 and CR1.9 are live). If a new one is found, close it first.
1. Merge `main`. Run the yardstick, the iPhone check, tests, lint and typecheck, then build. Never typecheck and build together.
2. Android: a question in the `hightop_api36` emulator with the keyboard open.
3. `scripts/capture-info-shots.cjs`: if a Live Trivia phone picture on `/info` shows an old screen, retake it. New file name (`/brand/web/*` is cached for good).
4. One push, one PR, CI once, merge. After the deploy, open the live page once.
5. Add **Standing rules** to this plan and a row in `CLAUDE.md`: every phone screen has one biggest thing; the category is always in the bar; changes to the question screen need the iPhone check.
6. **Andrew, one real game:** is the category obvious at a glance? Can you read what you type? At a break, do you know when to come back without looking for it? Does it buzz at 1:00 and 0:10 in the app?
   Answer, leave the app, come back: is it quiet? Win on a closest guess: does it feel like a win? On a small number ("How many wives did Henry VIII have?"), does the nearest guess win when nobody has it? Have a friend tap Live Trivia mid-question: do they know what's going on?

## Standing rules (moved from CLAUDE.md, 2026-11-03)

Added 2026-12-31, when this shipped. Phone screens of Live Trivia only; the TV has its own rules.

- **One thing is biggest on every screen** (the table under "The rules every screen follows"). `npm run live-trivia:screens` checks it at every phone size.
- **The category is always in the top bar**, never cut off with "…".
- **A change to the question screen needs `npm run live-trivia:iphone`** (needs Xcode). A shorter browser window can't prove an iPhone shows the answer box.
- **Never remount the answer `<input>`** between the keyboard-up and keyboard-down layouts: the keyboard closes. Pictures can't be tapped.
- **Show `secondsLeft`, never `state.secondsRemaining`:** the server's number stands still without Wi-Fi.
- **The site-wide pop-up stays off `/trivia/live`** (`components/ui/PopupAds.tsx`). A sponsor pop-up shows only after Join or in a break.
- **No "lobby", "Showdown" or joke lines** on screen (H6, H13, H22). "How to play" is H23's three lines, word for word.
- **Number answers go to the closest guess** (H31–H33); `closestGuessNumber` in `lib/liveShowdownClosestGuess.ts` is the only test of what a number is. Near misses on decimals stay as they are (H35).
