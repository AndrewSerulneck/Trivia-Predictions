# Question topic stop: Phase 3 handoff (the button, the box, the Stopped list)

2026-12-26. Done by Sonnet 5.6 / medium, as the plan names.

## For Andrew

The **Too much of this** button is built, on every question in both lists and both One at a time views (key **T**). It opens
a small box, shows how many waiting questions it will reject, and **Stop** does it. An **Undo** link appears afterwards, and
a **Stopped** button at the top of Question Review lists what is stopped, with Remove.

**It isn't live yet.** It ships in Phase 4, after a code review (CR1). Nothing is needed from you.

## For the next agent (CR1)

### 1. Goal and scope

CR1 is `/code-review high` over the whole branch (plan §5 "CR1"). Verified findings become phases CR1.x in the plan,
"Awaiting Andrew's OK". Out of scope: fixing them, applying the migration, pushing (Phase 4).

### 2. Starting state

- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, from `origin/main` `6c54a3f6`. Four local
  commits (plan, Phases 1–3). **Not pushed.**
- **Migration `20261226151622_question_topic_stops.sql` is not applied.** No data changed; production was not touched.
- Phase 4 must apply the migration **before** the merge (Phase 2 handoff §2). The new route also needs it.

### 3. Decisions made here

| Decision | Why |
|---|---|
| `preview` takes `{ term, game, id }`, not `{ term }` | The count has to include the clicked question (D10) |
| The box, the Undo notice and the Stopped list live in `TriviaPendingReviewSection` | One stop takes questions from both games |
| After a stop or Undo the lists reread quietly; rejected rows are dropped at once | Server counts stay right, and Undo brings rows back |
| A second Stop replaces the first one's Undo | Removing from the Stopped list still lifts the first, without restoring its questions |
| One at a time drops rejected questions from its Z history | Z must not bring back a question the stop rejected |

### 4. Files

- `lib/questionTopicStops.ts` (new, server-only): reads the waiting rows (pages of 1,000; Speed subjects in chunks of 100),
  matches with `matchesTopic`, calls the four database functions.
- `app/api/admin/trivia/stopped-topics/route.ts` (new): `GET`; `POST` preview, stop, undo, remove.
- `types/questionTopicStops.ts` (new).
- `components/admin/sections/`: `StopTopicSheet.tsx`, `StoppedTopicsSheet.tsx`, `stopTopicClient.ts` (new);
  `TriviaPendingReviewSection.tsx`, both lists and both One at a time views.
- `subject` on review items: `lib/liveTriviaReview.ts`, `lib/speedTriviaQuickReview.ts` (one more `question_tags` read of at
  most 100 ids per page shown), and the two type files.
- Docs: plan §7, `docs/admin-simplification-plan.md` §9, a CLAUDE.md Feature rules row.
- Tests: `api.admin.stopped-topics` (new); cases added to the three Question Review component tests.

### 5. Facts and traps

- **Cost:** a preview reads about 600 Live and 600 Speed waiting rows plus 6 subject reads, only while the box is used
  (400 ms after typing stops). Stop reads them once more. No poll, no paid call.
- `speed_trivia_review_marks` is read as an embedded join from `trivia_questions` (one mark per row). Only a fake checks
  this query: **Phase 4 should open the box on production and confirm the count loads, then press Cancel.**
- At phone width the lists scroll sideways inside their card; the new button wraps under Keep / Reject / Edit.
- The full test run had one failure under load, in `api.crowd-sourced-nights` (untouched); it passed alone (47 tests).

### 6. Verified

- `npm run test` (11,216 passed, the 1 above rerun alone), `npm run lint`, `npx tsc --noEmit`.
- Browser, desktop 1280 and phone 390, a dev server from this worktree with no `.env.local` and every API mocked: list
  button, box, count and question list, Stopped list, One at a time with T, Stop, Undo link. No page errors, no page overflow.
- **Not verified:** anything against real Postgres or PostgREST. `npm run build` is Phase 4's.

### 7. Open questions for Andrew

None.

### 8. First steps

1. `git diff 6c54a3f6...HEAD`, then `/code-review high`, looking hardest at the list in plan §5 "CR1".
2. Model / effort: **Opus 5.6 / high**.
