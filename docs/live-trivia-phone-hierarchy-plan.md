# Live Trivia on the phone: always know where to look

**Status (2026-12-30):** Planned, nothing built. Next: Phase 1 (the check and the iPhone keyboard) and Phase 2 (mockup for Andrew); they don't depend on each other.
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

**Cost:** none. No new requests, no database change, no app store release (the apps load the website).

### Suggestions, for you to accept or drop in the mockup (Phase 2)

| # | Suggestion | Why |
|---|---|---|
| **S1** | The category takes the title's place at the top of every screen, in large type | It's the best spot on the screen, and it's always there, keyboard up or not |
| **S2** | Under the break countdown: "Back by 8:42 PM" | Someone walking to the bar remembers a time, not a countdown |
| **S3** | The phone stays awake during the whole game, not only the break | iPhones can lock after 30 seconds without a touch, and a question lasts 60. A locked phone forfeits the question. Uses some battery |
| **S4** | The full-screen "Round 2: Science & Nature" at the start of a break lasts 3 seconds, not 8 | It hides the countdown just when people decide whether to get up |
| **S5** | The countdown stays visible above a sponsor ad, and the ad closes when the round starts | Fixes fault 5 and keeps the ad's time on screen |
| **S6** | The leaderboard shows place, name, this round and total. The round-by-round columns go | Fixes fault 4. Your own rounds are still on the final screen |

## Decisions

| # | Decision | Source |
|---|---|---|
| H1 | **Phone screens only.** Nothing in `components/venue-screen/`, `app/venue/[venueId]/screen/`, `app/tv*` or `native-tv/` changes | Andrew, 2026-12-30 |
| H2 | **Round break: the countdown is the biggest thing, the next category is under it, then the full top 10** | Andrew, 2026-12-30 |
| H3 | **The lobby exists only when no game is in play.** Then it says when the next game is. With nothing scheduled: no game is scheduled, check back regularly | Andrew, 2026-12-30 |
| H4 | **Before a game: two short screens, Join and Lobby, with the rules behind "How to play".** "I like cleaner" | Andrew, 2026-12-30 |
| H5 | **The phone stays awake in the break and buzzes at 1:00 and 0:10.** Only with the game open; no notification, no app release | Andrew, 2026-12-30 |
| H6 | **The joke lines are removed everywhere** | Andrew, 2026-12-30 |
| H7 | A game in play opens **straight into the game**, with no Join tap. A reload in mid-game no longer asks to join again | Planner's reading of H3; shown in the mockup so Andrew can say otherwise |
| H8 | The closest-guess result ("Nobody had it. Jess was closest.") is not a joke line and stays | Planner. It says who got the points |
| H9 | Scoring, timing, prizes, forfeits (but see H12), ads' timing and the 1-second refresh don't change | Planner |
| H10 | H4 hides the rule about not switching apps, so the answer box carries it until the player's first answer: "Leaving the app forfeits the question." | Planner. It's the one rule that costs a question |
| H11 | Everything ships together: one push, one PR, one production build | Project rule |
| H12 | **A player who goes straight in counts as playing from their first tap in the answer box**, not from opening the page | Planner. Otherwise a peek would count towards a partner's minimum players for a weekly prize |

**Out of scope:** the TV, Speed Trivia, other games, Venue Home's card, the tutorial card, questions and categories themselves.

## The rules every screen follows

1. **One thing is biggest.** The second is clearly smaller, the third smaller again. Nothing else competes.

| Moment | 1st | 2nd | 3rd | Everything else |
|---|---|---|---|---|
| Join | Countdown, or the day and time | Round 1 category | Join button | "How to play" link |
| Lobby | Countdown, or the day and time | Round 1 category | "You're in" | "How to play" link |
| Nothing scheduled | "No game scheduled" | "Check back regularly." | – | – |
| Question | Question | Clock | Answer box and button | Category and question number, in the top bar |
| Answer | Right / Wrong, with points | The correct answer | "Next question 0:11" | Report |
| Round break | Countdown | Next category | Top 10, yours highlighted | "Round 1 of 3 done" |
| Final | Your place and points | Top 3 | Share | Your rounds, invite, Back to venue |

2. **The same top bar everywhere:** Back, the category, "Question 4 of 15" (S1). One row, about 48 px.
3. **No box around content.** Only the answer box, buttons, and the player's own leaderboard row have an outline or a fill.
4. **One accent, cyan.** Green and red mean right and wrong. Amber and red on the clock mean time is short. Fuchsia and purple go.
5. **The question, the clock and the answer box always fit together**, keyboard up, on every size below.
6. **Fewest words** (project rule). No text under 12 px. Dark theme only: this page has no light version.

## Phases

