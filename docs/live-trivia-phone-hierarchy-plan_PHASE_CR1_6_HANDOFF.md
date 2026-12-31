# Live Trivia on the phone: CR1.6 handoff

## For Andrew

**Fixed and live since 2026-12-31:** nobody can write their own Live Trivia or Speed Trivia score any more. Only our server records answers. Players see no difference, and it costs nothing.

**Nobody seems to have used it.** All 877 Live Trivia answers since June add up: right answers 10 points, wrong answers 0, each one on a real question in a real game. Of 4,014 Speed Trivia answers, 4 are marked right although they don't match today's answer. They come from 4 players on 2 questions, months apart, so the answer was most likely corrected afterwards. I can't prove that. Nothing was changed.

**Two more faults found on the way, both live, both waiting for your OK:**

1. **CR1.7: Bingo and some other games have the same gap.** Someone technical could give themselves a winning Bingo card with any number of points. No sign of it: all 20 Bingo cards on record lost. Same small fix, no cost.
2. **CR1.8: Category Blitz points are missing from the weekly, monthly and yearly leaderboards, and from its own.** All-time totals are right. Standings will change on the day it's fixed.

## For the next agent

### 1. Next phase

**CR1.7** (Opus 5.6 / high), once Andrew says yes, then **CR1.8** (Sonnet 5.6 / medium), which can share its PR. Both have full steps in the plan. Out of scope: the redesign itself. Then CR1.3, CR1.4 (Opus 5.6 / high) and CR1.5 (Sonnet 5.6 / medium) on this branch, then Phase 9.

### 2. Starting state

- PR #144, branch `fix/trivia-answers-server-only`, from `main` at `fbb1d8ba`. Merged to `main` 2026-12-31 as `55fba015`. `main` is merged into this branch.
- Migration `20261231150736_trivia_answers_server_only_writes.sql` is applied to production (2026-12-31, about 10:13 Eastern), before the PR.
- This branch, `feat/live-trivia-phone-hierarchy` (worktree `.claude/worktrees/lt-phone-hierarchy`), is **local only. Don't push it until CR1.7 is live**: the repository is public, and the plan and this note describe the hole.
- No rows were changed.
- **Undo**, as a new migration:

```sql
grant insert, update, delete, truncate, references, trigger
  on table public.live_showdown_answers, public.trivia_answers, public.user_seen_questions
  to anon, authenticated;
create policy "Users can insert own live showdown answers" on public.live_showdown_answers
  for insert with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can insert own trivia answers" on public.trivia_answers
  for insert with check (user_id in (select id from users where auth_id = auth.uid()));
create policy "Users can insert own seen questions" on public.user_seen_questions
  for insert with check (user_id in (select id from users where auth_id = auth.uid()));
```

### 3. Decisions

- Andrew approved CR1.6 on 2026-12-31 by asking for it.
- `user_seen_questions` went into the same migration (step 4 of CR1.6 asked): no browser code writes it, so closing it costs nothing.
- "Admins can manage live showdown answers" stays. The write permission is gone for every phone, so it only affects reading.
- Bingo and the others were not fixed: Andrew was asked about the trivia tables only.

### 4. Files

- `supabase/migrations/20261231150736_trivia_answers_server_only_writes.sql`: one `revoke` per table, three dropped policies.
- `tests/player-table-write-lockdown-contract.test.ts`: three new `LOCKDOWNS` entries; it finds the `revoke` by table name, so one file can hold several; no browser file may name any table on the list.
- `scripts/test-player-write-lockdown-sql.cjs`: the same proof for the three tables (`TRIVIA_TABLES`).

### 5. Facts and traps

- **`lib/categoryBlitz.ts` holds a NUL byte, so plain `grep` skips it silently.** Use `grep -a`. It is the only such file in `app`, `components` and `lib`.
- `supabase migration list` and `db push` go to the local database unless you add `--remote=pkmxupsayzshvpirkaav`.
- `lib/leaderboard.ts` turns a failed read into "no points" without a log line. That's how CR1.8's fault stayed hidden.

### 6. Testing

Commands: `npm run test:player-write-lockdown-sql`, `npm run test`, `npm run lint`, `npx tsc --noEmit`.

| Check | Result |
|---|---|
| Contract test before the migration existed | 3 failed (the new tables), 9 passed |
| Contract test after | 12 passed |
| SQL check on a throwaway database | Before: a signed-in player can write all three tables. After: refused for both player roles; own rows still readable; the server still writes |
| Full suite, 60 s limit per test | 12,061 passed, 13 skipped, no failed test. Vitest still ended with an error: a timer in `lib/venueGameTransition.ts:182` fired after `tests/components.crowd-sourced-tutorial.test.ts` had finished. That file alone: 22 passed |
| Lint and typecheck | Clean |
| Production, after the migration | `anon` and `authenticated`: read only, on all three tables. `service_role`: everything, as before |
| CI on PR #144 | Build, lint and all three test jobs passed (run `52988486762`) |

**Not checked:** a real answer in a real game since the change. No one had played between the migration and this check. Garden State Bar's game on Thursday 2026-12-31 at 3 PM Eastern is the first chance. Read only:
`select count(*) from live_showdown_answers where answered_at > '2026-12-31 15:13+00'` should be above 0 if anyone answered.

### 7. Waiting on Andrew

His OK for CR1.7, CR1.8, CR1.3 to CR1.5, and CR-LT1.

### 8. First steps

Read CR1.7 in the plan. `git fetch`, then branch `fix/game-tables-server-only` from `origin/main`. Add the tables to `LOCKDOWNS` and see the test fail.
