# Crowd Sourced phone clarity: Phase 2 handoff (2026-12-25)

## For Andrew

- **The mockup is ready: https://claude.ai/artifact/Ak2tHp3fpaNkJ4RAZUyqFA** (private to you). It moves: pick a moment and it plays on every
  player's phone at once.
- **What it needs from you:** pick the banner, **Big** or **Huge**; mark each of the 8 moments **Keep** or **Change**; press **Copy** and paste the result into the chat.
- Nothing in the game changed, and nothing is live. It still ships with the rest in one build.

## For the next agent

### 1. Next phase

**Phase 3: the new layout** (Opus 5.6 / high). It waits for Andrew's answers. **Phase 4: longer banner times** (Opus 5.6 / medium) waits for nothing
and can be done first. Out of scope for both: the TV's look, scoring, answer clocks, tutorial cards, the lobby.

When he answers: record each pick as **P13+** in the plan's Decisions table, change "Phase 3 — Layout" and Phases 5–6 where he marked Change, and update the
page if he wants another look. Treat nothing in §3 below as decided until then.

### 2. Starting state

- Branch `feat/crowd-sourced-phone-clarity`, worktree `.claude/worktrees/cs-phone-clarity`. Two local commits on top of `origin/main` 0af4aa4e: Phase 1
  (`8db42c4a`) and this one. **Not pushed, no PR. Don't push until Phase 8 (P11).**
- Docs only in this phase: no game code, migration, data, env var or native change.
- Artifact slug `4ee4642b-f5d8-4581-b0ff-c8b8cb873ca5`, version `1798226438-bcfd`. To update it: `publish_files` the source as `index.html` with that slug and
  the live version as `base_version`.

### 3. What the mockup proposes beyond the plan (his OK covers these)

- **While typing, found answers stay as one line of chips** when there is room (there is on an iPhone 16). The plan's table hides them. They go first on small phones.
- **A miss banner carries its own three dots,** because it covers the strip where the "Misses" counter sits.
- **Solid team colour is only for the Steal's waiting panel.** Other steady panels are a dark tint of the team colour; your own turn has no panel.
- **The crowd parts around the clock,** so nobody is hidden behind it, and closes up when there is no clock. Found answers light people where they stand
  (newest lime, the rest cream). During a Steal the people lean; the strip itself doesn't tilt. The three light beams are gone: the counter replaces them.
- **Big** is a full-width band of at least 190 px in the middle of rows 3–5, with the rest dimmed. **Huge** fills rows 3–5 edge to edge, lands from 1.7×
  in 320 ms and nudges the question. "Closing Time!" covers the whole screen in both.
- A pop then shrinks into the status row, or into the new answer's row for a right answer (340 ms). Reduce Motion: fades only.
- An answer over 20 characters takes both columns, so 53 characters fit on two lines.
- Status words are 46 px (36 px over 22 characters) on an iPhone 16, 28 / 23 px at 375 px wide.
- Lines written here, not in the plan: under the Tip-Off result, "3 misses and the other team can steal your 46 points" / "3 misses and your team can steal
  46 points" (the game's own Steal count-down).

### 4. How the page works

One self-contained file, `docs/crowd-sourced-mockups/phone-clarity/index.html`. `TABS` holds each moment, its seats and its steps (`{ms, s}`); `paint()` draws one phone
from a state; `slam()` is the banner; `crowd()` draws the people. Sizes are real CSS px. `paint()` adds `f1`…`f5` one at a time until everything fits:
that is the plan's "what gives way first" (chips, 56 px strip, no round name, smaller question, smaller status), and Phase 3 can copy the order and numbers.
`window.__mock` lets a script open any state.

### 5. Facts and traps

- The question, names and answers are the made-up ones in `fx/devGames.ts` and the tutorial's practice question. Never put real survey answers in a mockup: the repo is public.
- The Design canvas type can't run this kind of motion (the TV mockups found that too), so it is a plain page.
- His marks are kept in his browser only. They reach us when he pastes them.
- "Longest words" doesn't show the "×2" beside the pot. Phase 3 must check that width with the real screens.

### 6. Checks

- Every step of every moment, from every seat, at 393×793, 393×424, 375×553 and 375×290, with normal and longest words and both banners: 1,520 drawn in headless Chromium.
  Nothing cut, overlapping, off the screen or under 12 px, and no banner over the question or the answer box. The script was a throwaway; the game's own
  yardstick is still `npm run crowd-sourced:screens`.
- Page at 393 px wide: no sideways scroll; tapping the answer box raises the keyboard view and typing works; marks survive a reload.
- **Not checked:** Safari, a real iPhone, and the Copy button inside claude.ai (if it is refused, the text is selected to copy by hand).
- App tests, lint and typecheck weren't run: no code they read changed.

### 7. Open questions for Andrew

Banner Big or Huge, and Keep or Change on the 8 moments.

### 8. First steps

1. If his answers are in, record them (§1), then Phase 3 from the plan, starting with `GameFrame.tsx`.
2. If not, do Phase 4: `lib/crowdSourced/rules.ts` and `engine.ts:453` / `:462`. Merge `main` in first if `feat/tv-channels` has landed (it edits `rules.ts`).