| Phase | What | Model / effort | Why | Needs |
|---|---|---|---|---|
| **1** | The check; the iPhone keyboard; split the 2,084-line page | Opus 5.6 / high | iPhone keyboard behaviour is subtle, and the page holds joining, forfeits and submitting answers | Nothing |
| **2** | Mockup of every screen, for Andrew | Opus 5.6 / medium | The look decides everything after it | Nothing |
| **3** | Top bar, question and answer screens | Opus 5.6 / medium | The core of the game under a keyboard; one mistake closes it mid-word | 1, and Andrew's OK on 2 |
| **4** | Round break, buzz, stay awake, sponsor ad | Opus 5.6 / medium | Must fire once per break and keep the ads working | 3 |
| **5** | Join, lobby, nothing scheduled, straight in | Opus 5.6 / high | Changes who counts as playing, which forfeits depend on | 3 |
| **6** | Final screen, joke lines, small messages | Sonnet 5.6 / medium | Well specified below | 4, 5 |
| **7** | CR1: code review; fixes become phases | Opus 5.6 / high | Last check on a live game | 1–6 |
| **8** | Ship; Andrew's real game | Sonnet 5.6 / medium | Usual steps | 7, and any CR1.x he OKs |

Commit after each phase locally. Push once, in Phase 8. Each phase ends with `docs/live-trivia-phone-hierarchy-plan_PHASE_<N>_HANDOFF.md`.

---

## How it works today

One file, `app/trivia/live/page.tsx`, holds every phone screen. Which one shows is decided in this order (line numbers at `509073bf`):

| Screen | When | Line |
|---|---|---|
| Join | `!hasOnboarded` | 1279 |
| Final | `isPostGame && postGameStats` | 1351 |
| Lobby | `isPreGameLobby` | 1635 |
| Spectating | `isSpectatingActiveBlock` | 1699. **Dead:** `setSpectatingBlockKey` is only ever called with `""` |
| Question | `answering` | 1772 |
| Answer | `restWarning` | 1839 |
| Round break | anything else | 1890 |

Over them: `ReadyPrompt` (last 10 s before the game), `RoundStartCountdownOverlay` (last 10 s of a break), the `LIVE_TRIVIA_*` animations, the sponsor ad, the forfeit notice, the report sheet.

- **Timing:** 60 s to answer, 15 s for the answer, 15 questions a round, 8 min 45 s break (`lib/liveTriviaShared.ts`). The last round's break is the final results.
- **The server already sends everything needed:** `currentRoundCategory`, `upcomingRoundCategory`, `upcomingRoundNumber`, `nextSchedule.firstRoundCategory`. A category can be null: then the bar says "Live Trivia".
- **Refresh:** 1 s during a game, whether or not Join was tapped; 15 s otherwise.

### Traps

- **The joke lines drive the animations.** The effect that picks a line (`nextCommentEvent`, line 1083) also fires `LIVE_TRIVIA_CORRECT`, `_WRONG` and `_STREAK`, and those carry the
  buzz (`lib/nativeHaptics.ts`). Remove the words, keep the events. Test it.
- **`emceeAnnouncement` isn't a joke line** (H8). `lib/liveShowdownEmcee.ts`, which is jokes, is imported nowhere.
- `LiveTriviaRoundBreakAnimation` finds the player's row with `tr[class*="bg-fuchsia-950"]`. Changing that row's colour or tag silently kills the highlight. Give the row a `data-` attribute.
- **Tests read the page's source**, so moved code must stay visible to them or they must follow it: `tests/share-win-button.test.ts` (two `StoryShareLauncher`, both `key="share"`: an open sheet
  must survive the final screen's layout change), `tests/components.report-question-sheet.test.ts`, `tests/native-back-review-fixes.test.ts`, `tests/native-share-haptics-contract.test.ts`.
- The report sheet's state lives in the page on purpose: the next question must not close it.
- `document.hasFocus()` and the refs around forfeits (lines 899–985) are deliberate. Move them whole; don't tidy them.
- Inside a game use `text-caption` / `text-footnote`, never `text-xs` / `text-sm` (they are inflated there). Tailwind only, no inline styles: today's page breaks this in several places.

---

## The yardstick

`scripts/live-trivia-screens.cjs` (a working draft from planning) draws 14 states with mocked data and prints how far each runs off the screen. About 20 seconds.

```
npx next dev -p 4377          # in this worktree, which has no .env.local. Never Andrew's :3000
node scripts/live-trivia-screens.cjs --url http://localhost:4377 --shots <dir>
```

The worktree's `node_modules` is a copy (`cp -cR` from the main checkout): Turbopack refuses a link.

**Today, px off the bottom:**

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
   the longest live question, the longest category, category null, ad open, `ReadyPrompt`, `RoundStartCountdownOverlay`.
