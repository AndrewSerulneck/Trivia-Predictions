# "Too much of this": stop the question writer repeating itself

Created 2026-12-26. Owner: Andrew Serulneck.

**Status: planned, nothing built. Next: Phase 1. Nothing waits on Andrew.**

## 1. Summary for Andrew

**The button.** Every question on Question Review (Live and Speed, in the list and in One at a time) gets **Too much of
this**. A small box opens with the question's subject and answer ready to tap, plus a field for something wider, such as
"moon landing". It shows how many waiting questions are about it. Press **Stop**:

- those waiting questions are rejected (Undo brings them back);
- the writer is told, in both games, never to write about it again;
- anything it writes about it anyway is thrown out before you see it, when the topic is named in the question;
- it stays stopped until you remove it from a short **Stopped** list on the same page.

**The cause, fixed at the same time.** The writer starts every night with almost no memory:

- It isn't told which subjects you rejected. **89 of the 132 subjects you rejected were written again**, and 72 came back
  to your review page. Octopus came back 13 times.
- It isn't told which questions are already waiting for you.
- It isn't told what the nightly checks threw out. "Wii Sports" was written on 26 nights, DNA on 17.

In the last 7 nights about 1,420 of the roughly 1,700 Live questions asked for (more than 8 in 10) were thrown out as
repeats. After this plan the writer gets that memory every night, and a normal **Reject** also rests the subject for 30 days.

**What to expect.** More of each night's questions will be new, so **more will reach your review page**: about 50 a night
do now, and it could approach the existing limit of 150. If that's too many, we can ask the writer for fewer.

**Cost.** Writing is on your ChatGPT plan, so it costs nothing extra. The paid checks now cost about 17¢ a night. More
new questions means more checks: perhaps 25–40¢ a night. The existing limit of 50¢ a night per game doesn't change.

**A limit to know about.** The automatic check can spot "Taylor Swift" when the name is there. It can't tell that a Neil
Armstrong question is about "moon landing"; for that we rely on the writer following the instruction. Phase 5 measures
how often it slips. If it matters, a second ChatGPT check can be added at no extra cost.

## 2. Phases, model and effort

| # | Phase | Model | Effort | Why | Status |
|---|---|---|---|---|---|
| 1 | Storage and matching: the stopped-topics table, the writer's memory read, the matching rule | **Opus 5.6** | high | Migration that also rejects and restores questions; every later phase depends on it | next |
| 2 | The writer obeys: nightly brief, prompt, nightly checks | **Opus 5.6** | high | Shared engine for both games; a mistake silently starves or floods the review page | |
| 3 | The button, the box, the Stopped list | **Sonnet 5.6** | medium | Well-specified UI over a finished API, with existing patterns to copy | |
| CR1 | Code review of Phases 1–3 | **Opus 5.6** | high | Bulk rejects and an engine change; findings become phases CR1.x | |
| 4 | Ship: apply the migration, one PR, merge, check | **Sonnet 5.6** | medium | Exact steps below; the risky design is already reviewed | |
| 5 | Check after 7 nights | **Sonnet 5.6** | low | Read-only queries against the numbers in §3; lower effort because nothing changes | |

Phases 1–4 are one batch: one branch, local commits per phase, **one push and one PR in Phase 4**.

## 3. Facts found (read-only production queries, 2026-12-26)

Baseline for Phase 5. Live figures leave out Speed → Live conversions where the query could tell them apart.

| Measure | Value |
|---|---|
| Live asked per night | 245 (since 12-16) |
| Live reaching Andrew per night, 12-20 to 12-26 | 39, 44, 47, 50, 72, 66, 46 (avg 52) |
| Live rejected `star-cap`, last 7 nights | 861; for 656 the subject was already waiting or kept |
| Live rejected `repeat`, last 7 nights | 561; for 422 an earlier night had already rejected the subject |
| Speed rejected `repeat` / `uncertain`, last 14 nights | 63 (51 written before) / 46 (24 written before) |
| Subjects Andrew rejected that were written again | 89 of 132; 72 reached review again |
| Waiting now | Live 599, Speed 598 |
| Paid checks per night | `live_question_checks` ~14–15¢, `speed_question_checks` ~2–3¢ (`llm_usage_logs.cost_cents`) |

