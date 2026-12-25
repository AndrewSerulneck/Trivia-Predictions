# Crowd Sourced phone clarity: Phase 6 handoff (2026-12-25)

## For Andrew

All the other moments you approved are built.

- **Pop-ups:** "Your turn!", the answer someone found with its points, "Miss!" with the dots, "Your team plays this round!", "Double points!" and a full-screen "Closing Time!".
- **Steady lines:** "Jess is answering for your team", the two Tip-Off players face to face with "Locked in", who is ahead and when the next round starts, who Closing Time is waiting for, and "Waiting for the other team to come back".
- The clock pulses in the last 10 seconds, and running out says "Out of time! That's a miss".
- The old first-time hint boxes are gone, as planned.
- **One difference from the mockup:** after a miss, a teammate's line still says how many misses are left before the other team can steal, instead of "Send ideas!". That keeps your earlier rule that the Steal is spelled out.
- **Not live yet.** It ships with the rest. Nothing is needed from you now.

## For the next agent

### 1. Next phase

**Phase 7: CR1**, `/code-review high` on `feat/crowd-sourced-phone-clarity` against `origin/main` (Opus 5.6 / high). Plan, "Phase 7", says where to look. Findings become CR1.x rows in the plan; fixing them waits for Andrew's OK. Out of scope: the TV's look and words, scoring, answer clocks, tutorial cards, the lobby.

### 2. Starting state

- Worktree `.claude/worktrees/cs-phone-clarity`. On top of `origin/main` 0af4aa4e: Phases 1, 2, 4, 3, 5 and this one (the commit this note is in). **Not pushed, no PR. Don't push until Phase 8 (P11).**
- `main` has moved on since 0af4aa4e (at least three `/info` and Partner Dashboard commits). `feat/tv-channels` also edits `lib/crowdSourced/rules.ts`. Merge `main` in Phase 8.
- No migration, data, env var or native change. No new requests: running cost is unchanged. The worktree has no `.env.local` and must not get one.

### 3. Decisions

P19 and P20 in the plan. Also: the line under a right answer is unchanged ("24 points · “Dancing” joins the stage"); the line under a timed-out miss is "Out of time!" / "That’s a miss · …"; the first Closing Time banner stays for all 6 seconds, so the 3-2-1 under it is heard, not seen (the mockup had no countdown).

### 4. Files

- `lib/crowdSourced/callouts.ts`: `calloutFor` = the Steal's (`stealCallout`) or `otherCallout`. New `Callout` fields `atMs` (lands later), `to` (`data-fx` it shrinks into), `full` (covers the screen). `POP_MS`, `TIP_OFF_SAID_MS`.
- `lib/crowdSourced/words.ts`: `Words.tint` and `Words.foot`; `openerCards`, `closingRules`, `multiplierWords`; `waitingOnAway`; `announcement` reads the two Tip-Off names and who leads.
- `components/crowd-sourced/`: `Duo.tsx` (`Openers`), `Headline.tsx` (`foot` and its countdown), `GameFrame.tsx`, `Callout.tsx` (`full`), `ClockRing.tsx` (pulse, `data-low`), `FoundAnswers.tsx` (tighter at the `status` step). `tutorial/Hint.tsx` deleted, with `CROWD_SOURCED_HINTS`.
- `fx/plays.ts` `withCallout`; `fx/dom.ts` (a pop whose target is hidden only fades); `fx/devGames.ts` (`miss-late`, `turn-away`).
- `scripts/crowd-sourced-screens.cjs`: tells a banner from a pop, new states, pops held mid-landing.

### 5. Facts and traps

- "Face off" is another show's phrase and `tests/crowd-sourced-originality-contract.test.ts` rejects it anywhere in the game's code, component names included.
- A pop is at `opacity-0` at rest and animations only bring it in. A late phone never sees it. No timers, no state.
- The question does not nudge when the player can type.
- `words.headline` is "Your turn"; the pop says "Your turn!". Pops have their own titles; banners and the panel use the words.
- The miss pop takes its body from the end of `words.sub` (after the last " · ").
- Phase 8 step 2: the `/info` picture is the "Your turn, practice question" moment, which now opens with a 1.2 s pop. Take the picture after it has gone.
- Phase 8 step 5: check the owner plan for any mention of the three first-time hints.

### 6. Checks

- `npm run crowd-sourced:screens`: **1,070 of 1,070 fit**.
- `npx vitest run`: 10,749 passed, 13 skipped, 2 failed (a test reading its countdown too soon, and the deleted `Hint.tsx` not yet staged). Both fixed and their two files rerun. `npx tsc --noEmit` and ESLint on the changed files are clean.
- New: `tests/crowd-sourced-phone-moments.test.ts`; more cases in `tests/lib.crowdSourced.callouts.test.ts`.
- Played in real time in Chromium and WebKit from `/crowd-sourced?moments` (worktree server, API mocked): each pop lands and goes, the banners stay, and typing during "Your turn!" works.
- **Not checked:** a real phone or the iOS simulator, VoiceOver, a real game night, a cheap Android.

### 7. Open questions for Andrew

None.

### 8. First steps

Read the plan's "Phase 7", then `git diff origin/main...HEAD`.
