# Crowd Sourced phone clarity: Phase 5 handoff (2026-12-25)

## For Andrew

- **The big banners are built for the Steal.** On the third miss a full-color banner slams into the middle of every phone for 5 seconds: "You missed! Now the
  other team can steal this round's points!", "Jess missed! …" for teammates, and "They missed! Steal their 46 points!" for the other team.
- **During the Steal, the team waiting keeps a large panel** in the middle: "The other team is trying to steal your 46 points", who is answering, and the clock.
- **The result is a banner too:** "Stolen!", "Safe!" or "Missed!", and which team gets the points.
- The banner never covers the question, the scores or the answer box, even while it moves.
- **Not live yet.** It ships with the rest, as you asked. Nothing is needed from you now.

## For the next agent

### 1. Next phase

**Phase 6: the other approved moments, S4–S12** (Sonnet 5.6 / medium). Read "Phase 6" in the plan and watch each moment in
`docs/crowd-sourced-mockups/phone-clarity/index.html` (Huge). Out of scope: the TV, scoring, answer clocks, tutorial cards, the lobby, any new field sent to phones.

For most rows: add a case to `calloutFor` in `lib/crowdSourced/callouts.ts`, change the words in `lib/crowdSourced/words.ts`, add the state to `devStates()` and the yardstick.
A `pop` lands, waits and shrinks into the status row by itself. Lengths in the mockup: your turn 1.2 s, right answer 1.7 s, Tip-Off result 1.6 s, double points 2 s,
miss 2.6 s (a miss's phase is 3 s and a play must end 250 ms before it).

What the system doesn't do yet:

- **S7:** a pop always shrinks into `headline` (`withCallout` in `fx/plays.ts`). A right answer goes to its own row: add an optional target to `Callout`, `label-<key>`.
- **S8:** the Tip-Off banner lands at `TIP_OFF_SAID_MS` (1.7 s), after the two cards. Banners always land at 0: add an optional start time.
- **S10:** the first Closing Time banner covers the whole screen. `[data-area]` can't: draw it in a layer of its own in `GameFrame.tsx`, like the pot chip's.
- Where a pop is added, drop that play's `enter("headline", "rise", 0)`: the line would rise underneath it.
- Delete `Hint.tsx` and `CROWD_SOURCED_HINTS` with their tests (plan, Phase 3 step 6). "One right answer steals all the points." still shows under the stealing team's line, once.

### 2. Starting state

- Branch `feat/crowd-sourced-phone-clarity`, worktree `.claude/worktrees/cs-phone-clarity`. On top of `origin/main` 0af4aa4e: `8db42c4a` (Phase 1), `53a8dde3` (2), `22d9a837` (4),
  `18254ee2` (3) and this phase, the commit this note is in. **Not pushed, no PR. Don't push until Phase 8 (P11).**
- No migration, data, env var or native change. No new requests: running cost is unchanged. The worktree has no `.env.local` and must not get one.

### 3. Decisions

P17 and P18 in the plan. Also, within the approved wording: with nothing in the round yet, every Steal line says "this round's points" (it used to say "all 0 points"); a teammate who
has sent every idea reads "Tony is answering"; one being skipped still reads how to get back in.

### 4. Files

- `lib/crowdSourced/callouts.ts` (new): `calloutFor(game)`. `form`: `banner` stays for the phase, `panel` is the status row in the team's color, `pop` comes and goes.
- `components/crowd-sourced/Callout.tsx` (new): draws a `banner` or `pop` inside `[data-area]`. `fit()` takes the largest of nine sizes that holds every word.
- `GameFrame.tsx`: draws the callout. The panel is the status row, or the whole clock row on a short screen, so the waiting team has it on a sideways phone too.
- `fx/plays.ts`: `withCallout` adds the landing to whatever else plays; `swingWaiting` settles the panel once. `fx/dom.ts`: effects `slam`, `land`, `nudge`, `settle`, and the `pop` cue.
- `lib/crowdSourced/words.ts`: the Steal's lines from every seat (`loot`, `thirdMissSaid`, `swingSaid`, `judgingSaid`, `swingResultSaid`); `teamsUp`. `MissCount.tsx`: `BannerMisses`.
  `lib/themeTokens.ts`: `callout`, with `accent` and `miss` ready for Phase 6. `Headline.tsx`: `filled`.
- `fx/devGames.ts`, `fx/DevMoments.tsx` (`&play`), `scripts/crowd-sourced-screens.cjs`: new states and checks.

### 5. Facts and traps

- **At rest a banner is visible and a pop is not** (`opacity-0`). Animations only bring them in, so a tap, a late phone or a poll always leaves the right screen. Keep it that way: no timers, no state.
- The status line stays under a banner at `opacity-0`, so its room is measured and the words stay in the page. Don't remove it.
- The banner runs to the bottom of the screen only when nothing is under it. A box, "Reconnecting" or a message stays in sight (`under` in `Callout.tsx`).
- On a 375 px phone the root font is 13 px, so `max-w-md` is 364 px, narrower than the screen. The banner's width is set from the screen, not the column.
- A name has no maximum length. A long one-word name takes the banner's smallest size.
- The question's nudge goes down 1 px, not the mockup's 3: on small phones there are only 2 px above the banner.
- The points chip still crosses the question for about 0.3 s when a Steal is paid. Nobody is answering then.
- `tests/lib.crowdSourced.callouts.test.ts`, "nothing else has one yet", and `tests/lib.crowdSourced.fx.test.ts`, "nothing moves over a question that is waiting for an answer", will fail on Phase 6's
  first pop. Change them to say what is now allowed: a pop of at most `POP_TYPING_MS` over somebody who can type.

### 6. Checks

- `npm run crowd-sourced:screens`: **950 of 950 fit**, about a minute. For half the time, start one server and run two halves with `-- --url http://localhost:<port> --only <states>`.
- `npx vitest run`: 10,746 passed, 13 skipped, 1 failed (a file path in a comment, `tests/crowd-sourced-server-contract.test.ts`). Fixed, then every Crowd Sourced test file run again: all pass.
  `npx tsc --noEmit` and ESLint on the changed files are clean.
- New: `tests/lib.crowdSourced.callouts.test.ts` (which banner, for whom, in 25 simulated games from every seat; blocked names; plays once) and
  `tests/components.crowd-sourced-callout.test.ts` (the box under a pop, a tap, Reduce Motion, a late phone, a sideways phone). `tests/crowd-sourced-steal-words.test.ts` pins the table for all five seats.
- In Chromium and WebKit: the third miss, the wait and both results played in real time, and the landing looked at frame by frame.
- **Not checked:** a real phone or the iOS simulator, a VoiceOver run, a real game night (it draws this same screen), a cheap Android.

### 7. Open questions for Andrew

None.

### 8. First steps

1. Do S4 first ("Your turn!"): it is the only pop over somebody typing, and `tests/components.crowd-sourced-callout.test.ts` already covers the box under one.
2. Then S6 and S7, S8, S9–S12. Run `npm run crowd-sourced:screens` after each.
3. Look at the landing with `/crowd-sourced?moments&state=<name>&play`, or pick a moment at `/crowd-sourced?moments`.