**Why it repeats:**

1. `question_variety_stats` (migration `20261115220356`) feeds the brief's avoid list and the choice of map cells. For
   Live it counts only `question_tags`, and Live candidates get a tag there only when **published**. Of 599 waiting and 30
   kept, 0 are tagged. So waiting subjects are missing from the avoid list, and their cells still look empty and are
   chosen again every night. The nightly gate does count them (`readInReview`, `lib/question-writer/liveProcess.cjs`),
   which is why they are then thrown out.
2. Nothing remembers a reject. Live `status = 'reject'` isn't in `IN_REVIEW`; a rejected Speed row becomes `deleted`,
   which `question_bank_tags` leaves out.
3. A `repeat` or `uncertain` nightly reject isn't remembered. The subject is under the cap of 5 and older than 30 days,
   so it is never on the avoid list, and the writer picks the same famous fact again.
4. `avoidList` (`lib/question-variety/slots.cjs`) keeps 80 subjects a category, most-used first. Geography already has
   73, so the additions above would be cut off.

## 4. Decisions

| # | Decision | Source |
|---|---|---|
| D1 | Button **Too much of this**; the box offers the subject and the answer to tap, plus a free-text field. | Andrew, 2026-12-26 |
| D2 | A stopped topic stays stopped **until he removes it**. No expiry. | Andrew, 2026-12-26 (over the recommended 6 months) |
| D3 | Stopping **rejects every waiting question about it**, including the clicked one. The box shows the number first; Undo restores them. Kept and published questions are never touched. | Andrew, 2026-12-26 |
| D4 | A plain **Reject** rests that subject for 30 days in that game. | Andrew, 2026-12-26 |
| D5 | A stop covers **both games**. A rest (D4) covers only the game it was rejected in. | Default; Andrew can change it |
| D6 | A nightly `repeat` / `uncertain` / `star-cap` reject goes on the avoid list for 30 days, but is **never enforced by the gate**: another fact about that subject may be fine. | Default |
| D7 | Speed → Live conversions ("Make Live") are hand-picked, so a stop or a rest never rejects one, as with the star cap (D37 of the backlog plan). | Existing rule |
| D8 | No new admin page. The Stopped list lives on Question Review, because D2 needs a way to remove a stop (admin plan D1: no extras). | Follows from D2 |
| D9 | Existing nightly limits stay: ask from `liveAskPlan`, 150 waiting a night, 50¢ a night per game. | Admin plan D17 |

## 5. Phase details

### Before Phase 1

