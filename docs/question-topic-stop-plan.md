# "Too much of this": stop the question writer repeating itself

Created 2026-12-26. Owner: Andrew Serulneck.

**Status: Phases 1–3 built and reviewed (CR1) 2026-12-26 on `feat/question-topic-stop` (local commits; not pushed, migration not
applied). The review found 8 things to fix. CR1.1 (F1–F3) and CR1.2 (F4–F6) are done 2026-12-26, CR1.3 (F7) and CR1.4
(F8) 2026-12-27. Next: Phase 4, ship. Handoff: `docs/question-topic-stop-plan_PHASE_CR1.4_HANDOFF.md` (earlier phases are beside it).**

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
| 1 | Storage and matching: the stopped-topics table, the writer's memory read, the matching rule | **Opus 5.6** | high | Migration that also rejects and restores questions; every later phase depends on it | done 2026-12-26 |
| 2 | The writer obeys: nightly brief, prompt, nightly checks | **Opus 5.6** | high | Shared engine for both games; a mistake silently starves or floods the review page | done 2026-12-26 |
| 3 | The button, the box, the Stopped list | **Sonnet 5.6** | medium | Well-specified UI over a finished API, with existing patterns to copy | done 2026-12-26 |
| CR1 | Code review of Phases 1–3 | **Opus 5.6** | high | Bulk rejects and an engine change; findings become phases CR1.x | done 2026-12-26 |
| CR1.1 | The box loads on the real database, can be retried, and never locks a list (F1, F2, F3) | **Sonnet 5.6** | medium | Small, exact fixes, each with a test already written out; F1's was tried on production | done 2026-12-26 |
| CR1.2 | Matching: numbers, second sentences, quotations, one-letter topics (F4, F5, F6) | **Opus 5.6** | medium | Shared rule that throws questions out unseen; medium because the fix is written and was tried on the whole bank | done 2026-12-26 |
| CR1.3 | A Stop whose reply is lost can still be undone (F7) | **Opus 5.6** | high | Changes the migration and the bulk reject | done 2026-12-27 |
| CR1.4 | The nightly sees every waiting Live question, not the newest 1,000 (F8) | **Opus 5.6** | medium | Nightly engine; one read, so not high | Done 2026-12-27 |
| 4 | Ship: apply the migration, one PR, merge, check | **Sonnet 5.6** | medium | Exact steps below; the risky design is already reviewed | |
| 5 | Check after 7 nights | **Sonnet 5.6** | low | Read-only queries against the numbers in §3; lower effort because nothing changes | |

Phases 1–4, with CR1.1–CR1.4, are one batch: one branch, local commits per phase, **one push and one PR in Phase 4**.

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
| Waiting now | Live 599, Speed 99 undecided (another 499 are ones Andrew kept that the overnight check marked "Needs a look"; corrected in Phase 1) |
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
| D10 | A Speed question he kept that is still queued or in "Needs a look" counts as **kept** (D3): a stop leaves it alone. The one question he pressed the button on is the exception: it is rejected even from Needs a look, or when it is a conversion (D7). | Phase 1 default, from D3 and D7 |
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
  - answer key equals the topic key (skipped when the topic is only a number: "1984"); or
  - **topic of two or more words**: the question or answer contains it as whole words; or
  - **one-word topic**: the question has it capitalised, not as the first word, and not next to another capitalised word
    (the sentence's first word doesn't count as one). "The Beatles" matches; "Queen" must not match "Queen Elizabeth"
    or "which queen". Apply the same neighbour test to the subject rule for one-word topics, so "Prince" doesn't
    match the subject "Prince Harry".
- Before settling it, run it over the ~1,200 waiting questions (read-only) with 15 real terms, including Octopus, Queen,
  Prince, Red, South Korea, The Beatles, Dune and Titanic. Read every match. Record counts and false matches in the
  handoff, never question text with production ids.

**2. Migration** `supabase/migrations/20261226151622_question_topic_stops.sql` (as built; its header is the reference):

- Table `question_topic_stops`: `id, term, term_key, source_game, source_ref, created_by, created_at, removed_at`; one active
  row per `term_key`. `service_role` may only select. There is **no `rejected` column** (the first draft had one): each
  rejected row carries `topic:<stop id>` itself (Live `reason`, Speed mark `note`), and a later plain Reject clears it, so
  Undo and the memory read can't act on a row that was decided again since.
