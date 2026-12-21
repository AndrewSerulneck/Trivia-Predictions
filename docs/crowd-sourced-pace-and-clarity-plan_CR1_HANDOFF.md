# Crowd Sourced pace & clarity — CR1 handoff (whole-plan code review)

Plan: [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md) (§ "CR1"). Date: 2026-12-20.
Model: Opus 5.5 / high, as the plan names.

## For Andrew

- **What happened:** I reviewed everything this plan built (Phases 1–8). The two database changes are exactly what was
  planned, no hidden answer leaks, and nothing on the TV replays when it refreshes.
- **Three faults found, none live yet** (nothing from this plan is pushed):
  1. **Swear words in team names.** A player can get a word like "fuck" past the filter by typing an accented or
     look-alike letter ("fùck", "ꜰᴜᴄᴋ", a Russian "у"), and the name then shows on the bar's TV. Fix: CR1.1.
  2. **Turning a question back on may not bring its round back.** If the game's rounds are published while a question is
     switched off, that round is switched off in the game too, and switching the question back on doesn't restore it.
     Fix: CR1.2. Nothing has happened yet unless you have published rounds since Dec 18.
  3. **A TV can drop a game night that runs late.** If a night is still going when Live Trivia starts and the TV reloads
     (or someone picks a screen on it), that TV switches to Live Trivia while the other TVs keep the night. Rare. Fix:
     CR1.3.
- **Needs you:** an OK to do CR1.1–CR1.3. I'd do all three before Ship; CR1.1 at least.
- **One later choice (CR1.3):** a TV switched on for the first time while a late night runs would still show Live Trivia.
  Covering that costs one small database read per TV refresh during Live Trivia at that bar. Say if you want it.

## For the next agent

### 1. Next phase
**CR1.1** (Sonnet 5.5 / medium), then **CR1.2** (Sonnet 5.5 / medium), then **CR1.3** (Opus 5.5 / high), each specified in
the plan under "CR1 — Whole-plan code review". All three wait on Andrew's OK. Then **Ship** (Sonnet 5.5 / medium). Out
of scope: answers' word list (checked: `checkContent` already folds look-alike letters, and allows mild swearing in
answers on purpose).

### 2. Starting state
- Branch `feat/crowd-sourced-pace-clarity`. This plan's commits are `e581dbd3^..ce0188e9` (19); CR1 adds one docs commit
  on top. The branch also holds ~76 earlier, unmerged commits owned by other plans (Crowd Sourced TV display, Crowd
  Survey video, lobby QR): don't review or rewrite them here. Nothing pushed or deployed.
- Migrations `20261220223430`, `20261220224803`, `20261221031020` are applied to production (Phases 1, 6, 7a). CR1 made
  no database, env or data change.
- `data/crowd-sourced/boards.json` is untracked: leave it.

### 3. Decisions already made
- Plan decisions D128–D145 stand. CR1 adds none. The fixes are as written in the plan; the CR1.3 fallback (server read
  for a first-time TV) is Andrew's call, not to build without his OK.

### 4. Files reviewed (main ones)
Migrations above; `lib/crowdSourced/engine.ts` (`settleNamers`, `nameTeam`), `lib/crowdSourced/teamName.ts`,
`lib/crowdSourced/server/teamName.ts`, `lib/crowdSourced/nights/night.ts`, `lib/crowdSourced/view.ts`,
`lib/crowdSourced/lobby.ts`, `lib/venueScreen.ts` (`nightInPlay` precedence, `nightOnScreen` read gate),
`components/venue-screen/VenueScreenClient.tsx`, `lib/venueScreenCrowdSourcedRound.ts` (banners),
`scripts/crowd-sourced-build-boards.cjs`.

### 5. Facts and traps
- `checkContent` (`lib/crowdSourced/content/contentLine.ts`) maps look-alikes via `latinLetters` but returns "ok" for
  "fuck"/"shit" (mild swearing is allowed in answers). For team names only `checkUsernameStatic`
  (`lib/usernameModerator.ts`) blocks those, and its `normalizeLeet` drops everything outside a–z: that is the hole.
- The import treats a board missing from `boards.json` as switched off (`scripts/crowd-sourced-build-boards.cjs` header,
  line 34). That's why dropping off questions from the build breaks D131.
- A menu pick on the TV uses a preloaded answer asked without `keep=night` (`lib/tvScreenPreload.ts`): the same loss as a
  reload, which CR1.3's stored marker also fixes.
- Probing: a throwaway `tests/zz-*.test.ts` run with `npx vitest run <file>` (with `vi.mock("server-only", () => ({}))`)
  is the quickest way to call server helpers; delete it afterwards.

### 6. Verification
- Review: `/code-review high` on `e581dbd3^..HEAD`, then each finding reproduced by hand (findings table in the plan
  lists the exact inputs). SQL: each redefined function diffed against its previous definition (whitespace ignored).
- No code changed, so tests, lint and typecheck were not re-run in CR1 (Phase 8's run: 728 files, 10,366 tests pass).

### 7. Open questions
- Andrew: OK to do CR1.1–CR1.3?
- Andrew (from Phase 8, still open): keep chosen night team names on Results after the night, or erase them?
- Andrew (CR1.3 step 5): cover a TV switched on for the first time during a late night (one extra read per poll)?

### 8. Recommended first steps
Read the plan's CR1 section and findings table. For CR1.1, write the failing test in
`tests/crowd-sourced-team-names.test.ts` with the inputs listed, then make the two small changes.
