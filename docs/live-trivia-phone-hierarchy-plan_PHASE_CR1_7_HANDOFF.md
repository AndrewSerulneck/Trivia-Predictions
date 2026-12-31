# Live Trivia on the phone: CR1.7 handoff

## For Andrew

**Fixed and live since 2026-12-31:** nobody can write their own Bingo cards, Category Blitz answers, Fantasy entries, predictions, challenges or prizes any more. Only our server does. Players see no difference, and it costs nothing.

**No sign that anyone used it:**

- **Bingo:** all 20 cards lost, and none was ever paid.
- **Fantasy:** 5 entries, all from June. Two were paid, and both payments match their scores.
- **Category Blitz:** all 2,349 answers were sent while their round was open, by players who had joined it. None scored more than 3 points, which is normal.
- **Predictions, old challenges and old prizes:** no rows at all.

One oddity: 71 Category Blitz answers from July 9 to 14 scored although only one player was in the game. They come from 2 players, and the server scored them normally, so it looks like testing in the first week. I can't prove that. Nothing was changed.

**Waiting for your OK:**

1. **CR1.9 (new, live):** someone technical could read the Category Blitz answers of others at their bar while the round is still on. They can't change points. Same small fix, no cost.
2. **CR1.8:** Category Blitz points are missing from the weekly, monthly and yearly leaderboards. Standings will change on the day it's fixed.

**My mistake:** I merged while one automatic check was red. It was a selfie-drawing test that ran out of time on GitHub's slower machines, not a fault in this fix. Until that test gets more time, the checks can fail on any change. A separate task for it is suggested, not started.

## For the next agent

### 1. Next phase

**CR1.9** (Opus 5.6 / high), once Andrew says yes: finding C30, steps in the plan. **CR1.8** (Sonnet 5.6 / medium, finding C29) can share its PR. Then CR1.3, CR1.4 (Opus 5.6 / high) and CR1.5 (Sonnet 5.6 / medium) on this branch, then Phase 9. Out of scope for both: the redesign.

### 2. Starting state

- PR #145, branch `fix/game-tables-server-only`, commit `a1fd3b6f`, from `main` at `55fba015`. Merged to `main` 2026-12-31 as `52cda084`, and `main` is merged into this branch. Worktree `.claude/worktrees/game-tables`; its `node_modules` is a link to this worktree's.
- Migration `20261231153227_game_tables_server_only_writes.sql` is applied to production (2026-12-31, about 10:35 Eastern), before the PR.
- This branch, `feat/live-trivia-phone-hierarchy` (worktree `.claude/worktrees/lt-phone-hierarchy`), is **local only. Don't push it until CR1.9 is live**: the repository is public, and the plan and this note describe the hole.
- No rows were changed.
- **Undo**, as a new migration:

```sql
grant insert, update, delete, truncate, references, trigger
  on table public.sports_bingo_cards, public.sports_bingo_squares, public.user_predictions,
    public.challenge_invites, public.prize_wins, public.notifications
  to anon, authenticated;
grant insert, update on table public.fantasy_entries to authenticated;
grant insert on table public.category_blitz_submissions, public.category_blitz_session_participants to authenticated;

create policy "Users can insert own sports bingo cards" on public.sports_bingo_cards
  for insert with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can update own sports bingo cards" on public.sports_bingo_cards
  for update using (user_id in (select id from users where auth_id = auth.uid()))
  with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can insert own sports bingo squares" on public.sports_bingo_squares
  for insert with check (card_id in (select id from sports_bingo_cards where user_id in (select id from users where auth_id = auth.uid())));
create policy "Users can update own sports bingo squares" on public.sports_bingo_squares
  for update using (card_id in (select id from sports_bingo_cards where user_id in (select id from users where auth_id = auth.uid())))
  with check (card_id in (select id from sports_bingo_cards where user_id in (select id from users where auth_id = auth.uid())));
create policy "Users can insert own fantasy entries" on public.fantasy_entries
  for insert with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can update own fantasy entries" on public.fantasy_entries
  for update using (user_id in (select id from users where auth_id = auth.uid()))
  with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can insert own predictions" on public.user_predictions
  for insert with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "players can insert own submissions" on public.category_blitz_submissions
  for insert to authenticated with check (auth_id = (select auth.uid()));
create policy "players can insert own presence" on public.category_blitz_session_participants
  for insert to authenticated with check (auth_id = (select auth.uid()));
create policy "Users can create own challenges" on public.challenge_invites
  for insert with check (sender_user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can update own challenges" on public.challenge_invites
  for update using (sender_user_id in (select id from users where auth_id = auth.uid()) or receiver_user_id in (select id from users where auth_id = auth.uid()))
  with check (sender_user_id in (select id from users where auth_id = auth.uid()) or receiver_user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can claim own prize wins" on public.prize_wins
  for update using (user_id in (select id from users where auth_id = auth.uid()))
  with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can update own notifications" on public.notifications
  for update using (user_id in (select id from users where auth_id = auth.uid()))
  with check (user_id in (select id from users where auth_id = auth.uid()));
```

