# TV games: Phase CR1 handoff, the code review (2027-01-02)

## For Andrew

**The review is done. It found four small problems and nothing serious:** no security hole, no leaked answers, no wrong points and no
lost picks. Each was reproduced, so these are real, not guesses.

1. **The first screen of a game doesn't animate.** After "We're live", the first Category Blitz letter and the first trivia question just
   appear. Later ones move as they should.
2. **The gold glow on a Pick 'Em score sometimes doesn't show.** The ribbon and gold border still do.
3. **A weekly or daily Live Trivia game that starts more than two weeks from now** would show as "No Live Trivia game scheduled." No bar
   has one today.
4. **"No games to pick right now." can show for a moment on a day with games**, when a TV is switched on after a night off, or for longer
   if the sports feed is down.

All four are on this branch only, so no bar has them. **Is anything live?** No. Nothing was fixed yet either: the fixes are planned as
CR1.1, CR1.2 and CR1.3.

**Needs you:**

- Your OK to make the three fixes before this ships. CR1.3 adds one column to a table in the live database; nothing is
  changed or deleted.
- Before Phase 9: the highest number of connections in Supabase (Reports → Realtime). Each TV that is on adds one; your plan includes 500.

## For the next agent

### 1. Next: CR1.1, CR1.2, CR1.3 (each Opus 5.6 / high), then Phase 9

Only after Andrew's OK. Each has steps and a failing-first test in `docs/tv-live-game-polish-plan.md` ("Phase CR1.1" and on). They don't depend
on each other. One commit each on this branch, no push. Without his OK, don't start Phase 9 either: ask him whether to ship with the findings open.

### 2. Starting state

- Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, cut from `origin/main` at `b29468f9`, which was still the
  newest commit on `origin/main` on 2027-01-02. Phases 1–8 and CR1 are committed. Nothing is pushed or deployed.
- CR1 changed no app code, data, env var or migration. Production was only read.

### 3. Decisions made

- Finding 3 is fixed in `findRelevantSchedules`, not in `enumerateScheduleOccurrences`, because prizes and results use the latter.
- Finding 4 gets a column instead of guessing from `due_at`: a claim, a failed feed and a healthy league can have the same `due_at`.
- Finding 1 is fixed with a prop on `ScreenTransition`. Clearing the presence context for whole screens would replay entrances on
  every page reload in the middle of a game.

### 4. Files

| File | What |
|---|---|
| `docs/tv-live-game-polish-plan.md` | Findings table, three phases, status line, one new step in Phase 9 |
| `scripts/verify-tv-first-screen-entrances.mjs` (new) | Findings 1 and 2 in Chromium, about 30 s. Fails today on four cases; its two controls pass |

### 5. Checked and fine

- **Poll that never comes back:** none found. Requests and preloads time out after 10 s, and every path schedules the next one.
- **Countdown against the phone:** both round up. TVs still running the old page do too, so the new fractional `secondsRemaining` is safe for them.
- **Answers in the question payload:** no slug or answer-like name before the reveal. All 326 active Live Trivia questions with a picture on
  production are in the manifest; only 8 deleted ones aren't.
- **Credits:** none gives an answer away. One picture has none: Gilbert Stuart's George Washington from the Met, public domain, with none in
  the source either. 34 paintings and 74 maps say only "Wikimedia Commons", as before.
- **"Nothing on" after a failed read:** a failed Live Trivia, Crowd Sourced, leaderboard or prizes read never says it. Only Pick 'Em does (finding 4).

### 6. Facts and traps

- The display page always opens on an idle slide when its state API is mocked, so a mocked "page opened mid-game" is really an idle
  screen followed by the takeover. Reloading mid-game wasn't tested (CR1.1 step 6).
- macOS leaves copies like `.next/types/routes.d 3.ts` in the worktree's build folder, and `npx tsc --noEmit` then reports "Duplicate
  identifier". Not a code error: delete `.next` and build again.
- `tests/snatchphrase-simulation.test.ts` crashed once inside Node while the computer was busy, and passes alone.

### 7. Run and verify

```bash
npx vitest run --shard=1/2   # and 2/2, side by side
npm run lint
npx tsc --noEmit             # after lint and tests, never during a build
npm run build && node --import tsx scripts/verify-tv-first-screen-entrances.mjs
```

On 2027-01-02, on the branch as it stands: 12,693 tests passed; the simulation test above crashed in the full run and passed alone.
Lint passes. Typecheck's only error is the stray file above. The fixes for findings 1, 2 and 3 were tried in a scratch copy and worked; the one
for finding 4 wasn't tried, only its failing tests.

Not verified: a real TV (Phase 10), and the fixes on the branch itself.

### 8. Waiting on Andrew

His OK for CR1.1–CR1.3, and the Supabase peak before Phase 9. G4, G11 and redrawing about 70 older maps are still open and block nothing.

### 9. First steps

1. Read the plan's "Standing rules (from this plan)" and the findings table.
2. CR1.1: build, run the script and see it fail, then follow the steps.
