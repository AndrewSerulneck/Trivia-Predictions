# Crowd Sourced phone clarity: Phase 7 (CR1, code review) handoff (2026-12-25)

## For Andrew

The review of the new phone screens is done. **Nothing dangerous:** no wrong points, no lost answers, nobody sees a hidden answer early. The TV and game nights are fine.

It found eight smaller things worth fixing before this goes live. The ones players would notice:

- **"Closing Time!" can hide "Reconnecting."** If the Wi-Fi drops at that moment, the phone sits on a plain green screen with no explanation.
- **After a miss you barely see the wrong answer.** The "Miss!" banner covers it for all but about half a second.
- **When someone leaves mid-turn, the teammate who takes over gets no "Your turn!", sound or buzz.** This one is in the live game today.
- **With very large text set on an Android phone,** some words can cover the answer box.

**Not live yet.** Two things need you:

1. **OK to make the fixes?** They are two small phases, CR1.1 and CR1.2.
2. **Should the "Miss!" banner also say the wrong answer?** For example: Miss! "Parallel parking" · 2 more misses and the other team can steal 46 points. The mockup you approved didn't have it. I recommend yes: without a TV, it's the only way the team sees what was already tried.

## For the next agent

### 1. Next phase

**CR1.1** (Sonnet 5.6 / medium), then **CR1.2** (Opus 5.6 / medium), then **Phase 8**, ship. All three are in `docs/crowd-sourced-phone-clarity-plan.md`. CR1.1 and CR1.2 **wait for Andrew's OK**.
If he says to ship without them, go to Phase 8 and leave them open. Out of scope: the TV's look and words, scoring, answer clocks, tutorial cards, the lobby.

### 2. Starting state

- Worktree `.claude/worktrees/cs-phone-clarity`, branch `feat/crowd-sourced-phone-clarity`: Phases 1, 2, 4, 3, 5, 6 (`e57c51ee`) and this docs commit. **Not pushed, no PR. Don't push until Phase 8 (P11).**
- This phase changed only this note and the plan. No code, migration, data, env var, native change or deploy.
- `origin/main` is 12 commits ahead (TV channels, PR #123, at `49f19e66`). `git merge-tree` shows no conflict. Merge it in Phase 8.
- The worktree has no `.env.local` and must not get one.

### 3. Decisions

- Severities are after checking, not as first reported. F3 was reported at 375×553; it doesn't happen there, only on screens 320 px wide or narrower. F2 was reported as hiding the box at 130 % text; the real numbers are in the plan's table.
- F6 is older than this branch, but its fix is here because "Your turn!" is.
- F5 follows the approved mockup, so it is Andrew's choice, not a bug to fix quietly.

### 4. Files

- `docs/crowd-sourced-phone-clarity-plan.md`: "Phase 7 — CR1" has the findings table (F1–F8), what was checked and found clean, and the steps for CR1.1 and CR1.2.
- `docs/crowd-sourced-phone-clarity-plan_CR1_HANDOFF.md`: this note.

### 5. Facts and traps

- `hearMoments` drops a moment heard more than 2.5 s after `phaseStartedAt`, and a hand-off keeps the old `phaseStartedAt`. So F6 can't be fixed with a new key in the engine alone.
- `[data-area]` may shrink at the `list` step, so `bottomOf` can say "fits" while the status words lie over the box.
- To imitate Android's large text in Playwright: multiply every px `font-size` and `line-height` in `document.styleSheets`, then dispatch `resize`. It is an imitation; no real phone was used.
- `npm run crowd-sourced:screens -- --url http://localhost:<port>` uses a server you started, with `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true`. Never :3000.

### 6. Checks

- `npx vitest run`: 10,751 passed, 13 skipped, none failed. `npx tsc --noEmit` clean. ESLint clean on the game's components, `lib/crowdSourced`, the screens script and the game's tests.
- `npm run crowd-sourced:screens`: 1,070 of 1,070 fit.
- F1, F2, F3, F7 and F8 reproduced in Chromium on a private dev server with the API mocked; F4, F5 and F6 with a throwaway test, since deleted.
- **Not checked:** a real phone, the iOS simulator, VoiceOver, a real Android with large text, a real game night.

### 7. Open questions for Andrew

1. OK to do CR1.1 and CR1.2?
2. F5: should the "Miss!" banner say the wrong answer? Recommended: yes.

### 8. First steps

With his OK: read "CR1.1" in the plan, write F1's failing test in `tests/components.crowd-sourced-callout.test.ts`, then go down the list.