2. **Real iPhone.** Whether the answer box can be seen while typing is **not known**: it hid in Crowd Sourced, and this page has both ingredients. `minHeight: "100dvh"`
   (line 1267) keeps the page full height when the keyboard opens, and `.tp-app-shell` adds 5.75rem under it. Extend `scripts/crowd-sourced-iphone.cjs` and `scripts/ios-typing-check/` to take a
   Live Trivia page (types with the real keyboard, reads the words off a picture). **Don't trust DOM measurements for this.** Record the result before changing anything.
3. **Fix the frame.** Follow the visible area, as `components/crowd-sourced/useGameFrame.ts` does (move its generic part to `lib/`, don't copy it). The page never scrolls behind the keyboard. If
   the wrapper clips it, use the portal (`GameLayer.tsx`) and keep `VenueAccessOverlay` winning.
4. **Split the page, changing nothing on screen.** The page keeps state, polling, submitting, forfeits and overlays; each screen moves to `components/live-trivia/`: `JoinScreen`, `LobbyScreen`,
   `QuestionScreen`, `AnswerScreen`, `RoundBreakScreen`, `FinalScreen`. The choice above becomes one pure function, `lib/liveTriviaPhoneScreen.ts`, with a test per row. Delete the spectating screen and its state.
5. Prove the split: every yardstick picture before and after is the same.

**Done when:** the iPhone check passes; pictures match except the keyboard states; tests, lint, typecheck pass.

## Phase 2 — Mockup

One HTML page in `docs/live-trivia-phone-hierarchy-mockups/`, published as a private artifact. **Today beside new** for each screen, at 393×793, typing at 393×424, and 375×553. Real words, a real question.

- Every row of the hierarchy table, plus: straight into a game (H7), "How to play" open, a picture question, a long question, the ad over a break.
- Join in all three forms: starts today (countdown), another day ("Thursday · 8:00 PM"), nothing scheduled.
- S1–S6, each with keep / drop. S1 in two strengths: category as the bar's title, and as a large line under it.
- Andrew's answers become decisions here. Ask about H7 by name.

Wording to propose, his to change: **"No game scheduled. Check back regularly."**; "How to play": "60 seconds to answer. 10 points each. No right number? The closest guess wins. Leaving the app forfeits the question."

**Done when:** Andrew has approved it. Phases 3–6 follow the mockup where it differs from this page.

## Phase 3 — Top bar, question, answer

1. **`TopBar.tsx`**, on all six screens: `ExitBackButton`, category, and at the right "4 of 15" (questions) or nothing. The category never ends in "…": two lines or a smaller size. The h1 title goes.
2. **Question, keyboard down:** question 28–32 px, dropping by length and never cut. The clock is a number of at least 40 px with its bar. Then the box and the button.
3. **Typing:** Back, category and clock in one row; question; box and button side by side. "Closest guess wins" is one short line. A picture shrinks to a strip; a tap still opens it.
4. **Never remount the `<input>`** between the two layouts, or the keyboard closes. Keep the tree, reorder with `order-*`, and test that it is the same element.
5. Clock colour starts at 8 s and 4 s today; the TV uses 10 and 5. Match the TV's timing, in the phone's own code (H1).
6. **Answer:** "Right" with "+10 points", or "Wrong"; the correct answer large; then "Next question 0:11", small. "No answer" and "Closest guess" follow the same shape. The category stays in the bar.
7. After an answer is locked: the box shows it with "Locked in", so the player knows it's done.
8. H10's line under the box until the first answer of the game.

**Done when:** the yardstick and the iPhone check pass for these states.

## Phase 4 — Round break

1. **Pinned at the top:** "Round 2 starts in", the countdown at 88 px or more, "Back by 8:42 PM" (S2), the category at 28 px or more. The top 10 scrolls under it on small phones. No "Break", no tabs, no divider.
2. **The countdown runs on the phone.** Today it only moves when a refresh arrives, so weak Wi-Fi freezes it. Work out the end time from each refresh and tick locally; ignore corrections under 2 s. "Back by"
   rounds **down** to the minute and must not flicker between two.
3. **Leaderboard (S6):** place, name, this round, total. Your row is highlighted; outside the top 10 it's a last row. Up and down arrows stay.
4. **Buzz (H5):** `haptic("warning")` when the countdown passes 60 and 10. Once each per break (`scheduleId:round`), never on a reload past the mark, never in the final results.
   Passing means going from above to at or below: refreshes can skip a number. Browsers on iPhone have no vibration; that's accepted.
5. **Awake:** `useKeepScreenAwake(enabled)`, in the break, or for the whole game if S3 is approved; never in the lobby or on the final screen. It falls back to a tiny silent video meant for TVs: check on a
   real iPhone that this doesn't stop a player's music. If it does, use only the screen lock, as `LiveCouponFrame.tsx` does.
6. **Category announcement (S4):** 3 s. The next-round overlay for the last 10 s stays: it's already the right hierarchy. Recolour both to the accent.
7. **Ad (S5):** countdown above it, and it closes when the phase leaves `mid_game_break`. Its timing, tracking and links don't change. `useNativeBackHandler("overlay", popupAd ?` stays.

**Tests:** each buzz once, none after a reload at 0:40 except the 0:10 one, none in the final; the ad gone when a question starts; the countdown moving with no refresh for 5 s.

## Phase 5 — Before the game

| Situation | What the player sees |
|---|---|
| Game in play | Straight into it (H7), at whatever moment it is |
| Game later today | Join: countdown, Round 1 category, Join. Then the lobby |
| Game another day | The same, with "Thursday · 8:00 PM" in place of the countdown |
| Nothing scheduled | "No game scheduled. Check back regularly." No Join button, no lobby |

1. Dates: `formatNextLiveTriviaWhen` in `lib/venueScreenIdleLine.ts` already writes these lines and says when to show a countdown. Import it; don't change it (H1). The payload's `nextSchedule` has `recurringDays`; add
   it to the page's type.
2. Countdown without leading zeros: "12:26", "2:05:10".
3. **"How to play"** is a sheet, one component for both screens. `RULE_LINES` and "What to Expect" go, with the one-at-a-time animation. Android's Back closes it.
4. **Lobby:** "You're in, Andrew", countdown, category, "Stay on this screen." Nothing else. A schedule change still shows `ScheduleUpdatedToast`.
5. **Straight in:** `hasOnboarded` becomes true when a game is in play. Check each of these:
   - A player sitting on Join when the game starts goes in.
   - The effect that clears `participatingQuestionKeys` while not onboarded doesn't wipe a game.
   - Opened during the answer, a break or the final results: the right screen, with no forfeit.
   - **A peek isn't playing (H12).** Today only a player who tapped Join can forfeit. Straight in, someone who looks and leaves would send a forfeit, which is a 0-point row. No prize is paid
     for 0 points, but the row counts towards a partner's **minimum players** for the weekly prize (`participantCount` in `rankWeekPlaces`, `lib/rankedPlaceRewards.ts`), so peeks could trigger a payout. So until this player has tapped the
     answer box, typed or answered in this game, leaving for 5 s locks the question on the phone and sends nothing. The automatic focus doesn't count. Once they have, it's remembered for that game across a
     reload, and forfeits work as today.
   - iPhones don't open a keyboard without a tap. The box must look tappable; don't fight it.
6. The lobby's sponsor ad (`lobbyAdEnabled`) shows as today, and not for someone going straight in.

**Tests:** the table above, each arrival moment, a reload mid-game keeps the player in, a peek sends nothing to `submit-answer`, and a player who has typed still forfeits after a reload.

## Phase 6 — Final screen and small messages

1. **Final:** place ("4th") and points largest, then the top 3, then Share, then your rounds as a plain list, then Invite and Back to venue. The three stat boxes become one line. A winner gets "You won!".
2. **Fault 1:** the screen follows `isFinalResultsWindow`, whether or not this phone took part. The two layouts (with and without standings) become one if the open share sheet still survives; else keep both and their `key="share"`.
   Someone who didn't play sees the standings only.
3. **Joke lines (H6):** delete the words and `lib/liveShowdownComments.ts`'s lists, and `lib/liveShowdownEmcee.ts` (unused). Keep the events that fire the animations (see Traps).
4. **Messages:** loading uses `HightopLoader`; "Live Trivia unavailable" is one sentence and "Try again"; a lost connection is one line that never covers the question; the forfeit notice doesn't say the same thing twice.
5. Remove every inline `style` on the page and its screens.

## Phase 7 — CR1

`/code-review` at high effort on the branch. Findings become `CR1.x` here, per `CLAUDE.md`. Look hard at: forfeits after H7, anything firing twice, the `<input>` surviving, ads still being counted, and that
`git diff --stat origin/main -- components/venue-screen app/venue native-tv` is **empty** (H1).

## Phase 8 — Ship

1. Merge `main`. Run the yardstick, the iPhone check, tests, lint and typecheck, then build. Never typecheck and build together.
2. Android: a question in the `hightop_api36` emulator with the keyboard open.
3. `scripts/capture-info-shots.cjs`: if a Live Trivia phone picture on `/info` shows an old screen, retake it. New file name (`/brand/web/*` is cached for good).
4. One push, one PR, CI once, merge. After the deploy, open the live page once.
5. Add **Standing rules** to this plan and a row in `CLAUDE.md`: every phone screen has one biggest thing; the category is always in the bar; changes to the question screen need the iPhone check.
6. **Andrew, one real game:** is the category obvious at a glance? Can you read what you type? At a break, do you know when to come back without looking for it? Does it buzz at 1:00 and 0:10 in the app?