### 3. Decisions

- Andrew approved CR1.7 on 2026-12-31 by asking for it.
- `notifications` went into the same migration (step 4 of CR1.7 asked): the browser marks messages read through `/api/notifications`, never directly.
- The "Admins can manage …" rules on `advertisements`, `category_blitz_continuous_config`, `trivia_schedules`, `weekly_prizes` and `prize_wins` stay. They need `users.is_admin`, which a phone can't set since 2026-11-01. On the first four they are the only rules left in the database that let a signed-in phone write anything.
- C30 was not fixed here: CR1.7 kept every read as it was, and Andrew hasn't been asked.
- CR1.8 was not added to the PR: it changes the standings people see, and Andrew hasn't been asked to approve it on its own yet.

### 4. Files

- `supabase/migrations/20261231153227_game_tables_server_only_writes.sql`: one `revoke` per table, 13 dropped policies.
- `tests/player-table-write-lockdown-contract.test.ts`: nine new `LOCKDOWNS` entries. `ORDINARY_WORDS` (`users`, `notifications`): only a query on those counts as naming the table.
- `scripts/test-player-write-lockdown-sql.cjs`: `TRIVIA_TABLES` is now `SERVER_ONLY_TABLES`. Each entry holds its columns, its read rule, the write rules the migration drops, and a row to try. A new table is one new entry.

### 5. Facts and traps

- `lib/categoryBlitz.ts` holds a NUL byte, so plain `grep` skips it silently. Use `grep -a`.
- `scripts/heartbeat.ts` (Railway) writes `fantasy_entries` with the service key, so it isn't affected.
- Bingo, Fantasy and Category Blitz get live updates by broadcast. Nothing in the browser listens to table changes (`postgres_changes`).
- **`main` is red until this is fixed, so expect the next PR to fail too.** Slow tests go over the 5 s limit on GitHub's machines. `main` after PR #144 (run `52990000870`) failed the same way on `tests/components.question-review-lists.test.ts:231`. Read `gh pr checks <n>` in its own step before merging.
- `supabase migration list --output-format json` prints every migration on one line. Use the dry run to see what is pending.

### 6. Testing

Commands: `npm run test:player-write-lockdown-sql`, `npm run test`, `npm run lint`, `npx tsc --noEmit`.

| Check | Result |
|---|---|
| Contract test before the migration existed | 9 failed (the new tables), 21 passed |
| Contract test after | All 30 passed |
| SQL check on a throwaway database | Before: a signed-in player can write all nine tables. After: refused for both player roles; reads as before; the server still writes |
| Full suite, 60 s limit per test | 12,080 passed, 13 skipped, no failures |
| Lint and typecheck | Clean |
| Production, after the migration | `authenticated`: read only on all nine. `anon`: read only, or nothing. `service_role`: everything, as before |
| Live endpoints for Bingo, Category Blitz, Fantasy, notifications and leaderboard | All answered 200 |
| CI on PR #145 | **Merged with a red check, by mistake.** Build, lint and test jobs 1 and 3 passed. Job 2 had 4,156 pass and 1 fail: `tests/funny-selfie-drawing.test.ts:154` hit the 5 s limit, which failed `validate` too (run `52992011791`). Not touched by this change; it takes 1.1 s on the Mac |
| CI on `main` after the merge (run `52993760735`) | **Red**, only for the same test and the same 5 s limit (it took about 6.6 s with its file). Everything else passed, and the website deployed |

**Not checked:** a real card, answer or entry saved since the change. Nobody had played by 10:36 Eastern on 2026-12-31. The `verify` skill's test game was not run, because it writes to the live database. To see it, read only:

```sql
select (select max(submitted_at) from category_blitz_submissions) as category_blitz,
       (select max(created_at) from sports_bingo_cards) as bingo,
       (select max(created_at) from notifications) as notifications;
```

Any time after 2026-12-31 15:36 UTC proves that table still saves.

### 7. Waiting on Andrew

His OK for CR1.9, CR1.8, CR1.3 to CR1.5, and CR-LT1.

### 8. First steps

Read CR1.9 and C30 in the plan. `git fetch`, then branch `fix/category-blitz-reads-server-only` from `origin/main`. Write the contract test and see it fail.