- `question_topic_stop(p_id, p_term, p_term_key, p_live_ids, p_speed_ids, p_source_game, p_source_ref, p_actor)` returns
  `{stop: {id, term, createdAt}, existed, live: [ids], speed: [ids]}`: the ids really rejected. At most 1,000 ids a game.
  The caller picks `p_id`; the same one again is the same press (CR1.3).
- `question_topic_stop_undo(p_id, p_live_ids, p_speed_ids, p_existed)` returns `{live, speed, removed}`. Pass back the ids and
  `existed` from the stop; `existed = true` leaves the stop active.
- `question_topic_stop_remove(p_id)` returns true, or false if it was already removed.
- `question_writer_memory(p_game)` returns `{stops: [term], waiting, rejected, tried}`; entries are
  `{subject, category, date}`, and `waiting` also has `areaId` and `era`.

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
     game only), and only those a stop would reject: Speed rows he hasn't decided, no conversions, plus the clicked one (D10).
   - `POST stop { term, game, id }` → matches again on the server, always adds the clicked question, calls
     `question_topic_stop`, returns the stop, the ids rejected and whether it already existed. Never trust ids from
     the browser. Since CR1.3 it also sends `stopId`, the new stop's own id.
   - `POST undo { id, live, speed, existed }`, `POST remove { id }`.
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

**Done 2026-12-26** ([handoff](question-topic-stop-plan_PHASE_CR1_HANDOFF.md)) over `6c54a3f6...c48d7d88`. Nothing is live, so
nothing is urgent. No kept or published question can be rejected, and Undo restores only rows that still carry the stop's note.

#### CR1 findings

| # | Finding | file:line | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | The Speed read is refused by the real database: `speed_trivia_review_marks` has two foreign keys to `trivia_questions` (`row_id`, `matched_row_id`), so the embed is ambiguous. The test's fake can't see it | `lib/questionTopicStops.ts:89` | introduced | **high, blocks shipping** | Every preview answers 503, the count never loads, Stop never enables, in both games. Confirmed read-only on production: `PGRST201` | Name the key in the select | CR1.1 |
| F2 | A stop can take the row being edited on the other tab. Its `draft` stays set, so the list stays locked with no Save or Cancel on screen | `components/admin/sections/SpeedReviewList.tsx:98`, `LiveReviewList.tsx:89` | introduced | medium | Edit a Speed question, switch to Live, stop its topic: Keep, Reject, Edit, category and Export are all disabled on Speed. Reproduced | Drop the draft when its row leaves the list | CR1.1 |
| F3 | After a failed count, tapping the same chip again clears the error but sends nothing | `components/admin/sections/StopTopicSheet.tsx:40` | introduced | medium | One network blip, and Stop stays disabled until the text is changed or the box reopened. Reproduced | An attempt counter in the effect | CR1.1 |
| F4 | A title that is only a number matches any subject containing that number | `lib/question-variety/topics.cjs:70` | introduced | medium | Stopping "1984" also rejects "1984 Summer Olympics", now and every night. Reproduced; also "24" and "1917" | A number matches a subject only when it is the whole subject | CR1.2 |
| F5 | A word opening a second sentence or a quotation counts as a name | `lib/question-variety/topics.cjs:70` | introduced | medium | Stopping The Who matches "…cut off his ear. Who is he?". Over the 8,361 bank questions The Who matches 12, 7 wrongly; "It" 32, 19 wrongly | Treat both like a first word | CR1.2 |
| F6 | A term can shrink to one letter: "C++" becomes "c" | `lib/question-variety/topics.cjs:23` | introduced | nit | Stopping "C++" matches the subject "vitamin C". Reproduced | The key needs 2 characters too | CR1.2 |
| F7 | If the reply to Stop is lost after the database saved it, pressing Stop again returns no ids, so Undo restores nothing | `supabase/migrations/20261226151622_question_topic_stops.sql:53`; `StopTopicSheet.tsx:65` | introduced | medium, rare | Weak signal: 9 rejected, "Stopped Octopus. Rejected 0.", and Undo leaves all 9 rejected and the topic stopped. Reproduced | The box picks the stop's id, so a retry is recognised | CR1.3 |
| F8 | The nightly reads only the newest 1,000 Live questions in review for the star cap and the repeat check | `lib/question-writer/liveProcess.cjs:80` | pre-existing, made likelier by this plan | medium | 629 now. At 52–150 more a night with none decided, it passes 1,000 in 3–7 nights; older waiting questions are then forgotten and repeats of them reach Andrew | Read every page | CR1.4 |