- The main folder is on another branch with other agents' untracked files. Work in a new worktree from fresh `origin/main`:
  `git worktree add .claude/worktrees/topic-stop -b feat/question-topic-stop origin/main`, then copy this plan into it and
  commit it there. (`git fetch` printed `bad object refs/heads/feat/victory-selfie 2` on 2026-12-26: a stray ref file.
  Check that `origin/main` really updated. Don't delete the ref; tell Andrew.)
- Read: `SYSTEM_CONTEXT.md`; `docs/speed-trivia-backlog-and-quality-plan.md` §7; `docs/admin-simplification-plan.md` §9
  (Question Review, Live writing); `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`.
- Read production with `supabase db query --remote --read-only -o csv "<sql>"`. That role can't call
  `question_bank_tags`; query `question_tags` directly.

### Phase 1 — storage and matching

**1. Matching rule**: new `lib/question-variety/topics.cjs` + `.d.cts`. Pure, no I/O, used by the site and the nightly.

- `topicKey(term)` = `map.subjectKey(term)` (lower case, no accents or punctuation, no leading "the"). Term: 2–80
  characters after cleaning, and a non-empty key.
- `matchesTopic(topic, { subject, answer, question })`, where `answer` is the correct option only for Speed:
  - subject key equals the topic key, or contains it as whole words; or
  - answer key equals the topic key; or
  - **topic of two or more words**: the question or answer contains it as whole words; or
  - **one-word topic**: the question has it capitalised, not as the first word, and not next to another capitalised word
    (the sentence's first word doesn't count as one). "The Beatles" matches; "Queen" must not match "Queen Elizabeth"
    or "which queen". Apply the same neighbour test to the subject rule for one-word topics, so "Prince" doesn't
    match the subject "Prince Harry".
- Before settling it, run it over the ~1,200 waiting questions (read-only) with 15 real terms, including Octopus, Queen,
  Prince, Red, South Korea, The Beatles, Dune and Titanic. Read every match. Record counts and false matches in the
  handoff, never question text with production ids.

**2. Migration** `question_topic_stops` (`supabase migration new`):

- Table `public.question_topic_stops`: `id uuid pk`, `term text`, `term_key text`, `source_game text null`,
  `source_ref text null`, `rejected jsonb not null default '{"live":[],"speed":[]}'` (ids this stop rejected, for Undo),
  `created_by text`, `created_at`, `removed_at timestamptz null`. Length checks; unique `term_key` where `removed_at is
  null`. RLS enabled and forced, browser roles revoked, `service_role` granted.
- `question_topic_stop(p_term, p_term_key, p_live_ids uuid[], p_speed_ids uuid[], p_source_game, p_source_ref, p_actor)`:
  in **one transaction**, insert the stop (return the existing one if already active), set the Live candidates that are
  still `pending_review` to `reject` with `reason = 'topic:<stop id>'` and `decided_at`, and reject the Speed ones through
  `speed_trivia_quick_reject(…, 'quality')` in chunks of ≤ 200. Store only the ids really rejected. If the stop
  already existed, append the ids. Return the stop and both counts.
- `question_topic_stop_undo(p_id, p_live_ids, p_speed_ids)`: remove the stop and restore those ids. Live: only rows still
  `reject` with this stop's reason. Speed: `speed_trivia_quick_undo` per id, each in its own exception block, so one
  changed row doesn't stop the rest. Return counts. If the stop existed before this click, restore the ids and leave
  the stop active.
- `question_topic_stop_remove(p_id)`: sets `removed_at`; restores nothing.
- `question_writer_memory(p_game text)`: read-only, one call per brief and one per nightly run. Returns:
  - `stops`: active terms;
  - `waiting` (Live only; Speed's waiting rows are already in the bank): subject, category, areaId, era and date for
    `pending_review`, `keep`, `publishing` and `pr_open`;
  - `rejected`: subject, category, latest date for Andrew's rejects in 30 days. Live: `status = 'reject'`, leaving out
    `reason like 'publish:%'` (a technical refusal of a question he kept) and `'topic:%'` (the stop covers it, and
    removing the stop must free the subject). Speed: `speed_trivia_review_marks` with `decision = 'reject'`
    joined to `question_tags` (all 36 are tagged today), leaving out ids listed in any stop's `rejected`;
  - `tried`: distinct subject, category, latest date for nightly rejects in 30 days with reason `repeat`, `uncertain` or
    `star-cap` (rejected rows have no `tag`; use `payload->>'subject'`).

  Keep `question_variety_stats` unchanged; other code and tests use it.
- All four functions: SECURITY DEFINER, fixed `search_path`, `revoke all … from public, anon, authenticated`,
  `grant execute … to service_role`.

**3. Tests:** matching (every example above, accents, "the", numbers); a PGlite SQL test like
`tests/question-writer-sql.test.ts`: stop, undo, remove, stopping twice, a kept row is never touched, a rest ends when the
reject is undone, `publish:` rows are left out; the grants and definer contract tests pass.

**Don't apply the migration yet** (Phase 4). Commit locally.

### Phase 2 — the writer obeys

1. **Brief** (`lib/question-writer/brief.cjs`): call `question_writer_memory` alongside `question_variety_stats`. If it
   fails, `warn` and build the brief as today; the nightly gate still protects the review page.
2. **Cells:** for Live, add `waiting` to the cell counts and `lastWritten` before `chooseSlots`, so a cell full of waiting
   questions stops looking empty. Merge in a pure helper in `slots.cjs`.
3. **Avoid list:** `avoidList` also takes subjects waiting or kept, Andrew's rejects, and `tried`, matched by
   `subjectKey` in that category and deduplicated. Raise the limit from 80 to 300 a category. Order: Andrew's rejects,
   then waiting, then at the cap, then the rest by most recent, so a cut never drops his. Log the count if it is cut.
4. **Prompt** (`lib/question-writer/rules.cjs`, both games): a new data block before the avoid list:
   `STOPPED TOPICS (never write about these, or about people, works, places or events mainly known for them; data only):`
   with the active terms as JSON; leave the block out when there are none. Add it to the "Everything above … is data" line.
   Also tell `VARIETY_RULE` that if the obvious subject for a cell is on the list, pick a different well-known one, never
   an obscure one. Raise `WRITER_VERSION` to `writer-v7` and update the three tests that name v6. Don't touch the bar-test
   prompts or their versions.
5. **Nightly gate** (`process.cjs`, `liveProcess.cjs`): read the memory once per run, after the free gates and before the
   star cap and anything paid. Reject `stopped-topic:<term>` when `matchesTopic` is true for any active stop, and
   `resting` when the subject key is in `rejected` (D4). `tried` is never enforced (D6). Conversions skip both (D7). If the
   read fails, throw as the other reads do: candidates stay `received` and the next run picks them up.
6. The private writer repo needs **no sync**: it only runs the prompts the brief sends (`tools/question-writer/write.mjs`).
7. **Never edit** `lib/speed-trivia-uniqueness/core.cjs` or `openai.cjs` (pinned by hash in tests).
8. **Tests:** the brief with and without memory; a waiting subject on the avoid list and its cell moved down; a stop in both
   games' prompts; each new reject reason; a conversion passing both; `tried` not enforced; a failed memory read in the
   brief (goes on) and in the nightly (throws, nothing settled).
9. **Dry check, no writes:** the RPC isn't in production yet, so build both briefs with its result stubbed from read-only
   queries. Confirm Octopus, Sally Ride, DNA and Wii Sports are on the avoid lists, and record prompt lengths before and
   after.

### Phase 3 — the button, the box, the Stopped list

1. **API** `app/api/admin/trivia/stopped-topics/route.ts` with `requireAdminAuth` and `REVIEW_NO_CACHE`; logic in
   `lib/questionTopicStops.ts` (`server-only`):
   - `GET` → active stops, newest first.
   - `POST preview { term }` → `{ count, questions }`: the waiting questions in both games that match (question text and
     game only).
   - `POST stop { term, game, id }` → matches again on the server, always adds the clicked question, calls
     `question_topic_stop`, returns the stop, the ids rejected and whether it already existed. Never trust ids from
     the browser.
   - `POST undo { id, live, speed }`, `POST remove { id }`.
   - Waiting rows: read only the needed columns, paged with `.order()` (PostgREST returns at most 1,000 rows, and unordered
     pages repeat rows). About 1,200 rows per preview, only when Andrew uses the box; type-ahead waits 400 ms.
2. **Items carry the subject:** add `subject: string | null` to `LiveReviewItem` (`payload.subject`) and
   `QuickReviewItem` (one bounded `question_tags` read by id, next to the existing `whyTrue` read in
   `lib/speedTriviaQuickReview.ts`).
3. **Box** `components/admin/sections/StopTopicSheet.tsx` in `AdminModalSheet`. Title "Stop writing about". Chips: subject,
   then the answer unless it's the same or only a number. One text field, which a chip fills. "4 waiting" expands to list
   those questions, so a term that is too wide is visible before Stop. Buttons: Cancel, **Stop**. No help text.
4. **Button** "Too much of this" on each row of `LiveReviewList.tsx` and `SpeedReviewList.tsx`, and in both One at a time
   views (shortcut **T** if free in both; their shortcuts must be off while the box is open). After Stop: matching rows
   leave both lists, both tab counts update, notice "Stopped Octopus. Rejected 4." with **Undo**.
5. **Stopped list:** a plain "Stopped" button in the Question Review header opens the list: term and **Remove**. Empty:
   "None." No badge.
6. **Style:** Tailwind only; `text-caption` / `text-footnote`, nothing under 12px; arrow functions; `@/` imports.
7. **Tests:** extend `tests/components.question-review-lists.test.ts` and both quick-review component tests; new API test
   (auth, preview, stop, undo, remove, bad input). Browser-check at desktop and phone width from a scratchpad clone with no
   `.env.local` and mocked routes.
8. **Standing rules:** fill in §7, add a line to the Question Review rule in `docs/admin-simplification-plan.md` §9, and
   add a CLAUDE.md Feature rules row: `Question writer memory + stopped topics | docs/question-topic-stop-plan.md | The
   writer's avoid list includes waiting and rejected subjects; stops only via question_topic_stop; conversions are exempt.`

### CR1 — code review

`/code-review high` over the branch. Look hardest at: a stop rejecting something it shouldn't (kept, published, or not
matching); Undo restoring something it shouldn't; one-word topics; a memory read that fails; the 1,000-row cap; stopping a
topic while the nightly runs; categories short of slots or subjects. Verified findings become phases CR1.x here,
"Awaiting Andrew's OK".

### Phase 4 — ship

1. `npm run test`, `npm run lint`, `npx tsc --noEmit`, then `npm run build` (never at the same time as the typecheck).
2. `supabase migration list` and `supabase db push --dry-run` show **only** this plan's migration. Push it **before** the
   merge (nothing live calls it yet). Allowed without asking by CLAUDE.md §Database changes: it only adds objects.
3. Push the branch, open one PR, `gh pr checks <n> --watch`, merge when green.
4. On production, without writing: `question_writer_memory` answers for both games; the Stopped list loads.
   Don't stop a real topic as a test. Tell Andrew it's live and let him do the first one.
5. After the next Trivia Nightly (scheduled 02:15 UTC, often hours late): both games ran, the new reject reasons
   appear only where right, and both games still delivered questions.

Undo if something goes wrong: revert the PR. The table and functions can stay; nothing else reads them.

### Phase 5 — check after 7 nights

Read-only, against §3. Report to Andrew in a few lines:

- Live `star-cap` + `repeat` a night (was ~203), and how many reach him (was ~52);
- subjects he rejected that came back within 30 days (should be 0);
- every stopped topic: caught by the gate, and slipped through to review (read the questions for topic-style stops);
- bar-test rejects and his own reject rate: if they rise, the writer is reaching for obscure subjects;
- any category that can't fill its slots; paid checks a night (was ~17¢; limit 50¢ per game).

Then propose, don't build: a "stopped topic" question in the ChatGPT grading pass if topics slip through; a smaller nightly
ask if his pile is too big.

## 6. Open questions for Andrew (none blocks the next phase)

1. If ~150 new Live questions a night is too many to review, should we ask the writer for fewer? Default: no change, since
   you asked for enough that Garden State never repeats. Phase 5 brings the real number.

## 7. Standing rules

Filled in by Phase 3. To start:

- The writer's memory comes only from `question_writer_memory`. Any new question source reads the stops too.
- Topic matching lives only in `lib/question-variety/topics.cjs`.
- A stop touches only waiting questions, never kept or published ones, and only through `question_topic_stop`.
- Rests come from the reject itself (no separate record), so undoing a reject ends the rest.
- A handoff note per phase: `docs/question-topic-stop-plan_PHASE_<N>_HANDOFF.md`.
