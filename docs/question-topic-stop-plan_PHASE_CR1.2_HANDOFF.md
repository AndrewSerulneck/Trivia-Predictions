# Question topic stop: CR1.2 handoff (matching)

2026-12-26. Done by Opus 5.6, as the plan names. Andrew asked for this phase by name, which was its OK.

## For Andrew

**Too much of this** now rejects fewer wrong questions. Stopping "1984" no longer takes the 1984 Summer Olympics, stopping
The Who no longer takes "…Who is he?", and a topic that comes down to one letter ("C++") is refused. **Nothing is live and no
data changed.** Needed from you: an OK for CR1.3 (undo after a lost reply) and CR1.4 (the nightly's 1,000 limit).

## For the next agent (CR1.3, once Andrew OKs it)

### Scope and state

- CR1.3: plan §5 "Phase details — CR1.3" (F7). Model / effort: **Opus 5.6 / high**. It edits the unapplied migration
  `20261226151622_question_topic_stops.sql`, the API, `stopTopic` and `StopTopicSheet`. Out of scope: the nightly (CR1.4),
  applying the migration, pushing (Phase 4).
- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, local commits only, **not pushed**. Migration
  **not applied**. No production data read or touched in this phase.

### Changed

- `lib/question-variety/topics.cjs`: `cleanTopic` needs a key of 2 characters (F6); `matchesTopic` lets a number match only a
  whole subject (F4); `standsAlone` has `opensSentence`, so a word opening a later sentence or a quotation of several words
  isn't a name (F5).
- `tests/lib.question-variety-topics.test.ts`: the plan's cases and a few more. The three tests holding them failed first.
- **Departure from the written fix:** after a colon, only an ordinary word (`OPENERS`) opens a sentence. The written version
  lost "Which country is larger…: Turkey or Pakistan?".

### Traps

- "Dr. Dre" has never matched the topic "Dre" ("Dr" reads as part of the name). Unchanged; "Dr. Dre" itself works.
- Known misses, accepted: a one-word name that opens a later sentence or a longer quoted title is found only through the
  subject or answer. "It" still matches "Single Ladies (Put a Ring on It)" (plan, "Not worth a phase").
- A one-letter band ("The X") can't be stopped by name.

### Verified

- Old and new rule compared over all 8,361 bank questions (`data/live-trivia/categories`, `data/trivia/categories`) for 35
  names, reading every lost match: The Who 12 → 5, It 32 → 13, Friends 22 → 21 ("Friends in Low Places"), the other 32
  unchanged, nothing gained. Every lost match was wrong. The bank files hold no subjects, so the number rule is covered by
  the unit tests only.
- The 9 test files that touch topics, stops, the writer and the review lists: 203 pass. Lint and `tsc --noEmit` clean.
- Full suite: green, 11,224 passed, 13 skipped, in three parallel shards (2 min 21 s). An earlier run at a load near 80 failed
  in many database and nightly tests; none failed on the quiet machine.

### First steps

1. `supabase migration list`: confirm `20261226151622` is still not applied.
2. Write the failing SQL and component tests from the plan, then edit the migration.
3. For the full suite, check `uptime` first: other sessions run theirs too, and a loaded machine gives false timeouts. When
   it is quiet, split it: `npx vitest run --shard=1/3 --maxWorkers=3`, and 2/3 and 3/3 beside it.
