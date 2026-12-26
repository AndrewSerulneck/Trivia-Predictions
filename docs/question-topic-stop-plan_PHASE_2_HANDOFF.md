# Question topic stop: Phase 2 handoff (the writer obeys)

2026-12-26. Done by Opus 5.6 / high, as the plan names.

## For Andrew

The question writer now has a memory. Each night it will be told which topics you stopped, which subjects you rejected in the
last 30 days, which are already waiting for you, and which it was turned down for as repeats. If it writes about a stopped or
recently rejected subject anyway, the question is thrown out before you see it, before any paid check.

**Nothing is live yet.** The button is Phase 3 and everything ships in Phase 4. Tried on today's real data: Octopus, DNA and
Sally Ride are now on the Live writer's list of subjects to avoid, and Wii Sports on Speed's. Before, only Sally Ride was
(and Octopus for Speed only).

Nothing is needed from you.

## For the next agent (Phase 3)

### 1. Goal and scope

Phase 3 is the button, the box and the Stopped list: plan §5 "Phase 3". Out of scope: the writer, the nightly, applying the
migration, pushing (Phase 4).

### 2. Starting state

- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, from `origin/main` `6c54a3f6`. Three local commits
  (plan, Phase 1, Phase 2). **Not pushed.** `node_modules` is in place.
- **Migration `20261226151622_question_topic_stops.sql` is not applied.** Production was only read. No data changed.
- **Phase 4 must apply the migration before the merge.** The nightly gate throws when `question_writer_memory` is missing, so
  merged code without the migration would stop both games' nightly processing (candidates stay `received`; nothing is lost).

### 3. Decisions made here

| Decision | Why |
|---|---|
| A stopped topic is never shown to the writer as a "good example" | The examples are recent questions; one about a stopped topic would contradict the instruction |
| A seasonal event whose name matches a stop gets no slot that night | The slot would ask for the very thing that is stopped, then be thrown out |
| A result without all four lists counts as a failed read | A missing list must never read as "nothing is stopped" |
| Live runs with only conversions skip the memory read | Conversions are exempt (D7), so a failed read shouldn't hold them up |

### 4. Files

- `lib/question-writer/memory.cjs` (new): `readWriterMemory(client, game)` throws on failure; `memoryGate(memory)` returns a
  function giving `stopped-topic:<term>`, `resting` or null; `EMPTY_MEMORY`.
- `lib/question-variety/slots.cjs`: `withWaiting(cells, waiting)`; `avoidList(..., { memory, onCut })`; `AVOID_LIMIT` = 300.
- `lib/question-writer/brief.cjs`: reads the memory next to the stats; a failure warns and the brief goes out without it.
- `lib/question-writer/rules.cjs`: the `STOPPED TOPICS` block, the extra `VARIETY_RULE` sentence, `writer-v7`.
- `lib/question-writer/process.cjs`, `liveProcess.cjs`: step 1b, after the free gates and before the star cap. When nothing is
  left, the report's `stopped` is `none-passed-memory`.
- Tests: `lib.question-writer`, `lib.question-variety`, `lib.question-variety-seasonal`, `scripts.question-candidates`,
  `scripts.live-question-candidates`, `api.question-writer`.

### 5. Facts and traps

- Dry check, old code against new, both built from read-only production data (memory query run as plain SQL, no stops; Live
  floors from the 2026-12-11 figures, so 208 Live slots instead of the real 245):

| | Before | After |
|---|---|---|
| Speed: all prompts, characters | 15,492 | 17,396 |
| Live: all 9 prompts, characters | 73,197 | 90,701 |
| Live: largest prompt, characters | 8,959 | 11,190 |
| Live avoid list, largest category (Geography) | 73 | 222 |
| Speed avoid list, largest category (Current Events) | 31 | 68 |
| Live: waiting questions per chosen cell | 2.64 | 2.39 |

- No list reached the 300 limit. If one does, the brief logs `avoid list for <category> is full; N left off`.
- Counting waiting questions changed only 21 of 205 Live cells: a night uses most of the map, so the avoid list does most of
  the work.
- Lists are per category. A subject waiting or rejected in one category isn't on another's list, but that is rare: 1 of 696
  Live subjects. The gates check every category.
- **For CR1 and Phase 5:** a stopped topic that is also a whole map area (say "Dinosaurs") still gets slots, and what they
  produce is thrown out. Switching the area off is the fix; nothing does it automatically.
- Questions rejected by a stop count as "not kept" in the Live keep rate (`readLiveKeepRate`), which raises the nightly ask. The ask
  is already at its cap (240 + 5), so nothing changes today.
- **Tests time out when another session is also running them** (load average 92 on 12 cores). Check `uptime` first. Two halves
  at once with `--maxWorkers=5` each works; rerun any timed-out file alone.

### 6. Verified

- All 775 test files pass: the full suite in two halves, then the 4 files that had timed out under load rerun with the
  default limits (171 tests, 45 seconds). None of the 4 is about this feature. `npm run lint` and `npx tsc --noEmit` pass.
- Replayed the last 3 nights' candidates through the gate (read-only, today's real rejects, three made-up stops). Resting would have
  held back 3 of the 113 Live questions now waiting, none of the 12 kept, and none of the 15 waiting Speed ones. Most of what it
  catches (61 Live) was already being thrown out later as a repeat or over the star cap.
- **Not verified:** the function on real Postgres, and whether ChatGPT follows the stopped-topics instruction for topics a
  name match can't catch ("moon landing"). Phase 5 measures that.

### 7. Open questions for Andrew

None that block Phase 3.

### 8. First steps

1. Read plan §5 Phase 3, then `docs/admin-simplification-plan.md` §9 (Question Review) and
   `docs/question-topic-stop-plan_PHASE_1_HANDOFF.md` §4 for the function results.
2. Start with `lib/questionTopicStops.ts` and its API route, then the box. Match questions only with `matchesTopic`.
3. Model / effort: **Sonnet 5.6 / medium**.
