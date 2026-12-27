# Pick 'Em TV channel, Phase 3 handoff (the data behind the screen), 2026-12-26

## For Andrew

The TV's data now has everything the new Pick 'Em screen needs. **Nothing is live, and nothing on screen has changed yet.**

- **Picks per team** for each game on the board, counted for that bar only.
- **Names stay on our server until a game's listed start time has passed.** Before that they aren't in what the TV receives at all.
- **The prize and how to win it** ("Free Appetizer. Most picks right this week"). It disappears once nobody can win it.
- **This week's coming NFL games**, all week.
- **Only games a player can pick right now are marked as open.** Never a playoff game, a closed pick window or a started game.
- **Point spreads**, at bars that use them.

**One thing I tuned:** with the first settings, a Saturday morning of English soccer pushed the NFL games, and so the prize, off the
board at the bar that has one. Games a prize counts now rank higher.

**Still waiting on you:** the mockup review (Phase 2), https://claude.ai/artifact/FNNLfwxUs7Eyzz9bhkWehh. The new screen
(Phase 5) can't start without it.

## For the next agent

### 1. Next phase

- **Phase 2** (Andrew's mockup review) is open. Record his answers as P17 onward in `docs/tv-pickem-channel-plan.md`.
- **An agent can start Phase 4** (scan link, "Get the app / Play now" page, sign-in carry, scan counts; Opus 5.6 / high) **or Phase 7**
  (offer the app after the first pick; Sonnet 5.6 / medium). Neither uses this phase's code, except that Phase 4's links are for the
  two values of `pickGame`.
- **Phase 5** draws the screen from `TvPickEmData`. Out of scope until Phase 2 is answered.

### 2. Starting state

- Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `origin/main` `21c6d6e2`. This phase is the newest
  commit (`git log -1`). **Nothing is pushed.** One push for the whole plan, in Phase 9.
- No migration, no env var, no deploy, no data changed. Production was only read.
- `node_modules` is installed in the worktree. A fresh one needs `npm ci`, then `npx next typegen`.

### 3. What the TV now gets

`pickEm: TvPickEmData | null` (`lib/venueScreenCarouselShared.ts`). Everything new is optional, so an open page or an older fixture still works.

| Field | Meaning |
|---|---|
| `prize` | `{ headline, how }`, or null: none, sold out, or unknown |
| `pickGame` | `"nfl-pickem"`, `"pickem"`, or null when nothing can be picked. Where the QR leads |
| `opensAt` | Only when nothing can be picked: when the next picks open, or null if we don't know |
| `games[0..3]` | The board. New: `homePicks`, `awayPicks`, `homeNames`, `awayNames`, `pickable`, `locksAt`, `homeSpread`, `upcoming` |
| `games[4..]` | The ticker, today's games only. **None of the new fields** |

- `homeNames` / `awayNames` are missing (not empty) until the game has started, and can be shorter than the count: a player with no
  name is counted, not named.
- `homeSpread` is the home side's: `-3.5` means home is favored. The away side is its negative. `0` is a real "pick 'em" line.
- `upcoming` means a later day: **show the day, not just the time.** Today's `TvPickEmBoard` shows only the time.

### 4. Files

| File | What |
|---|---|
| `lib/tvSportsRelevance.ts` | Ranking. `startedBoardNames` is **the only place a name gets out**. `chooseBoard` = at least 2 games to pick. `PRIZE_POINTS`, `upcoming` |
| `lib/tvPickEmPickable.ts` (new) | `tvPickStates`, `openNflWeekEndMs`: what the app would accept now, until when, and when the next picks open. Pure |
| `lib/tvPickEmPrize.ts` (new) | `openTvPrizes`, `tvPrizeForBoard`, `tvPrizeHeadlineOf`. Pure |
| `lib/tvPickEmReads.ts` (new) | The reads and their caches; `clearTvPickEmReads()` for tests |
| `lib/venueScreenCarousel.ts` | `getVenueScreenCarousel` puts it together (`pickEmData`). Picks are read in pages |
| `lib/venueScreenCarouselShared.ts` | `TvPickEmData`, and `debugPickEmFrame(frame, nowMs)` for the frames in `TV_PICKEM_FRAMES` |
| `lib/tvSportsSnapshot.ts`, `lib/pickem.ts` | NFL copied 8 days ahead, in one feed request |
| `lib/pickemPrizeLine.ts` | `pickemPrizeTvText`: how to win, sharing its words with the games list |
| `lib/nflPickEm.ts`, `lib/challengeCampaigns.ts` | Read-only helpers: `listNFLWeeksNear`, `readNFLPickEmGameLines`, `listActivePickEmGamePrizes`, `listPrizeCycleWins` |

Frames: `sunday` (14, 2, 1, 0 picks), `midweek`, `midgame`, `empty`, `spread` (long names), `closed`. `?mode=` doesn't open them yet:
Phase 5 wires that.

### 5. Decisions, and why

- **"Started" = the game shows as live or final AND its listed start has passed on our clock.** The app takes picks until the listed start
  even if the feed says "live" early, so the feed alone never opens the names. A delayed game stays shut.
- **`upcoming` is the lowest status score, not a separate tier.** A coming game always ranks below its own league's games today, but an NFL
  Sunday can still outrank a minor game later tonight. That is the point of P9.
- **`PRIZE_POINTS` is 5, not 3.** At 3, production on Saturday 2026-12-26 gave the prize bar four soccer games and no prize.
- **What we can't read is never an invitation.** No week list: no NFL picks. No settings: no picks. No winners list: no prize.
- **NFL "most picks right" made after its week's first kickoff is hidden that week,** because the award step won't pay it.
- **College football, spread mode:** a game with no line can't be picked if others that day have one. If none has, nobody has opened the
  day's games yet (that is what fetches lines), so they stay open.
- **Bars with a pick window show their frozen line,** the one their players see.
- **Tiers:** the best tier with a prize left, with that tier's own task.

### 6. Facts and traps

- **The database returns 1,000 rows at most, whatever `limit` says.** The old picks read asked for 2,000 and would have come up short without
  saying so. It now pages up to 5,000; past that the counts are null, not low.
- **NFL feed requests: one per refresh** (it was 2 or 3). Checked live 2026-12-26: one request with nine `dates[]` returned the same 27 games
  as nine requests. The pace is unchanged: games days away stay on 6 hours.
- **Week 18's stored first kickoff was a placeholder** (2027-01-10T05:00Z) on 2026-12-26. A game can show a placeholder time until the
  league sets it. Look at this on the real TV in that week.
- **A single-week prize's end date passes on Monday evening, before the last game ends.** So NFL prizes are matched by week, never by
  `isCampaignWindowOpen`.
- **`auto-golden.json` compares text exactly.** Don't add fields to `debugCarousel("sunday")`; use `debugPickEmFrame`.
- **A page already open keeps its old code** until it reloads. After release it will show a coming NFL game's time without its day until then.
- **Running the suite as three shards at once failed on this Mac** in unrelated files, from the load. `npm run test` alone passes.

### 7. Checks

```
npm run test
npm run lint
npx tsc --noEmit
npx vitest run tests/lib.tvPickEm-data.test.ts
```

- `tests/lib.tvPickEm-data.test.ts` goes from database rows to the public answer, privacy first. With the name gate removed on purpose, four of
  its tests fail. `auto-golden.json` passes unedited.
- **Production, read only, 2026-12-26 about 9:50 AM New York:** the three bars with settings or a prize answered in about 0.2 to 0.3 s on a first
  read from this Mac. The prize bar led with its two NFL games and "Free Appetizer / Most picks right this week". The new fields add
  **about 0.5 KB** per answer (the plan guessed 1 KB).
- **Database reads added:** at most about six small ones a minute per bar per server instance. The plan guessed three; the winners and the two
  kinds of line are separate reads. NFL weeks are read once in 10 minutes.
- **Not checked:** a browser or a TV (the screen is unchanged); the refresh writing 8 days of NFL games to `tv_sports_games` (Phase 9's live
  check: NFL rows more than 2 days ahead); names on a real live game; college spreads at a real bar.

### 8. Known limits

- A "Get N right" prize that no player can still reach in time isn't detected, so it still shows.
- `opensAt` doesn't know about other sports' games tomorrow: it is null then. Phase 5 needs words for "nothing to pick, time unknown".
- "Minimum players" on a prize isn't shown in `how`.

### 9. Open questions for Andrew

Only the Phase 2 mockup review.

### 10. First steps

- **Phase 4 (Opus 5.6 / high):** read `lib/crowdSourced/lobby.ts` and `joinReturn.ts`, then build `lib/gameScan.ts` with `nfl-pickem` and
  `pickem` as its allowlist. Its migration follows `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`.
- **Phase 7 (Sonnet 5.6 / medium):** small and separate; reuses the Crowd Sourced app offer.
