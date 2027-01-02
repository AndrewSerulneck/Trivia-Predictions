# TV games: Phase CR1.2 handoff, games that start over two weeks away (2027-01-02)

**For Andrew:** a weekly or daily Live Trivia game whose first night is more than two weeks away now shows as the next game on the TV and on
phones ("Jan 27 · 7:00 PM"), instead of "No Live Trivia game scheduled." Remind me and Add to calendar work for it too. No bar has such a game
today. Not live yet: it ships with the rest in Phase 9. Needs you: your OK for CR1.3, which adds one column to a table in the live database,
and the highest number of connections in Supabase (Reports → Realtime) before Phase 9. Two questions that block nothing: should Venue Home
also give the date when the first game is a week or more away (it only says "every Wednesday at 7:00 PM")? And, from CR1.1, should the
lost-connection notice move off the sixth Category Blitz category and the QR card's edge?

**For the next agent** (small phase, short note):

- **Changed:** `lib/liveShowdownEngine.ts` has a new private helper, `currentOrFirstOccurrences`: the usual games around now or, when there are
  none and the schedule's start is still ahead, the games around that start. `findRelevantSchedules` (the state for TV and phone) and
  `findUpcomingScheduleOccurrence` (Remind me, Add to calendar) use it. The second isn't in CR1's plan: the first change put those buttons on
  Venue Home for these games, and they would have failed. `enumerateScheduleOccurrences` is untouched, so prizes, results and seeding are too.
  Tests: `tests/lib.live-trivia-occurrence-dates.test.ts` (6 new) and `tests/lib.live-trivia-upcoming-occurrence.test.ts` (1 new). No data,
  migration, env var or deploy. No extra database reads.
- **Verified:** the new tests for weekly, daily, a start date that isn't a game day, and the reminder lookup failed before the fix. Full suite:
  12,706 passed, 13 skipped. Lint and typecheck pass. The real app in Chromium against a fake local database with a weekly game 25 days away:
  the TV's Live Trivia channel and `/trivia/live` say "Jan 27 · 7:00 PM", and the calendar link gives the event for that night. Remind me was
  tested only in its lookup: it needs the phone app.
- **Production, read only:** 26 schedules, none recurring with a first night over 14 days away, all at whole minutes.
- **Traps:** a schedule whose `start_time` has fractions of a second skips its first night, because the engine drops them (use whole minutes in
  fixtures). `npx tsc --noEmit` can fail on stray copies in `.next/types` ("routes.d 2.ts"): delete the copy. To see pages with data without
  touching production, run `next dev` on another port with `NEXT_PUBLIC_SUPABASE_URL` pointing at a small local server; this worktree has no
  `.env.local`. Fast full run on this 12-core Mac (under 2 minutes): three shards side by side with `--maxWorkers=3`, next to lint and typecheck.
- **Not verified:** a real TV (Phase 10).
- **State:** branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, committed on top of `9c336503`, not pushed.
  Starting state, decisions and traps for the remaining phases: `docs/tv-live-game-polish-plan_PHASE_CR1_HANDOFF.md`, sections 2, 3 and 6.
- **Next:** CR1.3 (Opus 5.6 / high), only after Andrew's OK. First step: read "Phase CR1.3" in the plan and write its failing tests.
