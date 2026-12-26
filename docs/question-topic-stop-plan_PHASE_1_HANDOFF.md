# Question topic stop: Phase 1 handoff (storage and matching)

2026-12-26. Done by Opus 5.6 / high, as the plan names.

## For Andrew

The foundation for **Too much of this** is built: where stopped topics are kept, the rule that decides whether a question is
about one, and the list of what the writer should remember. **Nothing is live and nothing has changed for you yet.** The
button comes in Phase 3 and it all ships in Phase 4.

- **A Speed question you already kept is left alone.** 499 of the 598 Speed questions the plan called "waiting" are ones you
  kept that the overnight check wasn't sure about (the "Needs a look" list). A stop only clears the 99 you haven't decided,
  unless you press the button on a Needs a look question itself.
- **A mention counts.** Stopping "Titanic" also rejects a question that only names the film, such as "Ben-Hur's record was
  later matched by Titanic". The box will list the questions before you press Stop.

Nothing is needed from you.

## For the next agent (Phase 2)

### 1. Goal and scope

Phase 2 makes the writer obey: plan §5 "Phase 2" (brief, cells, avoid list, prompt, nightly gate). Out of scope: any UI or
API (Phase 3), applying the migration, pushing (Phase 4).

### 2. Starting state

- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, from `origin/main` `6c54a3f6`. Two local
  commits (the plan, then Phase 1). **Not pushed.** `node_modules` is in place.
- **Migration `20261226151622_question_topic_stops.sql` is not applied.** Production was only read. No data changed.
- An untracked older copy of the plan sits in the main folder's `docs/`. The branch copy is the current one.

### 3. Decisions made here

| Decision | Why |
|---|---|
| Rows carry the stop's id (`topic:<id>` in Live `reason`, Speed mark `note`) instead of a `rejected` list on the stop | One record, always current. A list goes stale when a row is undone and decided again, and Undo could then reverse a newer decision |
| Undo takes `p_existed` | The planned signature couldn't tell a new stop from one that already existed |
| D10: queued and Needs a look Speed rows count as kept | D3. Their status is still `pending_review`, so `speed_trivia_quick_reject` alone would have rejected them |
| The clicked question may be a conversion or Needs a look | He pressed the button on it; D7 protects conversions he didn't choose |
| `liveDecide` / `liveDecideMany` now write `reason: null` | A row rejected by a stop or refused by Publish kept that reason through Undo, so a later plain Reject would never have counted as a rest (D4) |
| A topic that is only a number never matches by answer | Otherwise "1984" stops every question whose answer is that year |

### 4. Files

- `lib/question-variety/topics.cjs` + `.d.cts`: `cleanTopic(value)` → `{term, key}` or null; `topicKey(term)`;
  `matchesTopic(topic, {subject, answer, question})`. For Speed, `answer` is the correct option's text.
- `supabase/migrations/20261226151622_question_topic_stops.sql`: the table and four functions; the header explains the rules.
- `lib/liveTriviaReview.ts`: `decided()`, used by both decide functions.
- Tests: `tests/lib.question-variety-topics.test.ts`, `tests/question-topic-stops-sql.test.ts`, one case in
  `tests/api.admin.live-review.test.ts`.

### 5. Facts and traps

- **`supabase migration new` hangs** when run by an agent: it creates the file, then waits for SQL on stdin. Add
  `</dev/null`. (CLI 3.7.0.)
- **`git fetch` fails** with `bad object refs/heads/feat/victory-selfie 2` and leaves `origin/main` old. The stray file is
  still there. This works without touching it:
  `git -c transfer.hideRefs="refs/heads/feat/victory-selfie 2" -c fetch.hideRefs="refs/heads/feat/victory-selfie 2" fetch origin main`
- The worktree isn't linked to Supabase. Read with
  `supabase db query --remote=pkmxupsayzshvpirkaav --read-only -o json "<sql>" </dev/null`; rows are under `.rows`.
- `tried` groups by lower-case text because SQL has no `subjectKey`. Deduplicate all lists with `map.subjectKey`.
- **`tried` holds 813 Live subjects**, against the planned avoid-list limit of 300 a category. Check each category's count
  before relying on that limit; Andrew's rejects and waiting subjects go first, so they are safe.
- The Wii Sports repeats are Speed, not Live. Sally Ride and DNA are Live `tried`; Octopus is Live waiting, rejected and
  tried. Use that for Phase 2's dry check.

Matching over the 1,197 waiting Speed and Live questions (both Speed groups), every match read:

| Topic | Matches | Note |
|---|---|---|
| Octopus, Dune, DNA, South Korea | 2, 1, 2, 4 | right |
| Queen, Prince, Jordan, Harry | 1, 0, 0, 0 | skips Queen Victoria, Queen of Jazz, Prince Harry, Michael B. Jordan, Harry Potter |
| Titanic | 2 | both only mention it |
| Red | 7 | too wide: red blood cells, red dwarf, red card, and "red" as an answer |
| Cat | 2 | one is an idiom whose answer is "Cat" |
| Apple, Spider, World War II | 1, 2, 3 | right |
| New York | 9 | wide by nature (Mets, Studio 54) |
| The Beatles | 0 | none waiting; 32 right matches in the question bank |

Also read against the 8,361 questions in the two repo banks for Queen, Prince, The Beatles, Dune, Titanic, Apple, Jordan, U2,
Kiss, Friends, Mercury and Eagles. Known wrong matches: "The Queen" (film), "The Prince" (Machiavelli), "Garfield and
Friends", and "Queen of what genre?".

### 6. Verified

- `npm run test` (774 files, 11,177 tests), `npm run lint`, `npx tsc --noEmit`: all pass. The full suite takes about 3 minutes;
  run it in parallel with lint and typecheck.
- The memory query, run read-only on production as plain SQL (without `stops`): Live 28 ms, 190 KB (629 waiting, 125
  rejected, 813 tried); Speed 6 ms, 12 KB (22 rejected, 99 tried). It runs a few times a day, so the cost is negligible.
- **Not verified:** the functions on real Postgres (only PGlite), and two sessions stopping a topic at once.

### 7. Open questions for Andrew

None that block Phase 2.

### 8. First steps

1. Read plan §5 Phase 2, then `lib/question-writer/brief.cjs`, `lib/question-variety/slots.cjs`, `process.cjs` and
   `liveProcess.cjs`.
2. Start with the pure helper in `slots.cjs` that merges `waiting` into the cell counts, with its test.
3. Model / effort: **Opus 5.6 / high**.