Not worth a phase:

- **Stopping a topic while the nightly runs:** the nightly read its stops before the paid checks, so a question it is already
  checking can still arrive. Pressing the button again clears it. A fix needs a read per question or a second pass.
- After a stop, the Speed list goes back to its first 50 rows, so ticks further down are lost. Nit.
- "It" still matches "Single Ladies (Put a Ring on It)" after CR1.2: a name inside a longer title. The box lists the matches first.

#### Phase details — CR1.1: the box works (F1, F2, F3)

Goal: the count loads on the real database, a failed count can be retried, and a stop never locks a list.

1. **F1**, `readSpeedWaiting` in `lib/questionTopicStops.ts`: select
   `id, question, options, correct_answer, speed_trivia_review_marks!speed_trivia_review_marks_row_id_fkey(decision, outcome)`.
   Tried read-only on production 2026-12-26: 200, one object (or null) per row under the same `speed_trivia_review_marks` name,
   so nothing else changes. Test first, in `tests/api.admin.stopped-topics.test.ts`: make the fake's `select` record its string
   for `trivia_questions` and expect it to contain `speed_trivia_review_marks!speed_trivia_review_marks_row_id_fkey(`.
2. **F2**, both lists: in the `useTopicChange` callback, `setDraft((prev) => (prev && gone.has(prev.id) ? null : prev))`. In
   `reload`, after `setItems(page.items)`, also drop the draft when the page doesn't hold its row (the Speed list shrinks to 50).
   Test first, in `tests/components.question-review-lists.test.ts`, once per list: press Edit on the Speed row, press "Too much of
   this" on the Live row, choose Queen, Stop, open the Speed tab, and expect its Category select to be enabled.
3. **F3**, `StopTopicSheet.tsx`: `const [attempt, setAttempt] = useState(0)`, raise it in `pick`, add it to the preview effect's
   dependencies. Test first: the first preview answers 503; tap the chip, wait for the alert, tap it again, expect a second
   preview and Stop enabled.

Out of scope: matching, SQL. Run the three Question Review component tests, `api.admin.stopped-topics`, lint and typecheck.

#### Phase details — CR1.2: matching (F4, F5, F6)

Only `lib/question-variety/topics.cjs` and `tests/lib.question-variety-topics.test.ts`. Add the failing cases first:

| Topic | Question | Expect |
|---|---|---|
| 1984 | subject "1984 Summer Olympics" | no |
| 1984 | subject "1984" | yes |
| 24 | subject "24 Hours of Le Mans" | no |
| The Who | "This painter cut off part of his ear. Who is he?" | no |
| The Who | "Which drummer played with The Who?" | yes |
| It | "Which novelist opened a book with the line, 'It was the best of times'?" | no |
| It | "In Stephen King's 'It,' what name does the evil clown use?" | yes |
| C++ | `cleanTopic("C++")` | null |

The fix tried in CR1 (existing 10 tests pass; Octopus, Dune, Queen, Prince, Titanic, Mercury, Eagles, The Beatles and 10 more keep
the same counts over the bank; The Who 12 → 5, It 32 → 13; "Friends" loses only "Friends in Low Places", which was wrong):

```js
// in standsAlone, before `return words.some(...)`; then use `opensSentence(i)` in place of `i === 0`
// A word that opens a later sentence, or a quotation of several words, is capitalised whatever it means.
const opensSentence = i => i === 0 || (/[.?!:]["'”)]*\s+["'“(]*$/.test(words[i].before) && !joined(i))
  || (/["'“]$/.test(words[i].before) && i + 1 < words.length && /^[\s-]+$/.test(words[i + 1].before));

// in matchesTopic, just before the last line
if (/^\d+$/.test(key)) return false;
```

F6: `cleanTopic` also needs `key.length >= MIN_TERM_CHARS`. Keep an initial working ("Dr. Dre", "B. Jordan": `joined`). Then rerun
the counts over `data/live-trivia/categories` and `data/trivia/categories` for the same names and read what each lost.

**As built 2026-12-26:** as above, with one change. The tried fix treated any word after a colon as a sentence opener, which lost
"Which country is larger…: Turkey or Pakistan?". A colon now counts only before an ordinary word (`OPENERS`: "Hint: It was…").

#### Phase details — CR1.3: a lost reply can still be undone (F7)

