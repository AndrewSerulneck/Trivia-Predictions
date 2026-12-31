# Live Trivia on the phone: CR1.8 and CR1.9 handoff

## For Andrew

**Live since 2026-12-31, about 11:18 Eastern.**

- **Category Blitz answers stay private until the round closes.** There were two ways to read them early, not one. The second was our own website, which gave them to anyone who asked with the round's id. Both are closed.
- **Category Blitz points count again** on the weekly, monthly and yearly leaderboards, and on its own board. It was empty at every bar. All six bars with Category Blitz points now match the saved points exactly. Garden State Bar has a new leader for the year. Nobody's points changed, and no prize uses these boards.
- **A second leaderboard fault is fixed too:** a board counted at most 1,000 answers per game. Garden State Bar has 1,308 scoring Category Blitz answers this year, and one bar's Speed Trivia was at 972.

**Cost:** next to nothing: small reads when someone opens a filtered leaderboard.

**Not seen yet:** a real round being played since the change.

**Waiting for your OK:** CR1.3 to CR1.5, the last fixes before the new Live Trivia screens ship.

## For the next agent

### 1. Next phase

**CR1.3** (Opus 5.6 / high), once Andrew says yes: points for wrong exact guesses, late answers, lost points and big games (C5–C11). Then CR1.4 (Opus 5.6 / high), CR1.5 (Sonnet 5.6 / medium) and Phase 9 (Sonnet 5.6 / medium). All on this branch. Out of scope for CR1.3: the clock (CR1.4), and ads and animations (CR1.5).

### 2. Starting state

- PR #148, branch `fix/category-blitz-server-reads`, commit `6cf06fcf`, merged to `main` 2026-12-31 16:16 UTC as `fa1f954a`. Worktree `.claude/worktrees/cb-reads`; its `node_modules` is a link to this worktree's.
- Migration `20261231160604_category_blitz_server_only_reads.sql` was applied to production at about 16:10 UTC, before the PR.
- This branch, `feat/live-trivia-phone-hierarchy` (worktree `.claude/worktrees/lt-phone-hierarchy`), has `main` merged in and is **local only**. Nothing about security holds back its push any more; it waits for Phase 9.
- No rows were changed.
- **Undo** the migration, as a new one (the website never needs it):

```sql
grant select on table public.category_blitz_submissions, public.category_blitz_session_participants to authenticated;
create policy "players can view submissions at their venue" on public.category_blitz_submissions
  for select to authenticated
  using (exists (select 1 from public.users u where u.venue_id = category_blitz_submissions.venue_id and u.auth_id = (select auth.uid())));
create policy "players can view participants at their venue" on public.category_blitz_session_participants
  for select to authenticated
  using (exists (select 1 from public.users u where u.venue_id = category_blitz_session_participants.venue_id and u.auth_id = (select auth.uid())));
```

### 3. Decisions

- Andrew approved CR1.9 and CR1.8, in one release, on 2026-12-31.
- C31 (the website's own results address) was fixed under CR1.9: without it, the answers would not have been private.
- An open round's results keep the standings and lose the answers, instead of failing. A session ended in the middle of a round needs those standings for its last screen, and so does the TV.
- C32 (1,000 rows) was fixed under CR1.8: the new name alone would have given Garden State Bar wrong totals.

### 4. Files

- `lib/categoryBlitz.ts`, `getRoundResults`: no answers while the round's status is `active`. `scoreRound` calls `buildResults` itself and is not affected.
- `lib/leaderboard.ts`: `readPointRows` logs a game that can't be read (`[leaderboard] <game> points not counted:`). `readAllPointRows` reads pages of 1,000, up to 5,000, for Speed Trivia, Live Trivia and Category Blitz.
- `tests/question-tables-server-only-contract.test.ts`: now a list of tables, each with its migration. A new server-only table is one new row.
- `scripts/test-player-write-lockdown-sql.cjs`: the new migration is applied after the older read checks, then its own checks run.
- Tests: `tests/lib.leaderboard.test.ts` (its fake database now returns 1,000 rows at most, like the real one) and `tests/lib.category-blitz-score-round.test.ts`.

### 5. Facts and traps

- **The database API returns 1,000 rows at most, without an error,** whatever `.limit()` says. Page with `.order("id").range(from, to)`.
- Supabase CLI 3.7 uses a local database unless you add `--remote=pkmxupsayzshvpirkaav`. `supabase db query --read-only --remote=…` runs read-only SQL on production.
- Merging `main` conflicted in `components/social-share/SelfieCamera.tsx`: `main` added the Clip button, this branch renamed the design button. Both are kept, and `tests/funny-selfie-sheet.test.ts:766` now uses the new name.
- `main` is green again: PR #147 gives slow tests 20 seconds.
- Running all three test parts with lint and typecheck at once can time out `tests/lib.sportsBingo.win-rate-calibration.test.ts` (30 s). It passes alone.

### 6. Testing

| Check | Result |
|---|---|
| New tests before the fix | 8 failed, each for the fault it covers |
| Full suite on the PR's code | 12,124 passed, 13 skipped, no failures; lint and typecheck clean |
| `npm run test:player-write-lockdown-sql` | Passed: neither player role reads the two tables, the server does |
| CI | All checks passed on PR #148 before the merge, and on `main` after it (run `52997931298`) |
| Production database | `anon` and `authenticated` have no rights on the two tables; `service_role` has all; no policies left |
| Live leaderboards, six bars, before and after | The Category Blitz board equals the saved points; the year equals the old total plus Category Blitz; Speed and Live Trivia did not move |
| Live results of a finished round | Answers and standings, as before |
| This branch after merging `main` | 12,446 passed, 17 skipped. 1 test failed on the old button name and is fixed; the Bingo calibration file ran out of time under load and passed alone. Lint and typecheck clean |

**Not checked:** the results address on a round in play. No round was open; the unit test covers it. No answer has been saved since 2026-12-30 01:16 UTC, before CR1.7 and this.

### 7. Waiting on Andrew

His OK for CR1.3 to CR1.5, and CR-LT1 (rewards plan).

### 8. First steps

Read CR1.3 and C5–C11 in the plan. Work on this branch, one failing test first for each finding.
