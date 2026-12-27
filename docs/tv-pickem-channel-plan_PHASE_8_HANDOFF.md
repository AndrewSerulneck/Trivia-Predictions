# Pick 'Em TV channel, Phase 8 handoff (the code review), 2026-12-26

## For Andrew

I reviewed everything built in Phases 3 to 7. **Nothing is live, so no player or bar has been affected.**

- **Privacy and the scan link are sound.** No name leaves our server before a game starts, and the scan link can't be used to
  send someone to another site.
- **Six things need fixing before it ships.** The one you'd be most likely to notice: at a bar with an NFL prize, on a night
  with NBA games, the countdown can be for an NBA game while the code opens NFL Pick 'Em.
- **Two are about prizes.** The screen could show an NFL prize in a week it won't be paid (rare: this season only Weeks 1 and
  12), and it could keep saying "Get 10 picks right" when nobody can reach 10 any more. Your one active prize ("most picks right
  each week") isn't affected by either for the rest of this season.
- The other three are small: two about college football, one about a score message that could say "0% here picked KC".

**Needs you:** an OK to do the fixes, Phases 8.1 and 8.2. They add no running cost worth noting. NFL Pick 'Em ends after Week 18
(Jan 7–11), so shipping soon matters.

## For the next agent

### 1. Next phase

**Phase 8.1 (Sonnet 5.6 / medium), then 8.2 (Opus 5.6 / high), after Andrew's OK.** The plan's Phase 8 section has the findings
table (R1–R6) and a full description of both, with the test to write first for each. Out of scope: anything on screen beyond
those rules, `/go`, the migration (Phase 9). 8.1 and 8.2 don't depend on each other.

### 2. Starting state

- Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `21c6d6e2`. This phase is the newest commit
  (`git log -1`): documents only. **Nothing is pushed.** One push for the whole plan, in Phase 9.
- `origin/main` is now `6c54a3f6` (PR #127). The merge is clean and no file overlaps; Phase 9 does it.
- `supabase/migrations/20261226150239_tv_scan_counts.sql` is still NOT applied. No data changed; production was only read.

### 3. Decisions

- **The code keeps the server's choice of game (`pickGame`)**, prize first. R1 is fixed by making the countdown follow it, not
  the other way round.
- **R4's fix leans safe:** in a UTC-Thursday week, a prize made that Tuesday or Wednesday isn't advertised, even if it would pay.
- **R5 hides a prize only when it is certain** nobody can reach it. Where the remaining games aren't all known, it stays.

### 4. Files

Only documents: the plan (status, phase table, findings, Phases 8.1 and 8.2, notes in 9 and 10) and this note.

### 5. Facts and traps

- **A bar with nobody's line saved is normal,** not a fault: opening the college list is what fetches them.
- **`isNFLWeekOpenForPicks` stays true for past weeks,** so `nextNflWeekOpensMs` skips them correctly. It looks like a bug; it isn't.
- **Ticker games carry no pick fields,** so any rule about open games only ever sees the four on the board.
- **Week 18's stored first kickoff is a placeholder** (2027-01-10T05:00Z). Until the league sets times, a prize made that
  Saturday could still slip past R4's check.
- **`git fetch` complains about `refs/heads/feat/victory-selfie 2`:** a stray copy of a branch file (the space shows it's a
  duplicate) in the main repository's `.git/refs/heads/feat/`. `origin/main` was still up to date. I left it alone.
- **Local `main` is old.** Compare with `21c6d6e2` or `origin/main`, never `main`.
- **`console.log` in a test doesn't show** with this Vitest setup; use an assertion.

### 6. Checks

```
npm run test
npm run lint
npx tsc --noEmit
npm run test:god-mode-join
```

- All green on the branch 2026-12-26 (11,164 passed, 13 skipped; 65 for the join suite).
- R1–R6 were each reproduced with a throwaway test on this branch, since removed. The plan gives the cases.
- Production, read only: one active Pick 'Em prize (NFL, weekly, most right), two bars with saved settings, none with a pick
  window. The feed's college team codes were checked for length.
- **Not checked:** a real TV or phone, a production build, Safari's banner on an iPhone (now in Phase 10).

### 7. Open questions for Andrew

The OK for 8.1 and 8.2. Apple's provider id (Phase 4) is still open; nothing waits on it.

### 8. First steps for 8.1

1. Read the plan's Phase 8 section.
2. Write the four failing tests in `tests/lib.tvPickEmBoard.test.ts` and `tests/lib.tvPickEm-data.test.ts`, then the fixes.