The migration isn't applied, so **edit `20261226151622_question_topic_stops.sql` itself**. First confirm with
`supabase migration list` that it still isn't; if it is, write a new migration.

1. SQL: `question_topic_stop` takes a first argument `p_id uuid` (not null) and inserts the stop with it, instead of
   `gen_random_uuid()`. `existed` stays `s.id <> p_id`. When `s.id = p_id`, `live` and `speed` return **every** row carrying this
   stop's note (Live `status = 'reject' and reason = 'topic:' || p_id`; Speed marks `decision = 'reject'` with that note), so a
   repeat of the same press returns the first result. When the stop already existed, return only the rows rejected now, as today.
   Update the revoke and grant signatures and the header.
2. API and `stopTopic`: `stop` also needs `stopId`, checked with `isTopicStopId`. It only names a new row; the server still
   chooses the questions.
3. `StopTopicSheet`: one `crypto.randomUUID()` per term for as long as the box is open (a `useRef` record keyed by term). One id
   for the whole box would fail with a duplicate key if he changed the term after a lost reply.
4. Tests first: in `tests/question-topic-stops-sql.test.ts`, stop twice with the same id, expect `existed: false` and the same
   ids, then Undo restores all and lifts the stop; a second press with another id keeps today's result. In the component test,
   a failed Stop pressed again sends the same `stopId`, and another term sends a different one.

Accepted: if the topic was already stopped **and** the reply is lost, that press can't be undone.

**As built 2026-12-27:** as above, with one change. The box keeps its ids by `cleanTopic(term).key`, not the typed text, so "Queen"
then "the queen" is still the same stop. Also accepted: closing the box after a lost reply forgets the id, so that press can't be
undone either (the topic is on the Stopped list; its questions stay rejected).

#### Phase details — CR1.4: every waiting question counts (F8)

**Done 2026-12-27** ([handoff](question-topic-stop-plan_PHASE_CR1.4_HANDOFF.md)).

`readInReview` in `lib/question-writer/liveProcess.cjs`: read pages of 1,000 with `.range()`, ordered by `created_at` descending
then `id`, until a short page; remove `IN_REVIEW_LIMIT`. (Production returns at most 1,000 rows whatever `limit` says; checked.)
Once a night, so the cost is one more small read per extra 1,000 questions. Test first, in
`tests/scripts.live-question-candidates.test.ts` (its fake needs `range`): 1,001 in review, the oldest about the candidate's
subject and written yesterday; expect `star-cap`. Leave the star cap and repeat rules alone.

### Phase 4 — ship

0. CR1.1 and CR1.3 are in. **Merge `origin/main` into the branch first:** on 2026-12-27 production already had `20261226144208` and
   `20261226150239`, which this branch lacks, and `supabase db push` refuses while they are missing here. This worktree isn't
   linked: add `--remote=pkmxupsayzshvpirkaav` to `migration list`, `db query` and `db push`.

1. `npm run test`, `npm run lint`, `npx tsc --noEmit`, then `npm run build` (never at the same time as the typecheck).
2. `supabase migration list` and `supabase db push --dry-run` show **only** this plan's migration. Push it **before** the
   merge: the merged nightly throws without `question_writer_memory`, which stops both games' processing. Allowed without asking by CLAUDE.md §Database changes: it only adds objects.
3. Push the branch, open one PR, `gh pr checks <n> --watch`, merge when green.
4. On production, without writing: `question_writer_memory` answers for both games; the Stopped list loads; **Too much of
   this** on a Live and a Speed question loads a count (F1), then Cancel.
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

- The writer's memory comes only from `question_writer_memory`. Any new question source reads the stops too.
- Topic matching lives only in `lib/question-variety/topics.cjs`.
- A stop touches only waiting questions, never kept or published ones, and only through `question_topic_stop`.
- Rests come from the reject itself (no separate record), so undoing a reject ends the rest.
- The server picks the ids a stop rejects (`lib/questionTopicStops.ts`). The browser sends only the clicked question, the new stop's own id, and on Undo the ids the stop returned.
- One stop id per topic per open box. Pressing Stop again after an error must send the same id, or Undo restores nothing.
- Stop stays disabled until the box shows the count for the exact term typed.
- The Stopped list is the only way to lift a stop. No new admin page (D8).
- A handoff note per phase: `docs/question-topic-stop-plan_PHASE_<N>_HANDOFF.md`.
