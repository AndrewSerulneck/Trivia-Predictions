# Pick 'Em TV channel, Phase 8.2 handoff (never a prize that can't be won), 2026-12-26

## For Andrew

The TV now takes a Pick 'Em prize down once nobody at the bar can win it any more. Example: Monday night, one game left, the
prize is "Get 10 picks right" and the best player has 8. It comes back by itself with the next week. It also no longer shows an
NFL "most picks right" prize in the rare weeks it was made too late to be paid.

Where the prize was, the screen says "10 points for every right pick", as at a bar with no prize. Your active prize ("most
picks right this week") shows as before; it comes down only if the last game has started and nobody has a pick that can still
be right.

**Nothing is live. Nothing needs you.** Next is Phase 9, which puts all of this live.

## For the next agent

### 1. Next phase

**Phase 9, ship (Sonnet 5.6 / medium).** Follow its section in `docs/tv-pickem-channel-plan.md`: merge `origin/main`, baseline,
apply the migration, push once, one PR, CI, merge, live check. Out of scope: new screen features, the Prizes channel, playoffs (P15),
the dashboard prize suggestion (P16).

### 2. Starting state

- Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `21c6d6e2`. This phase is the newest commit
  (`git log -1`). **Nothing is pushed.** `origin/main` was at `6c54a3f6` (PR #127) on 2026-12-26.
- `supabase/migrations/20261226150239_tv_scan_counts.sql` is still NOT applied (Phase 4 handoff §2 has the commands).
- This phase has no migration, env var or data change. Production was not read or written.

### 3. Decisions

- **Andrew asked for this phase on 2026-12-26**, which is the OK it waited for.
- **Which picks count is asked of the award code, not rewritten.** NFL "get N right": `isCampaignEligibleForAccrual`,
  `computeCycleStart` and `nflSingleWeekAccrualWindow`. Pick 'Em Prizes: `picksForPickEmPrizePeriod` and `pickemPrizeTierStandings`.
- **A player who already has N right doesn't count as "can still win":** they have the prize or get it within the minute, and it
  is one each. The same goes for a tier player whose picks are all used and graded.
- **"Most picks right" is judged too, once nothing is left to pick** (the plan named only its minimum-picks case): someone needs a pick
  that is or can still be right, and the partner's minimum players must be met. The award step pays nobody otherwise.
- **Never judged, so still shown:** a season "most right" prize; a season "get N right" prize before its last week; any period
  that doesn't end tonight (other sports); a scope with MMA or tennis, whose feeds can list a match with no start time, which the TV
  leaves out.

### 4. Files

| File | What |
|---|---|
| `lib/tvPickEmPrize.ts` | `tvPrizeCandidates` (prizes with one left) → `tvPrizePicksSpan` (the one read needed, or null) → `openTvPrizes(candidates, picks)`. `judged` holds the rule. Still pure |
| `lib/tvPickEmReads.ts` | `readTvPrizePicks`: kept 60 s; 5,000 picks at most; no names |
| `lib/venueScreenCarousel.ts` | `pickEmData` is now async and joins them |
| `lib/nflPickEmRewardWeeks.ts` | `selectableUntilMs` exported, unchanged |
| `lib/pickemPrizeStandings.ts` | `picksForPickEmPrizePeriod` keeps the caller's pick type. Types only, no behavior change |
| `tests/lib.tvPickEm-data.test.ts` | 19 new tests under "a prize that can't be won isn't shown" |

### 5. Facts and traps

- **Three existing tests needed new data, because the new rule rightly hid their prizes.** The Monday night one-week prize and the "Pick 'Em Prize
  follows its sport" test now have players with picks; the tiers test moved from Sunday to Saturday. The two tests the plan said must pass
  unedited did.
- **A Wednesday NFL game counts toward the week before for a weekly "get N right" prize** (the award's weeks run Thursday to
  Wednesday). The TV follows that. This is how the award already worked.
- **Picks can be up to 60 s old here,** so a prize can come down or go up a minute late.
- **More than 5,000 picks behind one prize hides it.** Only a season prize at a very busy bar in the last week could get there.
- **The Prizes screen (`readPrizes`) has no such check:** it lists the bar's prizes, whoever can still win. Unchanged.
- The verify skill's data-seeding steps write to the shared production database. Don't use them for this; see §6.

### 6. Checks

```
npm run test
npm run lint
npx tsc --noEmit
npx vitest run tests/lib.tvPickEm-data.test.ts
```

- All green 2026-12-26 (11,186 passed, 13 skipped). 18 of the 19 new tests failed on the old code; the 19th (MMA is never judged)
  guards against hiding too much.
- **In the running app** (scratch copy, no secrets, a stand-in database with made-up rows), through
  `/api/venue-screen/state`: best player at 8 of 10 with one game left → no prize; at 9 → "Free Appetizer, Get 10 picks right this
  week"; "most right" → shown with no extra read; picks read failing → no prize, games still there. No name or player id in any
  answer. The TV page at 1920×1080 showed the right words for the first two.
- **Not checked:** a real TV, production data, a production build. `test:god-mode-join` not re-run (no sign-in code touched).
- **Cost:** at most one more small read a minute per bar per server instance, only while a prize is in doubt. None today at the bar with
  the active prize, except after the week's last kickoff.

### 7. Open questions for Andrew

None that block. Apple's provider id (Phase 4) is still optional.

### 8. First steps for Phase 9

1. `git fetch origin && git merge origin/main` in the worktree, then the four checks above and `npm run test:god-mode-join`.
2. Record the baseline (read only), then the migration dry run from the Phase 4 handoff §2.
