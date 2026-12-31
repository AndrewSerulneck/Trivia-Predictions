# Live Trivia on the phone: CR1.1 and CR1.2 handoff

## For Andrew

**First: there is a second way to cheat, still open.** Someone technical who has joined a bar can write their own Live Trivia score straight into the database: any number of points, marked right. Those points count toward the weekly prize. I didn't try it, and I didn't look for signs that anyone has. Speed Trivia's answers have the same gap. It's the fault you had closed for Pick 'Em in November, and the fix is the same: one small database change, no cost. It's planned as **CR1.6** and waits for your OK.

**Fixed and live since 2026-12-30:**

- The correct answer no longer reaches any phone before the time is up.
- Nobody can answer, or forfeit, in another player's name.
- The question list, Speed Trivia's included, can't be read from a browser. Neither can the list for tonight's or tomorrow's game, which the review had missed.

Players see no difference. Someone whose sign-in has expired is told "Rejoin your venue to play."
**Not covered:** the questions and answers are still in the public code repository, which you chose to keep public.

## For the next agent

### 1. Next phase

**CR1.6** (Opus 5.6 / high), once Andrew says yes. The plan has its steps. Then CR1.3, CR1.4 (Opus 5.6 / high) and CR1.5 (Sonnet 5.6 / medium) on this branch, then Phase 9.

### 2. Starting state

- PR #143, branch `fix/live-trivia-answers`, commit `74f7b788`, merged to `main` and deployed.
- Migration `20261230210703_question_tables_server_only.sql` is applied to production.
- `main` is merged into `feat/live-trivia-phone-hierarchy` (worktree `.claude/worktrees/lt-phone-hierarchy`). That branch is **local only. Don't push it until CR1.6 is live**: the repository is public, and the plan and this note describe the hole.
- No data was changed.
- **Undo for the migration**, as a new migration:

```sql
create policy "Public can view trivia questions" on public.trivia_questions for select using (true);
create policy "Authenticated can view trivia session questions" on public.trivia_session_questions
  for select using (auth.role() = 'authenticated');
grant select on table public.trivia_questions, public.trivia_session_questions to anon, authenticated;
```

### 3. Decisions

- Andrew approved CR1.1 and CR1.2 on 2026-12-30 by asking for them.
- `trivia_session_questions` went into CR1.2's migration (C26): step 4 of CR1.2 says to look at it, and leaving it open left the question list open.
- `trivia_schedules` stays readable to signed-in phones: it holds times, not questions.
- C27 was not fixed, because it is a different table and Andrew hasn't been asked: CR1.6.

### 4. Files

- `lib/liveShowdownEngine.ts`: `toPublicQuestion(question, isRevealed)` sends no `options`, and `questionId` (the slug) only once the answer is on screen.
- `app/api/trivia/live/submit-answer/route.ts`: `resolveRequestUserId` first; 403 when it isn't the signed session's player.
- `app/trivia/live/page.tsx`: the picture's React key is `activeQuestion.id`.
- Tests: `tests/lib.live-trivia-public-question.test.ts`, `tests/api.trivia-live-submit-answer.test.ts`, `tests/question-tables-server-only-contract.test.ts` (fails if a later migration opens either table).

### 5. Facts and traps

- "The public key" is not the only outsider. Joining calls `signInAnonymously`, so every phone holds an `authenticated` session. Check policies for both roles.
- `supabase db push` refuses when production has a migration that is missing locally. That happened here with `20261230170000` (selfie filters), which is on `main` since PR #142. If it happens again: copy `supabase/` to a scratch folder, add the missing file from its branch, and use `supabase --workdir <folder> db push --remote=pkmxupsayzshvpirkaav`, `--dry-run` first, then `--yes`.
- Merging `main` here kept this branch's `app/trivia/live/page.tsx`, and `main`'s `SelfieCamera.tsx` with this branch's `SHARE_DESIGN_LABEL`. The closest-guess code needs every accepted answer, so `options` is on `LiveShowdownQuestionInternal` only. Never add it to `LiveShowdownQuestionPublic` or `toPublicQuestion`.
- `supabase migration new` waits for standard input in a script: add `</dev/null`.
- `supabase db query --remote=pkmxupsayzshvpirkaav --read-only -f file.sql` reads production without a link.
- Garden State Bar (`venue-garden-state-bar`) has a 14-round game every Wednesday, Thursday and Friday from 3 PM Eastern: a real game to look at.

### 6. Testing

Commands: `npm run test`, `npm run lint`, `npx tsc --noEmit`. Never run typecheck and build at the same time.

| Check | Result |
|---|---|
| New tests before the fix | 11 failed, 6 passed, for the expected reasons |
| New tests after the fix | 17 passed |
| Full suite in 2 shards, on the fix branch | 5,793 passed; 6,121 passed, 13 skipped; no failures |
| Lint and typecheck, on the fix branch | Both clean |
| CI on PR #143 (run `52841143111`) | Build, lint and all three test jobs passed. They waited in GitHub's queue for over an hour during a GitHub Actions incident |
| Migration on a throwaway PGlite database | Before: `anon` read `trivia_questions`, `authenticated` read both tables. After: both refused (42501); `service_role` still reads |
| Real route on a local server without `.env.local` | No cookie: 403. Another player's id: 403. Own cookie: passes the check, then 500 because no database was configured |
| Real page in Playwright, made-up game | Question and picture shown, answer sent, answer and Report shown on the reveal, no page errors |
| Production database after the migration | Public key refused on both tables; `venues` still 200; `/api/trivia` (Speed Trivia) still returns 15 questions |
| Production after the deploy, Garden State Bar's real game, 2026-12-30 about 19:16 to 19:25 Eastern | Answers open: no `options`, no `questionId`, no answer. Answer shown: `questionId` and the answer are there, still no `options`. `submit-answer` with a made-up player and no cookie: 403 |
| This branch after merging `main` | Lint and typecheck clean. No single full run was green: the Mac slept with its lid closed and tests timed out. Every failed file was rerun; the last run (186 files, all Live Trivia tests included, 60 s limits) had 3,357 pass and 2 fail. One was a renamed button in `tests/funny-selfie-sheet.test.ts`, fixed. The other, in `tests/components.question-review-lists.test.ts` (same as `main`), looks like timing, not proven: a different test fails each time. On their own, those tests passed 2 of 3 repeats; the third took 260 s instead of about 5, probably asleep, and one failed. Run the full suite once, plugged in with the lid open, before the push |

Not checked: a real answer from a real phone or from the phone apps. They load the same website, and Pick 'Em already relies on the same cookie.

### 7. Waiting on Andrew

His OK for CR1.6, for CR1.3 to CR1.5, and for CR-LT1.

### 8. First steps

Read CR1.6 in the plan. `git fetch`, then branch `fix/trivia-answers-server-only` from `origin/main`. Add both tables to `LOCKDOWNS` in `tests/player-table-write-lockdown-contract.test.ts` and see it fail.
