# Admin Simplification Plan

**Status (2026-12-12): Batches A and B are LIVE.** A: PR #89 (`dcacb4af`), handoff
`docs/admin-simplification-plan_SHIP-A_HANDOFF.md`. B (Phases 5–7, CR-B.1–CR-B.5): PR #91 merged as `43d5aec0`, CI green,
writer repo PR #1 merged; handoff `docs/admin-simplification-plan_SHIP-B_HANDOFF.md`. Signed-in admin pages still need
Andrew's one look; tonight's writer run (~205 Live asked, ≤ 150 waiting) is B's real test; re-read the runway ~2026-12-26.
**Batch C is LIVE (2026-12-12):** Phases 8–9, CR-C.1–CR-C.4 in PR #92, merged as `a1decbab`, CI green, production
deploy succeeded; handoff `docs/admin-simplification-plan_SHIP-C_HANDOFF.md`. Signed-in look at Question Review,
Variety and Crowd Survey still needs Andrew. D12: Andrew approves every question.
**Batch D (branch `feat/admin-grading-gate`, local, unpushed):** Phase 10 DONE 2026-12-12: the grading gate PASSED on
`gpt-6.1-sol` (D18); handoff `docs/admin-simplification-plan_PHASE_10_HANDOFF.md`. Phase 10.1 DONE 2026-12-12 (F-D1:
no credit for a different number or a 1–2 letter near miss; unpushed); handoff
`docs/admin-simplification-plan_PHASE_10.1_HANDOFF.md`. Phase 11 DONE 2026-12-12: 509 answer forms added to 459 Live
questions ($1.99); 114 "stored answer may be wrong" and 172 ambiguous wait on Andrew in
`docs/live-trivia-answer-audit-2026-12.md`. Phase 11.1 DONE (F-D2, F-D3, grader). Crowd Survey admin fix LIVE
(migration `20261212145846`). Handoff `docs/admin-simplification-plan_PHASE_11_HANDOFF.md`. Phases 11.2–11.4 added
2026-12-12 to fix the flagged questions (picture check, fact-checked fix list, apply what Andrew approves). Phase 12
DONE 2026-12-12: the grading ladder with the AI judge, flag off (`LIVE_TRIVIA_AI_JUDGE_ENABLED`); migration
`20261212153607` applied; handoff `docs/admin-simplification-plan_PHASE_12_HANDOFF.md`. Phase 11.2 DONE 2026-12-12: all
327 picture questions checked by sight ($0.73); 1 wrong picture (Blue Mosque) goes to 11.3; handoff
`docs/admin-simplification-plan_PHASE_11.2_HANDOFF.md`. Phase 11.3 DONE 2026-12-12: 297 flagged questions
fact-checked with web search ($21.76; cap raised to $25, D19): 175 fixes proposed, 96 undecided, 26 false alarms, in
`docs/live-trivia-key-fixes-2026-12.md`; handoff `docs/admin-simplification-plan_PHASE_11.3_HANDOFF.md`. Phase 11.4
DONE 2026-12-12: Andrew approved all 175 ("I accept the fixes."); applied to `data/live-trivia/categories/` (3,922 → 3,912
Live questions; 156 reworded, 5 new answers, 3 answers added, 10 retired, 1 picture dropped); 1 past answer flips
(credited "Roger Federer"; not re-scored, D15); handoff `docs/admin-simplification-plan_PHASE_11.4_HANDOFF.md`. Phase 13
DONE 2026-12-12: writer-time keys (two checks on each new question's accepted answers), nightly second check of the
judge's "correct" rulings folded into the key by Live Publish, Question Review → Answers; migration `20261212191436`
applied; handoff `docs/admin-simplification-plan_PHASE_13_HANDOFF.md`. CR-D DONE 2026-12-12 (handoff
`docs/admin-simplification-plan_CR-D_HANDOFF.md`): F-D4 (rulings saved under a rewritten answer; blocks Ship-D), F-D5
(live today: "South Korea" scores for "North Korea"; none paid yet), F-D6–F-D8 nits. CR-D.1 DONE 2026-12-13 (F-D4:
rulings keyed and folded on the answer as typed, `normalizeWriteInForVerdict`; no migration, table still empty; handoff
`docs/admin-simplification-plan_CR-D.1_HANDOFF.md`). CR-D.2 DONE 2026-12-13 (F-D5: "South Korea" no longer scores for
"North Korea"; country aliases rewrite only whole answers, two different known names never match; 0 of 326 real answers
change; handoff `docs/admin-simplification-plan_CR-D.2_HANDOFF.md`). CR-D.3 DONE 2026-12-13 (F-D6–F-D8: "Already
decided." instead of "Saved.", Answers tab shows on a load error, key check lists every dropped form; handoff
`docs/admin-simplification-plan_CR-D.3_HANDOFF.md`). Next: Ship-D.
**CR-B.6 DONE 2026-12-17 (F13; handoff `docs/admin-simplification-plan_CR-B.6_HANDOFF.md`):** Trivia Nightly's Live step has failed on 2026-12-13 and
2026-12-14 ("Speed Trivia verification failed (question_subject_stats)"): CR-B.4's ~205-question batch sends > 200
subject keys to an RPC capped at 200. No Live question has reached review since 12-12; 415 sit `received`. Fix and
ship on its own (branch `fix/live-subject-stats-cap`).
D17: write enough that Garden State doesn't repeat.

Related: `docs/crowd-survey-question-admin-plan.md` (the Crowd Survey editor this plan simplifies),
`docs/crowd-sourced-plan.md`, `docs/squares-and-brackets-plan.md`, `docs/speed-trivia-backlog-and-quality-plan.md`
(the question writer and Quick Review), `docs/partner-self-serve-signup-plan.md` (auth.users rules, Phase 2).

## 1. Summary for Andrew

The admin gets smaller and each page does one job. Four batches, each shipped as one PR:

- **A. Cleanup** (start now). Username Moderation, Category Blitz and Crowd Sourced (AI verdicts) pages go. Squares and
  Brackets show in the menu only in their season. Accounts + Venue Users become one **Players** page, where "All venues"
  lists everyone. Crowd Survey opens straight on the question list: Search, Add, Edit, Delete, On/Off, nothing else.
  Manage Ads + Create Ad become one **Ads** page. Question Inventory and Crowd Survey move under Content.
- **B. Question supply** (most urgent). **Your question:** venues are not using questions faster than we write them
  *yet*. We publish about 330 Live questions a month and the busiest venue uses 280–350, so we only break even. One
  category is nearly gone: Garden State Bar has 34 Science & Tech questions it hasn't seen, General Saloon 58. When a
  category runs out, the venue starts getting repeats. The fix: write about 1.5× faster, aimed at the categories that
  are running low. You still approve every question yourself: about 40 Live candidates a night to review instead of
  24. The Inventory page will show how many months each venue has left. The extra AI cost is under $1 a month.
- **C. Content pages.** Question Review lists every waiting question with Approve/Reject, Quick Review on or off.
  Variety starts with an overview of every category, with totals.
- **D. Grading that learns.** **Your question: yes.** First, an AI checks every Live question's answer key once and
  adds the other correct ways people type the answer, such as "Ronald McDonald" or "Mt. Vesuvius". Second, during a
  game, an answer the rules don't recognise goes to the AI, which rules within about a second. Every ruling is saved,
  so the same answer never needs the AI again. Rulings that a second check confirms join the answer key permanently.
  As the key fills in, the AI is needed less and less, and can eventually be turned off. Cost: about $3–10 once, then
  pennies a month, capped at $1 a day.

**What we found** (real data, 2026-12-11): the Question Review list was reading the wrong place for Live questions, so
it always showed nothing unless Quick Review was on. The Variety map *is* working: 98% of questions are mapped, but the
page shows one category at a time, split into small cells, with no totals. Of the 134 Live answers marked wrong since
Sept 1, about 6 were actually right.

**Needs you:** nothing to start. Three small questions are in §8 and can wait.

## 2. Facts found (read-only production queries, 2026-12-11)

| Area | Finding |
|---|---|
| Question Review | The list view (`TriviaPendingReviewSection.tsx` → `GET /api/admin/trivia/questions?status=pending_review`) reads `trivia_questions`. Live writer output never lands there: it waits in `question_candidates` (game `live`), which only Live Quick Review reads (`readLiveReviewQueue`, `lib/liveTriviaReview.ts:104`). So the Live list is always empty (0 rows) and the page opens on that tab. Speed list: 499 pending; Speed Quick Review reads RPC `speed_trivia_review_queue`. |
| Variety | Live: 3,922 tagged, 53 unmapped (1.4%). Speed (active + pending): ~4,100 tagged, ~240 unmapped (~6%). Per category the cells add up (e.g. Live Geography 658 of 663 in cells). The page (`TriviaVarietySection.tsx`) shows one game × one category (≤ 663 questions) across up to 25 areas × eras, so cells read 0–15; no totals anywhere. A display problem, not a tagging problem. |
| Live bank | 3,922 active; by category: Geography 663, History & Gov 559, Music 508, Movies 500, Television 469, Sports 462, Art/Lit/Comics 382, Science & Tech 367, Current Events 12. |
| Writing pace | Writer sends ~24 Live candidates a night; 10–14 publish (Nov: 347 published; Dec 1–10: 121). Runs left unprocessed ("received"): 2026-12-02 (24 Live, 16 Speed), 2026-11-23 (13 Speed), 2026-12-09 (11 Speed); no 2026-12-03 run. |
| Venue use | From `venue_seen_questions.seen_at`, Sep–Nov: Carrabba's East Brunswick ~315/mo, Garden State Bar ~280/mo (493 in Sep), Pacific Street ~350/mo (Aug–Oct, none since), General Saloon ~185/mo. Garden State has seen 2,722 of 3,922 (Science & Tech 333/367, Geography 436/663); General Saloon 2,336 (Science & Tech 309/367). |
| Repeats | When a category is fully seen, `resetExhaustedVenueCategories` (`lib/liveShowdownEngine.ts:1813`) frees the oldest-seen questions = repeats. Logged in `venue_category_resets` (last: Jun 29 and Jul 1, Sports). The pool is shared, so the pace needed depends on the **busiest** venue, not on how many venues there are. |
| Grading | Last 30 days: 84 Live answers, 29 wrong. Of 134 wrong since Sep 1, ~6 were right: "Ronald McDonald" (graded on `always-sunny-mac-real-first-name`, key `["Ronald"]`; its near-twin `its-always-sunny-mac-real-first-name` accepts it), "My vasiviois" (phone typo of Mt Vesuvius, on `landmark-easy-mount-vesuvius`, key `["Mount Vesuvius"]`), "Led Zeplim", "Washington Capitals" (key `Capitals`), "patton jr" (George S. Patton Jr.), arguably "Beetlejuice 2". No answer of exactly "Mount Vesuvius" was marked wrong. |
| Grader | `lib/liveShowdownGrading.ts` rules + `answer_variants` (9,371 learned spellings). Live answer key = `options` array (index 0 canonical, rest accepted), canonical source `data/live-trivia/categories/` JSON. Points are paid **at submit** (`lib/liveShowdownSubmission.ts:417–505`). |
| Precedent | Crowd Sourced already has an AI answer judge: `lib/crowdSourced/aiJudge.ts` (OpenAI `gpt-6-luna`, Fast tier, 3 s timeout, $2/day cap, injection-safe prompt), a ladder that reuses past verdicts (`lib/crowdSourced/judge.ts`), and a pass/fail gate (`lib/crowdSourced/judgeGate.ts`, `scripts/crowd-sourced-judge-gate.cjs`). Prices: `lib/openai/responses.cjs` RATES. |
| AI spend, 30 days | `speed_question_checks` $5.75; `live_question_checks` $0.38 (gpt-6.1-sol, 19 runs). |
| Publishing | Live Publish (`publishLive`, `lib/liveTriviaReview.ts:357`) merges a PR to `main` that appends to `data/live-trivia/categories/`; that path isn't in `scripts/vercel-ignore-build.cjs` SKIPPABLE, so every Publish is a paid production build. |
| Squares / Brackets | Their pages hold each season's setup and the only manual score fixes ("corrections are never automatic", squares plan standing rules). Windows: `SEASONAL_GAME_WINDOWS` in `lib/seasonalGames.ts` (Squares 2027-02-01→02-15; Brackets teaser 03-01, 03-14→04-06). |
| Players | 276 accounts, 274 venue-player (`users`) rows. |
| Seen list cap (Phase 6) | `seedOccurrenceQuestions` read `venue_seen_questions` unpaged; production returns ≤ 1,000 rows. Venues over 1,000 seen (Garden State 2,722, Riverside 2,336, Brunswick 1,440, Carrabba's 1,335, Pacific Street 1,225) were served seen questions as new. Seeded repeats since Sep 1: Garden State 8,544 of 9,450, Riverside 2,563 of 3,150, Pacific Street 155 of 480, Carrabba's 120 of 1,125. Fixed in Phase 6. |
| Garden State schedule | 14 rounds (210 questions), Wed/Thu/Fri: ~2,700 questions a month against a 3,922 bank. Players answered on 8 nights since Sep 1 (12 players, 231 answers). Phase 5's "~280/month" counted only new questions, held down by the cap. See §8 Q4. |
| Garden State, 2026-12-11 (CR-B.1) | 1,200 of 3,922 unseen (Science & Tech 34, Art/Lit 106, History 214, Geography 227; Current Events 12, not offered). Served 2,940 questions in the last 30 days (14 nights × 210). At 3 nights a week the unseen run out around 2026-12-24 unless ~100 new Live questions are published a night. |
| Admin session-row reads (CR-B.1) | Admin Live Trivia read every `trivia_session_questions` row of a schedule unpaged to pick the night to show and edit. Schedules with > 1,000 rows on 2026-12-11: `78a0e374…` (Garden State, 12,180 rows: picked 2026-08-12, should be 2026-12-11), `fda23d4e…` (5,475: 2026-07-25 vs 2026-12-07), `ee97f951…` (1,500: 2026-10-29 vs 2026-12-10). Fixed in CR-B.1 (F10). |
| Grading gate (Phase 10, 2026-12-12) | 326 Live answers since Sep 1: 137 marked wrong (26 forfeits, 6 closest-guess), 13 marked right **only** by the fuzzy rule, of which 3 were wrong: "5 minutes" for "10 minutes", "Sa" and "Tn" for "Sn" (F-D1). Gate set: 287 pairs (115 real, 172 made up on real Live questions). Judge results: `gpt-6-luna` Fast let 2–4 of 192 wrong answers count (fails); `gpt-6.1-terra` 1 of 192; `gpt-6.1-sol` 0 of 192 and 0 right ones refused, twice; its only misses were timeouts (4–7 of 287 at 3 s). Sol: median 1.34 s, p95 1.8 s, $0.00115 a call. |
| Username moderation | Automatic at sign-up and rename (`lib/usernameModerator.ts`, used by `app/api/join/account` and `app/api/auth/username/update`). The page only lists `username_change_attempts`. |

## 3. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | **An admin page does the one job it was asked for, no more, no less.** No stats, charts, badges or side tools unless Andrew asks. It opens directly on that job. | Andrew, 2026-12-11 |
| D2 | Remove the Username Moderation page and its read API. Moderation and its log writes are unchanged. | Andrew (item 1) |
| D3 | One **Players** page replaces Accounts + Venue Users. "All venues" (default) lists every account, including ones with no venue. | Andrew (item 2) |
| D4 | Question Review lists every waiting question, with Approve/Reject per row and in bulk, with Quick Review off. Quick Review stays as a "one at a time" view of the **same** queue. | Andrew (item 3) |
| D5 | Variety opens on an overview of every category, with totals. The area × era table is the drill-down. | Andrew (item 4); fits the data (§2) |
| D6 | Crowd Survey = question editor only: Search, Add, a list of Question · Topic · Spicy · On/Off · Edit · Delete. Tranche is set automatically and hidden. Everything else leaves the page (Survey On, People, Dropped, 7-day answers, Count rounds, tranche table, answer drill-down, link tags, arrivals per hour, drop by time, chains, drop by code). Data is untouched. | Andrew (item 5; "Keep Topic too", 2026-12-11) |
| D7 | Remove the Category Blitz, Squares and Brackets pages from the year-round menu. Category Blitz goes entirely (continuous; partners schedule from the Partner Dashboard). **Squares and Brackets show only in their season**: from 21 days before the first window date (`teaserFrom` or `opensOn`) to 14 days after `closesAfter`. Their URLs keep working all year. | Andrew (item 7; "Seasonal only") |
| D8 | Remove the Crowd Sourced (AI verdicts) page. The game's judge keeps working and keeps reusing its saved verdicts. Only the list of rulings, and flipping them by hand, go. | Andrew, 2026-12-11 |
| D9 | Content group: Trivia Questions, Question Review, Image Review, Variety, Question Inventory, Crowd Survey. | Andrew (item 8); Crowd Survey now edits questions |
| D10 | Keep User Analytics, Placement Builder, Ad Analytics, LLM Cost (Andrew uses them). Drop the "Ready"/"Planned" menu badges. Merge Manage Ads + Create Ad into one **Ads** page. | Andrew, 2026-12-11; planning default |
| D11 | **Two-year no-repeat target:** for each Live category, published pace ≥ 1.5 × the busiest active venue's monthly use (last 90 days). While pace ≥ use, no venue runs out, so no venue repeats. | Andrew (item 6) |
| D12 | **No auto-approve.** Andrew approves every question; the automatic checks only reject or flag, never keep. Publishing stays batched: one automatic Publish a week of the questions he has kept, plus his Publish button. | Andrew, 2026-12-11: "I do not trust that yet. I still want to approve every question." (reverses his earlier "Auto-approve the best"); a build per Publish (§2). Confirmed for the ~100–150 a night D17 needs (§8 Q5, 2026-12-11): "Yes, I want to approve all questions myself." |
| D13 | Grading AI is **OpenAI** (CLAUDE.md: trivia AI steps use OpenAI; never Gemini). The runtime judge reuses the Crowd Sourced setup. | CLAUDE.md |
| D14 | An answer joins the permanent key (canonical JSON) only when **two independent AI checks agree**. Disagreements go to a short Answers list in Question Review, usually empty. | Andrew wants the key "fool proof" without his time |
| D15 | A ruling counts from then on; past answers are not re-scored (planning default; §8 Q1). | Points already paid; same as Crowd Sourced |
| D17 | **Write enough that Garden State doesn't repeat** (§8 Q4 answered). Its rounds are not cut and it is not left out of the target. The no-repeat floor per category is the busiest active venue's use of that category, counted from questions served (CR-B.3); today Garden State's ~2,900 a month, ~100 published a night. The writer sizes its nightly ask to reach the floor first (CR-B.4); D11's 1.5× stays the goal line on the Inventory page. D12 still holds: Andrew approves every question (§8 Q5). | Andrew, 2026-12-11: "I'd like to write enough questions so that Garden State doesn't repeat." |
| D18 | **The Live judge is `gpt-6.1-sol`** (standard tier, reasoning effort low, prompt 2), not `gpt-6-luna` Fast. It is the only model that passed the gate with no wrong answer counted; a timeout falls back to the rules' verdict, so its misses can't pay points. ~$0.0012 a call, median 1.3 s. | Phase 10 gate, 2026-12-12; plan Phase 10 step 3 ("if it fails, `gpt-6.1-sol`") |
| D19 | **Phase 11.3's cap is $25, not $15.** Both checks keep web search. | Andrew, 2026-12-12, after the 10-question pilot cost $0.078 a question (~$0.04 a call, half of it search fees) and projected ~$24 |
| D16 | Spending caps: answer-key audit ≤ $10 once; runtime judge ≤ $1/day. Expected: ~$3 once, under $0.10 a month. | Global cost rule |

## 4. Phases

| Phase | What | Batch | Model / effort | Why |
|---|---|---|---|---|
| 1 | Menu: remove 3 pages, seasonal Squares/Brackets, regroup, no badges, menu contract test | A | Sonnet 5.5 / medium | Deletions across sections, routes, tests and feature docs; no data |
| 2 | Players page (Accounts + Venue Users) | A | Opus 5.5 / medium | Reuses account-delete, God Mode and points writes near `auth.users`; new all-venues read |
| 3 | Crowd Survey: question editor only | A | Sonnet 5.5 / medium | UI over the existing questions API, plus removing dead admin API branches |
| 4 | Ads: one page | A | Sonnet 5.5 / low | Joins two existing sections; no API or data change |
| CR-A | Code review of 1–4 | A | Opus 5.5 / high | Deletions and an auth-adjacent page |
| CR-A.1 | Players page: drop stale list replies | A | Sonnet 5.5 / medium | Small, well-specified UI fix with a test |
| CR-A.2 | Batch A tidy-up (dead code, comments, Cancel button, tranche fallback, arrow functions) | A | Sonnet 5.5 / low | Mechanical, no data or API change |
| CR-A.3 | Admin Delete uses the player self-delete RPC | A | Opus 5.5 / high | Data deletion path near `auth.users`; needs Andrew's answer first |
| Ship-A (done) | PR, CI, merge, live check | A | Sonnet 5.5 / medium | Known routine |
| 5 (live) | Runway numbers, Inventory page, admin alert | B | Sonnet 5.5 / medium | Read-only math and UI; the writer reuses the numbers |
| 6 (live) | Repeat guard in the Live engine | B | Opus 5.5 / high | Shared game engine |
| 7 (done) | Writer pace, targeting, weekly Publish, stuck runs | B | Opus 5.5 / high | Question pipeline, two repos, publish cost |
| CR-B (done) | Code review of 5–7 | B | Opus 5.5 / high | Engine + pipeline |
| CR-B.1 (done) | Round-replace reads the database (Live pool only, paged), not the bundled JSON; await the reset audit row; admin edits target the right night (F10) | B | Opus 5.5 / high | Deletes/overwrites question rows today if the bundle lags; shared engine; blocks Ship-B |
| CR-B.2 (done) | Writer: stable weighted category pick; one review cap per night across catch-up runs | B | Opus 5.5 / medium | Question pipeline logic, well specified with tests |
| CR-B.3 (done) | Runway counts questions served; repeats from seeding warnings; banner dismiss; stuck list skips conversions | B | Sonnet 5.5 / medium | Read-only math and UI; §8 Q4 answered (D17) |
| CR-B.4 (done) | Writer pace follows the no-repeat floor (Garden State ~100 published a night): nightly ask, review cap, batches, Publish size | B | Opus 5.5 / high | Question pipeline across two repos, Codex and review capacity, publish cost; time-critical (D17) |
| CR-B.5 (done) | Admin Trivia Questions → Live list and categories read `trivia_questions`, not the bundle | B | Sonnet 5.5 / medium | Well-specified read swap with a test; Phase 7 made the bundle lag |
| CR-B.6 (done) | Subject stats asked in chunks of ≤ 200 keys; RPC errors keep their database reason (F13); ship alone | B | Sonnet 5.5 / medium | Small, fully specified code fix with a failing test first; no migration or data change. Time-critical: the nightly's Live step is down (D17) |
| Ship-B | PR(s), CI, merge, live check | B | Sonnet 5.5 / medium | Known routine; writer repo PR too |
| 8 (done) | Question Review: one list per game | C | Opus 5.5 / medium | UI, but approvals must keep the admission and publish paths |
| 9 (done) | Variety overview | C | Sonnet 5.5 / medium | Read-only UI over an existing RPC |
| CR-C (done) | Code review of 8–9 | C | Opus 5.5 / high | Approval paths |
| CR-C.1 | Review lists show Quick Review's warnings and fact-check aids; Speed Edit keeps the right answer when an option is blanked | C | Sonnet 5.5 / medium | Well-specified UI plus a small route fix, each with a failing test first; blocks Ship-C |
| CR-C.2 | Batch C tidy-up: Speed selection ≤ 200, reload after `changed`, One at a time while busy, Variety stale detail and matching totals | C | Sonnet 5.5 / medium | Small UI and summary fixes with tests; no data or API change |
| CR-C.3 | Remove the uncalled paid bulk-approve route and its client modules | C | Sonnet 5.5 / medium | Deletions with a caller check; must leave the Speed admission code Quick Review uses untouched |
| CR-C.4 (done) | Crowd Survey page readable: white card on the admin's near-black background (Andrew, 2026-12-12) | C | Opus 5.5 / low | One className and a test; asked for before Ship-C |
| Ship-C (done) | PR, CI, merge, live check | C | Sonnet 5.5 / medium | Known routine |
| 10 (done) | Grading gate: labelled answers, judge prompt, pass marks | D | Opus 5.5 / high | Decides whether AI grading is trustworthy |
| 10.1 (done) | Fuzzy rule: no credit for a different number or a different 2-letter answer (F-D1) | D | Opus 5.5 / high | Points path (shared Live grader); wrong points today |
| 11 (done) | Answer-key audit: run, double-check, write to canonical JSON | D | Opus 5.5 / high | Data change to every Live question's key |
| 11.1 (done) | Grader: whole-answer aliases, no generic-only subsets (F-D2, F-D3) | D | Opus 5.5 / high | Points path (shared Live grader); wrong points today; Andrew's OK 2026-12-12 |
| 11.2 (done) | Picture questions checked by sight (report only) | D | Opus 5.5 / medium | Adds picture input to the shared OpenAI transport the live judge uses; otherwise a read-only report |
| 11.3 (done) | Fact-check the flagged questions and propose fixes (no key change) | D | Opus 5.5 / high | Decides what players see and what scores; web-search fact-check prompt and two-check design |
| 11.4 (done) | Apply the fixes Andrew approves to the canonical JSON | D | Opus 5.5 / medium | Data change to canonical Live content, but fully specified by an approved list with a deep-equal guard; waits on Andrew |
| 12 (done) | AI judge in Live grading (flag off) | D | Opus 5.5 / high | Points path, migration, latency |
| 13 (done) | Learn and fold: writer-time keys, verdicts into JSON, Answers list | D | Opus 5.5 / medium | Builds on 11–12's tested parts |
| CR-D (done) | Code review of 10–13 | D | Opus 5.5 / high | Points path |
| CR-D.1 (done) | Rulings keyed and folded on the answer as typed (light form), not the grader's alias-rewritten form (F-D4) | D | Opus 5.5 / high | Points path: the verdict cache and what joins the canonical key; blocks Ship-D |
| CR-D.2 (done) | Grader rewrites country and person aliases only for whole answers (F-D5) | D | Opus 5.5 / high | Shared Live grader; wrong points possible live today |
| CR-D.3 (done) | Answers tab: say when nothing was saved, show the tab on a load error; key check lists every dropped form (F-D6–F-D8) | D | Sonnet 5.5 / medium | Small route and UI fixes, each with a failing test first |
| Ship-D | PR, CI, merge, turn the judge on, 7-day check | D | Opus 5.5 / medium | Turns on AI grading of live answers |

**Order.** A → B → C → D. B is the most time-sensitive: Garden State's Science & Tech runs out in weeks. Inside B:
CR-B.2 → CR-B.3 → CR-B.4 → CR-B.5 → Ship-B, back to back (CR-B.4 needs CR-B.2's pick and CR-B.3's served-use numbers;
Garden State's unseen run out around 2026-12-24, so Ship-B should land by ~2026-12-17). Batches use
separate branches and share no code files (only this plan), so two agents can run them in parallel. Rebase on `main`
before pushing and expect to merge this file's status line.

**Branches** (each from `origin/main` when the batch starts): A `feat/admin-simplification`, B
`feat/live-trivia-supply`, C `feat/admin-content-pages`, D `feat/live-trivia-ai-grading`. Commit after every phase
locally; push once per batch at its Ship phase (CLAUDE.md "Batch pushes"). No Vercel preview needed.

**Handoffs:** `docs/admin-simplification-plan_PHASE_<N>_HANDOFF.md` (CR/Ship: `_CR-A_HANDOFF.md`, `_SHIP-A_HANDOFF.md`).

## 5. Cost

- **A, C:** no recurring cost. The Variety overview makes ~18 small RPC calls per open of an admin-only page.
- **B after D17 (CR-B.4):** ~100 published a night needs ~200 Live candidates a night (≈ 48% publish today). OpenAI
  checks ~+$3 a month. Codex: ~340k tokens a night for Live (5× today's 68k; Speed 127k), so CR-B.4 measures the
  ChatGPT plan's headroom first. Andrew's review: ~100–150 Live questions a night (§8 Q5). Publish: daily instead of
  weekly, still no build per Publish; Sync Live Trivia runs per Publish (GitHub Actions minutes, free tier).
  **Measured in CR-B.4 (2026-12-11):** 205 asked a night (keep rate 45.5% over 14 nights). Codex ~1.7k tokens a Live
  question → ~350k a night; the ChatGPT plan is far from its limits (a 330k-token session used 1% of a 5-hour window
  and 0% of the week, on Plus). Live checks ~$0.11 a night (~$3.30/month; nightly cap raised $0.25 → $0.50). The
  writer repo is private, so its Actions minutes count: Live runs 3 prompts at a time, ~15 min a night (~450
  min/month, was ~250); if the account's free minutes run out, ~$1–2/month. One Publish PR a night (public repo, free;
  no Vercel build). Andrew: ~130 Live questions a night to review.
- **B (before D17):** Live checks today cost ~$0.38 per 30 days; raising candidates from 24 to 40 a night is about +$0.25/month.
  Writing runs on Codex in Andrew's ChatGPT plan, so check its usage headroom (Phase 7). A weekly automatic Publish is at
  most one production build a week, and zero if Phase 7 shows Publish-only changes can skip the build. Andrew's time:
  ~40 Live candidates a night to review instead of 24 (D12). The runway reads
  ≤ ~6k rows per admin page load, admin-only.
- **D:** gate < $0.50; audit ~$3 (cap $10), one time (**measured: $1.99**, Phase 11); picture check ~$1.30 (cap $3,
  Phase 11.2; **measured: $0.73**) and fix list ~$12 (cap $15, web search, Phase 11.3; **pilot projected ~$24, cap raised to $25, D19**), one time; runtime: ~30 wrong Live answers a month today, so under $0.10/month
  (cap $1/day), falling as the key learns. Ship-D compares actual spend with this after 7 days.
  **Measured in Phase 10 (2026-12-12):** the gate cost $0.92 in all (six runs over three models; one run on
  `gpt-6.1-sol` is $0.33). The runtime judge on `gpt-6.1-sol` costs ~$0.0012 a call: ~40 calls a month (wrong answers
  plus fuzzy-only matches) is ~$0.05/month, inside the $1/day cap.

## 6. Phase details

Every phase: read `CLAUDE.md`, `SYSTEM_CONTEXT.md` and §3 of this plan first. Proof is local: `npm run test`,
`npm run lint`, `npx tsc --noEmit` (not together with a build). Never `npm run dev` on :3000 for tests that write data.
Product copy minimal (CLAUDE.md). End with a handoff note and this file's status line.

### Phase 1 — Menu cleanup (Batch A)

Goal: the menu shows only pages Andrew uses (D2, D7–D10). Out of scope: Players (2), Ads merge (4), Crowd Survey layout (3).

1. Branch `feat/admin-simplification` from `origin/main`; commit this plan file first.
2. `components/admin/adminSectionMeta.ts`: remove `username-moderation`, `category-blitz`, `crowd-sourced` from
   `AdminSection`, `ADMIN_SECTION_OPTIONS`, `ADMIN_NAV_GROUPS`, `MIGRATED_SECTIONS`. Groups become: **Users & Venues**
   (Venues, Accounts, Venue Users, User Analytics) · **Content** (Trivia Questions, Question Review, Image Review,
   Variety, Question Inventory, Crowd Survey) · **Advertising** (unchanged) · **Prizes & Events** (Prizes Manager, Live
   Trivia Schedules, Squares, Brackets) · **Operations** (Game Settings, LLM Cost, Partner Billing). Keep the file
   component-free (its header comment explains why). `MOBILE_SECTION_ORDER` is unchanged.
3. Delete `UsernameModerationSection.tsx`, `CategoryBlitzSection.tsx`, `CrowdSourcedSection.tsx` and their wiring in
   `components/admin/adminSectionComponents.tsx`; the `username-moderation-log` branch of `app/api/admin/route.ts`
   (~line 462); `app/api/admin/crowd-sourced/route.ts` with `tests/api.admin.crowd-sourced.test.ts`. First grep each
   route for other callers. **Don't delete** `/api/category-blitz/*` (players and partners use them). Keep the
   Crowd Sourced judge and its verdict data.
4. Seasonal menu (D7): add `isSeasonalAdminMenuOpen(key, now)` to `lib/seasonalGames.ts` (Eastern dates, from
   `SEASONAL_GAME_WINDOWS`: first date − 21 days through `closesAfter` + 14 days). The nav hides Squares/Brackets
   outside it. `?section=squares` / `brackets` still opens the page any time. Unit-test the edges.
5. Remove the menu badges (`AdminShell.tsx` ~407–409) and the `status` field if nothing else needs it (check
   `LegacySectionPlaceholder` / `AdminShell.tsx:309`).
6. New `tests/admin-nav-contract.test.ts`: pins the menu (group labels and item ids in order) and the seasonal rule.
   Failure message: "Admin menu changed. D1 in docs/admin-simplification-plan.md: add a page only when Andrew asks."
7. Docs: `docs/crowd-sourced-plan.md` Standing rules (the Phase 11 verdicts panel is removed by D8; judge and verdict
   reuse unchanged), `docs/squares-and-brackets-plan.md` (admin panels are seasonal in the menu), any Category Blitz
   plan line naming the admin schedule builder, `SYSTEM_CONTEXT.md` lines naming removed pages. Add a CLAUDE.md
   Feature rules row: `Admin dashboard (/admin) | docs/admin-simplification-plan.md | A page does one job, no extras
   unless Andrew asks; the menu is pinned in tests/admin-nav-contract.test.ts.`
8. Write this plan's Standing rules into §9 as built.

Done when: tests/lint/typecheck pass; removed pages are unreachable; no dangling imports.

### Phase 2 — Players page (Batch A)

Goal: one page to find any player, then edit, give God Mode, reset points or delete (D3). Read first: the auth.users
rules in CLAUDE.md and `docs/partner-self-serve-signup-plan.md` Standing rules.

1. Section `players` ("Players", slug `players`) replaces `accounts` and `venue-users` in the menu. Old slugs resolve to
   `players` in `getAdminSectionBySlug` so bookmarks work. Update the Phase 1 contract test.
2. Layout: Venue select (first option **All venues**, default) + username search + table, paged.
   - All venues: one row per **account**: Username · Venues (names) · Joined · God Mode · Edit · Delete. Accounts with no
     venue are listed too.
   - One venue: one row per player there: checkbox · Username · Points · Joined · God Mode · Edit · Delete; bulk **Reset
     points** (today's Venue Users feature). Keep the small "Admin" tag where `isAdmin`.
   - Points can be edited only with a venue chosen (points are per venue).
3. Reuse the existing writes unchanged: God Mode and delete via `POST /api/admin` (`resource: "accounts"`), edits and
   resets via `/api/admin/users/[id]`. Don't change what delete does. One new read: `GET /api/admin/users` without
   `venueId` returns accounts, paged (≤ 50), with search: one bounded query, not a loop per account.
4. Delete `AccountsSection.tsx` and `UsersSection.tsx` once every feature above works.
5. Tests: extend `tests/api.admin.users-list.test.ts` (all venues, search, an account with no venue); a component test
   for the venue switch and bulk reset; keep `tests/admin.update-user.test.ts` green unchanged.

### Phase 3 — Crowd Survey: question editor only (Batch A)

Goal: open Crowd Survey and immediately see, search, add, edit, switch off or delete questions (D6).

1. `CrowdSurveySection.tsx` renders the question list directly (no "Questions" toggle) and nothing else. Top: Search +
   **Add**. Columns: Question · Topic · Spicy · On/Off · Edit · Delete. Drop the Id, Style (now a Spicy checkbox),
   Tranche and Answers columns. Edit form: Question, Topic (existing suggestions), Spicy. Delete keeps its confirm with
   the answer count and the "also a round in the game" note (D112 of the survey plan). "Saved." on success.
2. Tranche, automatic: `POST /api/admin/crowd-survey/questions` without `tranche` puts a new question in the highest
   tranche being asked now (the rule the page used: `openTranche`, else the highest). PATCH without `tranche` keeps it.
   Move that rule server-side, next to the questions API's other rules.
3. Remove every other block of the page (D6 list). Remove the `/api/admin/crowd-survey` branches only this page used
   (overview, tranche, answers, ready, changed, window) and their lib code if nothing else imports it. Grep first and
   keep anything a script or the player survey uses. Data stays (`dropped` people still don't count).
4. Agents still need tranche fullness to build rounds. If no script reports it, add a read-only
   `npm run crowd-sourced:survey-status` (tranche fill, rounds ready). Record it in `docs/crowd-sourced-plan.md`
   Standing rules (S4 admin) and `docs/crowd-survey-question-admin-plan.md` (a note on D114).
5. Tests: `tests/api.admin.crowd-survey-questions.test.ts` (POST without tranche; PATCH keeps tranche); trim
   `tests/api.admin.crowd-survey.test.ts` to what remains; a component test that the list shows on open.

### Phase 4 — Ads: one page (Batch A)

Section `ads` ("Ads") = the `AdsListSection` list with a **New ad** button that opens the `AdsCreateSection` form (in
`AdminModalSheet` or inline); after a save, back to the list with "Saved.". `ads-list`/`ads-create` slugs resolve to
`ads`. Placement Builder and Ad Analytics unchanged. Update the menu contract test. No API change.

### CR-A — Code review (Batch A)

`/code-review high` over the batch diff. Check D1 on every changed page (no extras), the Players delete/God Mode paths
are byte-for-byte the old ones, no route deleted that something still calls, the seasonal helper's dates. Findings →
remedial phases CR-A.1… in this plan (CLAUDE.md "Code review findings").

**Done 2026-12-11** (`/code-review high` over `origin/main...feat/admin-simplification`; handoff
`docs/admin-simplification-plan_CR-A_HANDOFF.md`). Checked by hand as well: Players God Mode and Delete send the same
`POST /api/admin` bodies (`resource: "accounts"`, `set-god-mode` / `delete`) as the old Accounts page, and
`deleteAdminAccount` / `setAccountGodMode` in `lib/admin.ts` are unchanged; no deleted route has a caller left; seasonal
menu windows are Squares 2027-01-11 → 2027-03-01 and Brackets 2027-02-08 → 2027-04-20 Eastern, as D7 says. D1 holds on
Players, Crowd Survey and Ads (no extras).

**Findings.** All three fix phases await Andrew's OK. None is a live security hole, leak, wrong points or lost picks
(nothing is pushed).

| # | Finding | file:line | Type | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | Players list: an older reply can overwrite a newer one | `components/admin/sections/PlayersSection.tsx:64-96` | introduced (Phase 2) | important | Open Players (All venues loading), pick Venue A at once; Venue A's reply lands first, then the All-venues reply clears `players`: dropdown says Venue A, table says "No players." with the account count | Ignore any reply that isn't the latest request (request counter or AbortController) | CR-A.1 |
| F2 | Admin Delete is a plain `accounts.delete()`, skipping `delete_player_account` (which also clears ad interactions, presence/share events, passkeys, username logs, Category Blitz score maps). Phase 2 put Delete on every row, including the venue view, which had none before | `lib/admin.ts:4728-4743` | pre-existing (exposure widened by Phase 2) | important | Admin deletes a player; their usernames stay in `username_change_attempts` / `llm_usage_logs`, their id stays in `category_blitz_sessions.cumulative_totals`, events keep session ids | Route admin delete through `deletePlayerAccount` (`lib/playerAccountDeletion.ts`); needs Andrew's OK because that path also removes the player's anonymous `auth.users` row, which §9 says admin code never touches | CR-A.3 |
| F3 | `getCrowdSourcedOverview`, `parseCorrection`, `correctVerdict` have no caller or test since Phase 1 deleted their route; `lib/crowdSourced/admin.ts:2` comment names the deleted route | `lib/crowdSourced/server/admin.ts:103-147` | introduced (Phase 1) | nit | A later agent wires the untested `correctVerdict` write to a new route | Delete the three exports and types only they use; keep everything the game's judge imports | CR-A.2 |
| F4 | `defaultTranche` fallback uses only switched-on questions; the old page used every tranche | `lib/crowdSourced/server/surveyQuestions.ts:1017` | introduced (Phase 3) | nit | No tranche open and the top tranche is all off: new question lands one tranche lower | Fall back to the highest tranche over all questions, on or off | CR-A.2 |
| F5 | Questions route header comment names the deleted `../route.ts` and says `tranche` is required | `app/api/admin/crowd-survey/questions/route.ts:9` | introduced (Phase 3) | nit | Next agent adds tranche back to the client, against D6 | Drop the `../route.ts` reference; mark `tranche` optional (server picks; PATCH keeps) | CR-A.2 |
| F6 | New ad Cancel stays enabled during upload / "apply to all inline slots" | `components/admin/sections/AdsCreateSection.tsx:227` | introduced (Phase 4) | nit | Cancel mid-upload leaves an orphan image; mid-apply hides the summary | `disabled={saving \|\| uploading \|\| applyingPlaceholder}` | CR-A.2 |
| F7 | New code uses function declarations (CLAUDE.md: arrow functions) | `PlayersSection.tsx:41`, `AdsSection.tsx:8`, `AdminShell.tsx:314` (`isMenuItemShown`) | introduced | nit | Style rule broken | Rewrite as `export const X = (...) => {...}` | CR-A.2 |
| F8 | `.admin-console--ads-list` rules are dead CSS (no producer since Phase 4) | `app/globals.css:1959-1990` | introduced (Phase 4) | nit | Dead styles | Delete the block after a grep confirms no producer | CR-A.2 |

### CR-A.1 — Players page: drop stale replies (Batch A) — DONE 2026-12-11 (local commit; test `tests/components.admin-players-section.test.ts` failed before the fix)

Branch `feat/admin-simplification`. In `components/admin/sections/PlayersSection.tsx`, `load` (≈ line 64) gets a
`useRef` request counter (or an AbortController per call, aborting the previous one). Each call takes the next number;
after `await res.json()` and in `catch`/`finally`, return without setting state unless the number is still the latest.
Only the latest request may clear `loading`.

Test first (must fail before the fix): in the Players component test (`tests/` file added in Phase 2; grep
`PlayersSection`), mock `fetch` so the All-venues request resolves *after* a venue request started later; assert the
table shows the venue's players, not "No players.". Then `npm run test`, `npm run lint`, `npx tsc --noEmit`. Commit
locally.

### CR-A.2 — Batch A tidy-up (Batch A) — DONE 2026-12-11 (local commit; F4 test failed before the fix; `lib/crowdSourced/admin.ts` deleted as it became unused)

Branch `feat/admin-simplification`. No API, data or behaviour change except F4 and F6.
1. F3: delete `getCrowdSourcedOverview`, `parseCorrection`, `correctVerdict` and any type only they use from
   `lib/crowdSourced/server/admin.ts`; grep `app lib components scripts tests` first and keep anything still imported
   (`surveyQuestions.ts`, `surveyAdmin.ts` and `tests/crowd-sourced-server-contract.test.ts` import this file). Fix the
   comment at `lib/crowdSourced/admin.ts:2`. If the contract test pins those names, update it.
2. F4: `defaultTranche` (`lib/crowdSourced/server/surveyQuestions.ts` ≈ 1017): with no open tranche, use the highest
   tranche over every question, on or off, minimum 1. Test first in `tests/api.admin.crowd-survey-questions.test.ts`:
   top tranche all switched off, no open tranche → POST without tranche lands in the top tranche.
3. F5: rewrite the header comment of `app/api/admin/crowd-survey/questions/route.ts`.
4. F6: Cancel in `AdsCreateSection.tsx` disabled while `saving || uploading || applyingPlaceholder` (use the real state
   names in the file).
5. F7: `PlayersSection`, `AdsSection`, `isMenuItemShown` become arrow functions.
6. F8: grep for `admin-console--ads-list` outside `app/globals.css`; if none, delete its rules.
Then tests, lint, typecheck; commit locally.

### CR-A.3 — Admin Delete through the self-delete RPC (Batch A, or its own PR) — DONE 2026-12-11 (local commit; migration `20261211231914` applied to production; Q3 = default yes; handoff `_CR-A.3_HANDOFF.md`)

Done as: new RPC `delete_player_account_by_account(p_account_id)` hands an account with a venue profile to
`delete_player_account` (whole account, one transaction) and cleans up a bare account itself (80 of 276 accounts have
no `users` row); `deletePlayerAccountByAccount` in `lib/playerAccountDeletion.ts`; `deleteAdminAccount` calls it.

**Waited on Andrew's answer** (§8 Q3). Read first: CLAUDE.md "auth.users is shared with players",
`docs/partner-self-serve-signup-plan.md` and `docs/native-app-store-plan.md` Standing rules (account deletion), and
`lib/playerAccountDeletion.ts`.
1. `deleteAdminAccount(accountId)` (`lib/admin.ts` ≈ 4728): look up the account's `users` row(s); call
   `deletePlayerAccount(userId)` (RPC `delete_player_account(p_user_id)`, migration
   `20261008044524_player_account_deletion.sql` and later redefinitions: read the newest one to see whether one call
   removes the whole account or only that venue row). An account with no `users` row needs a path too: check whether the
   RPC can be called for it or whether a new migration is needed (a new migration = top model, apply per CLAUDE.md
   "Database changes").
2. If Andrew says yes, the RPC's anonymous `auth.users` cleanup runs (only emailless, unreferenced auth users, through
   `authUserIsUnreferenced`). Update §9's Players rule to say so. If he says no, call the RPC part only and leave auth
   rows.
3. Tests first: `tests/` for `deleteAdminAccount` asserting it calls the RPC (mock `supabaseAdmin`), and that an auth
   user with an email is never deleted. Keep `tests/lib.auth-users-fk-guard.test.ts` green.
4. Tests, lint, typecheck; commit locally (Batch A if done before Ship-A; else its own small PR).

### Ship-A (Batch A)

Push, one PR, `gh pr checks <n> --watch`, merge. Read-only production check: `/admin` menu matches D9/D10; Players → All
venues total ≈ accounts count (276 on 2026-12-11); Crowd Survey opens on the list. Report to Andrew.

### Phase 5 — Runway numbers, Inventory page, alert (Batch B) — DONE 2026-12-11 (local commit; handoff `_PHASE_5_HANDOFF.md`)

Goal: answer "will any venue see a repeat soon?" at a glance (D11).

1. `lib/liveTriviaRunway.ts` (server-only): for each active venue (not hidden, not internal or test: use
   `lib/venueVisibility.ts`) × Live category: **left** = unseen (`venue_live_trivia_inventory_summary`), **use/month** =
   seen in the last 90 days ÷ 3 (`venue_seen_questions.seen_at`; `question_id` holds the slug, as the inventory route
   assumes: verify), **months left** = left ÷ use (none when use is 0). Per category: **pace** = Live questions published
   in the last 30 days, **target** = 1.5 × the busiest venue's use. A few bounded reads per call, no query per venue.
2. Question Inventory page (now under Content), replacing today's warnings/resets detail: one line per category (pace ·
   busiest venue's use · target; red when pace < target), then per venue its categories (left · used/month · months
   left), sorted by fewest months left, plus repeats in the last 90 days (from `venue_category_resets`).
3. `QuestionInventoryAlert` (on every admin page) shows only when any category has < 2 months left at an active venue or
   pace < target. Keep it to one bounded read per admin page load.
4. Tests: runway math on fixtures (zero use, hidden venue excluded, category with 0 left).

### Phase 6 — Repeat guard in the Live engine (Batch B) — DONE 2026-12-11 (local commit; migration `20261212003259` applied; handoff `_PHASE_6_HANDOFF.md`)

**Found and fixed:** the seeder read a venue's seen list unpaged, and PostgREST returns at most 1,000 rows, so every venue past
1,000 seen questions was served questions it had already seen as if new. Since Sep 1, 8,544 of 9,450 questions seeded
at Garden State were repeats, and 2,563 of 3,150 at Riverside. All three readers (seeder, freshness reseed, admin
replace) now use the paged `loadVenueSeenQuestions`; `tests/venue-seen-questions-paging-contract.test.ts` pins it.
Item 1: schedules don't fix categories, so the engine's category order is now a seeded weighted shuffle by unseen
count. Item 2: new column `venue_category_resets.freed_within_730d_count`; the runway sums it, and the alert fires on
any such repeat in the last 30 days.


Read `lib/liveShowdownEngine.ts` seeding (around `seedOccurrenceQuestions` and `resetExhaustedVenueCategories`, ~1804–1880)
and SYSTEM_CONTEXT §4 (rounds are category-pure).

1. If the engine picks round categories itself, weight the choice toward categories with more unseen questions at that
   venue. Never exclude a category that still has unseen questions. Rounds stay category-pure. If schedules fix the
   categories, skip this and say so in the handoff.
2. When a reset would serve again a question this venue saw less than 730 days ago, record it (venue, category, count):
   add columns to `venue_category_resets` via a new migration, or log it, whichever is smaller. Phase 5's alert shows it.
3. Tests that fail first: a thin category is drawn less often; a reset inside 730 days is recorded; rounds stay single-category.

### Phase 7 — Writer pace, targeting, weekly Publish (Batch B) — DONE 2026-12-11 (local commit; handoff `_PHASE_7_HANDOFF.md`)

**Done:** Live asks 40 a night and up to 25 wait for Andrew (`slots.LIVE_ASK`, `LIVE_DAILY_REVIEW`; the writer repo
needs no change, it writes whatever the brief asks). The night's category comes from a weighted rotation
(`slots.weightedRotation`; replaced in CR-B.2 by `slots.pickLiveCategory`, weight × days since last written): behind-target categories get 2–3 nights per cycle (`brief.liveCategoryWeights`, from the
runway; today Science & Tech 3, Geography/Movies/History 2). Nothing sets `keep` (test). Weekly Publish: the nightly
calls `POST /api/cron/live-trivia-publish` (CRON_SECRET), which publishes Andrew's kept questions when the last Live
import is ≥ 6 days old or 100 are waiting; `data/live-trivia/categories/*.json` is now SKIPPABLE (no build per
Publish). Stuck runs: GitHub starts scheduled runs 8–22 h late, so batches landed after their night's run (Live
12-02) or the run crashed (Speed 11-23: no message; 12-09: `speed_trivia_corpus_delta` verification); 12-03 has no
batch because the writer's 12-03 run started on 12-04 (UTC). The nightly now catches up ≤ 2 earlier days from the last
14 and settles older leftovers `skipped`/`stale`; the admin alert lists batches `received` > 24 h. Codex: Live used
41k tokens for 24 on 12-10 (Speed 127k), so ~68k for 40: +16% a night.


Read `lib/question-writer/brief.cjs`, `liveProcess.cjs`, `lib/liveTriviaReview.ts`, `.github/workflows/trivia-nightly.yml`,
`sync-live-trivia.yml`, and the writer repo `AndrewSerulneck/hightop-question-writer` (Codex writes there).

1. **Pace and aim:** Live candidates per night 24 → 40 (wherever the count lives: brief or writer repo). The brief gives
   categories below target (Phase 5) more of the night's slots. Science & Tech first.
2. **No auto-approve (D12):** every candidate waits for Andrew in Live Quick Review and the Question Review list. Add no
   path that sets `keep` without him; a test pins that `liveProcess.cjs` never sets a candidate to `keep`.
3. **Weekly Publish:** one automatic Publish a week of the questions Andrew kept (e.g. Mondays, in the existing nightly
   workflow), plus his button. First check
   whether the site reads `data/live-trivia/categories/` at runtime (the DB sync may make it unnecessary): if not, add it
   to `SKIPPABLE` in `scripts/vercel-ignore-build.cjs` (with `tests/build-skip-contract.test.ts`), so a Publish costs no build.
4. **Stuck runs:** find why the 2026-12-02, 2026-11-23 and 2026-12-09 runs stayed `received` and why 2026-12-03 is missing. Process or discard them by the pipeline's
   rules, and make a run left `received` > 24 h show in the admin alert.
5. Measure Codex usage headroom for 40/night; record it. Speed is per player, not per venue: out of scope.

### CR-B and Ship-B (Batch B)

As CR-A/Ship-A. Ship includes the writer repo PR. Live check: the next nightly run sends 40 Live candidates, all waiting for
Andrew, the Inventory page shows pace vs target. Re-read the runway 14 days after shipping and report it.

**CR-B done 2026-12-11** (`/code-review high` over `bc1825f9..a8153212`, i.e. live Phases 5–6 plus unpushed Phase 7;
handoff `docs/admin-simplification-plan_CR-B_HANDOFF.md`). Checked by hand as well: the Live category JSON is traced
into the `/api/admin` bundle (`.next/server/app/api/admin/route.js.nft.json`); production rows all have
`source_order` / `source_file` (3,922 of 3,922), so the engine's JSON fallback is harmless; `slot->>kind` filters work
in production; currently stuck: Live 12-02 (24), Speed 11-23 (13), 12-02 (16), 12-09 (11), no conversions;
`venue_question_warnings` has 0 rows in 90 days and `venue_category_resets` none since 12-01; GitHub `CRON_SECRET`
exists (set 2026-06-07). Apex `/api/*` routes answer (401 unauthenticated), so the workflow's default `SITE_URL` works.
D12 holds: nothing in the pipeline sets `keep`. The cron route's auth and 120 s budget are fine (`publishLive` is a few
GitHub calls; rows settle when the PR opens, so a second night can't re-publish them).

Dismissed: "thin categories vanish from Live nights" (`lib/liveShowdownEngine.ts:747`). The cooldown (3 occurrences,
capped at categories − rounds) leaves exactly `rounds` fresh categories after a night or two, so a thin one is forced in;
drawing it less often is Phase 6's intent.

**Findings.** All fix phases await Andrew's OK. Nothing here is a live security hole, leak, wrong points or lost picks.
F1 would delete questions if Phase 7 shipped as is: it is not live, and Ship-B waits for CR-B.1.

| # | Finding | file:line | Type | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | Phase 7 skips the build when only `data/live-trivia/categories/*.json` changes, but the admin round-replace reads that JSON from the deployed bundle and treats it as the truth: it marks every DB-active question of the category that is missing from the file as `deleted`, and upserts the file's text and answers over the DB rows. The skip comment says Image Review is the only runtime reader. | `lib/liveShowdownAdmin.ts:1745-1860`, `scripts/vercel-ignore-build.cjs:6-8` | introduced (Phase 7) | important | Andrew publishes 40 Science & Tech questions (no build). Before the next code deploy, he uses Live Trivia Schedules → replace a round with Science & Tech: the 40 new questions are marked `deleted`, and any later JSON edit (e.g. a Batch D answer-key fix) is overwritten with the old text | Make `replaceRoundQuestionsWithCategory` read only `trivia_questions` (Sync Live Trivia imports every JSON change): drop the file read, the "removed from JSON → deleted" update and the upsert. Correct the skip comment (readers: this path until fixed, `readLiveTriviaSourceMetadata` fallback (harmless: DB columns full), `getLiveShowdownRoundCategories` file-only categories, Image Review GET). If CR-B.1 can't land, remove the JSON line from `SKIPPABLE` before Ship-B | CR-B.1 (done) |
| F2 | The Live writer's weighted rotation is rebuilt every night from that night's weights; when any weight changes, the rotation length changes and `rotation[day % length]` jumps to an unrelated position | `lib/question-variety/slots.cjs:192-196` | introduced (Phase 7) | important | Simulated 42 nights, 9 categories, weights drifting every 4–5 days: two weight-1 categories got 0 nights, while the "behind" ones were not reliably favoured. Weights come from runway pace and use, which move every few days | Pick the night's category from history, not the day number: weight × days since that category was last written (from `question_candidates` Live rows, `run_date` < today, `slot->>category`, ≤ 30 days; never written = top), ties by list order. All weights 1 = least recently written = the old rotation | CR-B.2 (done) |
| F3 | Runway "use per month" counts `venue_seen_questions` rows first seen in 90 days. Rows are inserted with `ignoreDuplicates` (a re-served question isn't counted again) and a category reset deletes the freed rows, so use is understated exactly where a category is cycling | `lib/liveTriviaRunway.ts:119`, `:203-211` | introduced (Phase 5) | important | A 100-question category used ~60 a month resets within 90 days; only ~30 seen rows survive, so use shows ~10/month and months-left ~6× too high; the < 2 months flag and the writer's weight for that category stay off. (Garden State's real ~2,700/month reads as ~280: §2, §8 Q4) | Count use from questions served: `trivia_session_questions` (`occurrence_date` in the last 90 days, not in the future) joined to the venue through `trivia_schedules`. One paged read (~12k rows/90 days today), same 10-minute cache. If Andrew picks §8 Q4 (b), also keep only venues where players answered | CR-B.3 |
| F4 | Runway repeats come only from `venue_category_resets`. Rounds the seeder fills with already-seen questions before a category is fully used (`usedSeen` / `repeatedQuestions`) are logged in `venue_question_warnings`, which nothing reads since Phase 5 deleted the by-category route | `lib/liveTriviaRunway.ts:104-113`; writer `lib/liveShowdownEngine.ts:2027` | introduced (Phase 5) | nit | A thin category with 5 unseen questions gets a round of 5 new + 10 seen: players see repeats, the page shows 0 and no alert | Add one bounded read of `venue_question_warnings` (last 90 days, `used_seen` or `repeated_questions`) to the runway; show per venue as repeat nights; alert on any in 30 days at an active venue | CR-B.3 |
| F5 | The admin banner lost its dismiss (✕). Under §8 Q4's default (c) every category stays "behind", so the banner never leaves any admin page | `components/admin/sections/QuestionInventoryAlert.tsx:29-48` | introduced (Phase 5) | nit | Andrew opens any admin page: the amber "may repeat soon" line is always there and can't be hidden | Put back a ✕ that hides it until reload (as before). Revisit the "behind" condition once Q4 is answered | CR-B.3 |
| F6 | "Writer questions not checked" reads every `received` row older than 24 h, including Live conversion candidates, which the catch-up and stale settle both skip (`ownBatch`) | `lib/questionWriterStuckRuns.ts:36-41` | introduced (Phase 7) | nit | More conversions queued than one night's `MAX_CONVERSIONS`: the banner lists "Live <date> (n)" every day though nothing is stuck | Exclude conversions: `.or('game.neq.live,slot->>kind.is.null')` (or two reads), matching `ownBatch` | CR-B.3 |
| F7 | Each catch-up run gets its own 25-a-night review cap, so a night with two catch-ups can add 75 questions to Andrew's queue | `lib/question-writer/liveProcess.cjs:273`, `scripts/process-question-candidates.cjs:79-92` | introduced (Phase 7) | nit | First night after Ship-B: Live 12-02 (24) catch-up plus tonight's 40 → up to 49 waiting instead of ≤ 25 | Pass the night's remaining review room into each Live run (`reviewRoom`: 25 minus what earlier runs that night set to `pending_review`); a run with no room settles the rest `skipped` / `daily-target` as today | CR-B.2 (done) |
| F9 | The round-replace's DB branch reads `trivia_questions` unpaged from **both** pools (`live_showdown` and `anytime_blitz`), then filters by category in memory. PostgREST returns ≤ 1,000 of ~8,000 rows, and Speed rows count as Live | `lib/liveShowdownAdmin.ts:1925-1945` | pre-existing (becomes the only path after CR-B.1's F1 fix) | important | Replace a round with Movies: the 1,000 rows returned hold few or no Movies rows ("only has 3 eligible questions"), or a Speed multiple-choice question lands in a Live write-in round (CLAUDE.md: never cross the pools) | Query `question_pool = live_showdown`, `status = active`, `category = targetCategory` in the database, paged like `loadActiveLiveTriviaSeedQuestionPool`; keep the in-memory eligibility filters. CR-B.1 found the same unpaged read in replace question, swap question, the delete-time replacement and the round dropdown, and fixed all five with one helper | CR-B.1 (done) |
| F10 | Found in CR-B.1. Admin Live Trivia picks the night to show and edit from an unpaged read of all the schedule's `trivia_session_questions` rows; PostgREST returns 1,000, so on a busy schedule it picks a past night | `lib/liveShowdownAdmin.ts` `resolveAdminOccurrenceDate`, `getAdminLiveShowdownSessionQuestions` | pre-existing | important | Production 2026-12-11: Garden State's schedule (12,180 rows) showed and edited 2026-08-12, not 2026-12-11; two more schedules likewise (§2). Replace round / replace / swap question changed a past night and left the real game as it was | Resolve the night in the database (earliest ≥ today, else latest; `limit 1`), then read only that night's rows | CR-B.1 (done) |
| F11 | Found in CR-B.1. The round-replace ignored what the venue had seen and didn't record its picks as seen | `lib/liveShowdownAdmin.ts` `replaceRoundQuestionsWithCategory` | pre-existing | nit | Garden State: a replaced round is mostly repeats, and its new questions can be seeded again on a later night | Unseen first, then oldest-seen; upsert the picks into `venue_seen_questions` as seeding does | CR-B.1 (done) |
| F12 | Found in CR-B.1. The admin Trivia Questions → Live list and its category filter read the bundled JSON; since Phase 7 a Publish doesn't rebuild, so newly published questions are missing there until the next code deploy (edits made there go to the DB, so the list also shows old text) | `lib/admin.ts` `listAdminLiveTriviaQuestionsFromFiles`, `listAllLiveTriviaCategories` (~4290–4360); `app/api/admin/route.ts:160`, `:212` | introduced (Phase 7) | nit | Andrew publishes 100 questions on Monday, opens Trivia Questions → Live: they aren't there until a code change ships | Read `trivia_questions` (`question_pool = live_showdown`, `status = active`, paged, filters and sort in the query) | CR-B.5 |
| F8 | The reset audit row is inserted fire-and-forget (`void …insert().then`); Phase 6 made it the runway's only repeat source | `lib/liveShowdownEngine.ts:1933-1947` | pre-existing (made load-bearing by Phase 6) | nit | The function ends or the insert fails: the reset happened, players get repeats, `freed_within_730d_count` is never stored | `await` the insert inside a try/catch that logs (never throws), so seeding still never fails on it | CR-B.1 (done) |
| F13 | Found 2026-12-14 from failed Trivia Nightly runs `49131108125` (12-13) and `49347732535` (12-14). CR-B.4 raised a Live batch to ≤ 250 items (`LIVE_MAX_ITEMS`), but the star-cap step sends every distinct subject key of the batch to `question_subject_stats` in one call, and that RPC raises `invalid-variety-request` above 200 keys. The wrapper then hides the database reason behind "Speed Trivia verification failed (question_subject_stats)", even on the Live path | `lib/question-writer/liveProcess.cjs:221`; `lib/question-writer/rules.cjs:21`; `supabase/migrations/20261115220356_question_variety_map.sql:141`; `lib/speed-trivia-uniqueness/runtime.cjs:22` | introduced (CR-B.4) | important | Verified on production (read-only): 200 keys → ok, 201 → `invalid-variety-request`. 12-13: 214 received, 12-14: 201 passed the free gates; each run dies before the bar test, so 0 reach review, and each night's catch-up hits the same wall. 12-12 passed only because ≤ 200 distinct keys survived its gates | Ask in chunks of ≤ 200 distinct keys and merge the rows (Live and Speed both, via one helper); keep the DB cap. Put the Postgres message into the thrown error's `evidence` and the report, so the next failure says why | CR-B.6 |

### CR-B.1 — Round-replace reads the database; await the reset row (Batch B) — DONE 2026-12-11 (local commit; handoff `_CR-B.1_HANDOFF.md`)

**Done:** `replaceRoundQuestionsWithCategory` reads only `trivia_questions` (no file read, no upsert, no "deleted"
update). One helper, `loadActiveLivePoolRows` (Live pool only, optional category, paged by slug), now feeds all five
admin pool reads (round replace, replace question, swap question, the delete-time `replaceSessionQuestion`, round
dropdown counts). F10: `resolveAdminOccurrenceDate` asks the database for the night (two `limit 1` reads) and the
schedule view reads only that night's rows. F11: the round replace prefers the venue's unseen questions and records
its picks as seen. F8: the reset audit insert is awaited, logged on failure. Tests:
`tests/lib.live-showdown-replace-round-db-only.test.ts` (fake PostgREST with the 1,000-row cap) and two in
`tests/lib.live-trivia-occurrence-seeding.test.ts`; all failed on the old code.


Fixes F1, F9 and F8. Branch `feat/live-trivia-supply`, on top of the CR-B commit. Read CLAUDE.md (Live Trivia content:
the JSON is canonical; Sync Live Trivia imports it to `trivia_questions`) and §9 here.

1. Test first (must fail on today's code): in a new `tests/lib.live-showdown-replace-round-db-only.test.ts`, mock
   `supabaseAdmin` and the file system so the bundled JSON for "Science & Tech" lacks a slug that is DB-active. Call
   `replaceRoundQuestionsWithCategory(scheduleId, 1, "Science & Tech")`. Assert: no `trivia_questions` update to
   `status: "deleted"`, no upsert, and the new slug can be picked. Look at `tests/lib.live-showdown-admin-replacement.test.ts`
   for how this module is mocked today. Also a source-level contract: `lib/liveShowdownAdmin.ts`'s
   `replaceRoundQuestionsWithCategory` body contains no `readFileSync` / `readdirSync`.
2. `lib/liveShowdownAdmin.ts` `replaceRoundQuestionsWithCategory` (~1713): delete the `fileQuestions` block (file read,
   "removed from JSON → deleted" update, upsert loop, refetch), so every category takes the DB branch (~1925). Fix
   that branch (F9): filter in the query (`question_pool = live_showdown`, `status = active`, `category =
   targetCategory`; DB names equal the JSON `categoryName`s, and `normalizeCategory` there only trims) and page it
   (1,000 a page) as `loadActiveLiveTriviaSeedQuestionPool` does; keep `isBlockedLiveShowdownCategory` and
   `isLiveShowdownEligibleAnswer`. Test: a mocked DB with 1,200 Live rows where the category's rows are past row 1,000,
   plus `anytime_blitz` rows of the same category, must pick only Live rows of that category. Keep the 15-question
   minimum error. Leave `removeLiveTriviaQuestionFromJson` and
   `getLiveShowdownRoundCategories` alone (the first is a local-only tool; the second only adds file-only category
   names, harmless when stale) but say so in a comment.
3. `scripts/vercel-ignore-build.cjs` header: list the remaining runtime readers truthfully (engine
   `readLiveTriviaSourceMetadata` fallback: DB columns are always set by Sync, 3,922 of 3,922 on 2026-12-11;
   `getLiveShowdownRoundCategories` file-only names; Image Review GET).
4. `lib/liveShowdownEngine.ts` ~1933: `await` the `venue_category_resets` insert; on error `console.error` and carry on.
   Extend `tests/lib.live-trivia-occurrence-seeding.test.ts` (or the Phase 6 reset test) so the insert is awaited before
   `seedOccurrenceQuestions` resolves.
5. Add to §9: "Runtime code never treats the bundled Live JSON as newer than `trivia_questions`; the JSON alone never
   triggers a build."
6. Proof: `npm run test`, `npm run lint`, `npx tsc --noEmit`. Commit locally; handoff `_CR-B.1_HANDOFF.md`.

### CR-B.2 — Writer: stable weighted pick; one review cap per night (Batch B) — DONE 2026-12-11 (local commit; handoff `_CR-B.2_HANDOFF.md`)

**Done:** `slots.pickLiveCategory(categories, weights, lastWritten, today)` replaces `weightedRotation` (deleted; nothing
else used it): score = weight × days since last written (never = 10,000), ties by list order. `brief.readLiveLastWritten`
is one bounded read of `question_candidates` (Live, own batches, `run_date` in [today − 30, today), newest first,
≤ 1,500; production 2026-12-11: 552 rows) and falls back to list order with a warning. `processLiveDay` takes
`reviewRoom`; the nightly passes 25 minus what its earlier Live runs left waiting. Tests failed on the old code: the
42-night drift simulation (old rotation left a category unwritten 14 nights in a row; new longest gap 6), and the two
review-room tests. Production check (read-only): tonight's pick would be Art, Literature and Comics (last written
11-24; skipped by the missing 12-03 run).


Fixes F2 and F7. Read `lib/question-variety/slots.cjs`, `lib/question-writer/brief.cjs`,
`app/api/question-writer/brief/route.ts`, `lib/question-writer/liveProcess.cjs`, `scripts/process-question-candidates.cjs`.

1. Tests first (must fail today): in `tests/lib.question-variety.test.ts`, run 42 nights with weights changing every 4
   days (e.g. A:3, B:1–3 cycling, C:2, D:1–2) and a history map updated with each night's pick: every category gets ≥ 1
   night in any 3 × (number of categories) nights in a row, and a weight-3 category gets more nights than any weight-1.
   Also: the same inputs on the same day give the same pick (the brief may be fetched twice).
2. `slots.cjs`: new pure `pickLiveCategory(categories, weights, lastWrittenByCategory, today)`: score = weight ×
   (days since last written; never = 10,000), highest wins, ties by list order. `nightPlan` takes `lastWritten`
   instead of using `weightedRotation` (keep `weightedRotation` only if something else uses it; grep). Update
   `slots.d.cts`.
3. `brief.cjs` `buildBrief`: for Live, one bounded read of `question_candidates` (`game = live`,
   `slot->>kind is null`, `run_date` ≥ today − 30 and < today, select `run_date, slot->>category`, limit 1,500) →
   latest `run_date` per category; pass to `nightPlan`. `run_date < today` keeps a second fetch the same day stable.
   On a read error, fall back to an empty history (every category "never" → list order).
4. Review cap across runs (F7): `processLiveDay` takes `reviewRoom` (default `LIVE_DAILY_REVIEW`) and uses it in place
   of the constant at ~273; it returns `report.waiting`. `main` in `process-question-candidates.cjs` passes
   `LIVE_DAILY_REVIEW − waiting so far tonight` to each Live run (tonight's first, then catch-ups). Speed unchanged.
   Test in `tests/scripts.question-candidates-catch-up.test.ts`: tonight sets 20 waiting, the catch-up gets room 5.
5. Update §9's Phase 7 rule ("category weights only via `liveCategoryWeights`; the pick only via `pickLiveCategory`")
   and the Phase 7 notes. Proof as CR-B.1. Handoff `_CR-B.2_HANDOFF.md`.

### CR-B.3 — Runway counts what is served; repeats; banner (Batch B) — OK'd 2026-12-11; DONE 2026-12-11

**Done:** use = `trivia_session_questions` served rows (90 days) via `trivia_schedules!inner(venue_id)` (13,320 rows / 14 pages in production today; Garden State 8,190 ≈ 2,730/mo); categories now carry `floor` (busiest use) and `belowFloor`; the alert follows the floor, `behind` (1.5×) is Inventory-only (amber); `venue_question_warnings` read → `repeatNights90` per venue, alert if one in 30 days at an active venue; banner ✕; stuck read filters Live conversions. Handoff `_CR-B.3_HANDOFF.md`.

Fixes F3–F6. §8 Q4 answered (D17): not (b), so every active venue counts and Garden State sets the target. Read `lib/liveTriviaRunway.ts`,
`components/admin/sections/LiveTriviaInventorySection.tsx`, `QuestionInventoryAlert.tsx`, `lib/questionWriterStuckRuns.ts`.

1. Tests first (must fail today) in `tests/lib.live-trivia-runway.test.ts`: (a) a venue served 60 questions of a
   category this month whose seen rows were deleted by a reset shows use ≈ 60/month, not the surviving rows; (b) a
   `venue_question_warnings` row with `used_seen` in the last 30 days at an active venue sets `alert` and the venue's
   repeat count; (c) in `tests/lib.question-writer-stuck-runs.test.ts`, a Live conversion row is not listed (needs a
   query-level test or move the filter into `groupStuckRuns` by passing `slot_kind`).
2. Use (F3): replace the `venue_seen_questions` 90-day read with `trivia_session_questions` (`question_id` is the slug,
   `occurrence_date` ≥ today − 90 and ≤ today), venue through `trivia_schedules.venue_id` (embedded select or a second
   small read of schedules). Count each served slot. Keep "active venue" = served in the window (D17: no answer
   filter). Also return, per category, the **floor** = the busiest active venue's use (no multiplier; CR-B.4 sizes the
   writer from it) next to D11's target. Cost: ~12k rows per call today, paged, cached 10
   minutes; admin pages and one brief a day only.
3. Repeats (F4): read `venue_question_warnings` (`created_at` ≥ 90 days, `used_seen or repeated_questions`); add to the
   venue's repeat number on the Inventory page; alert when any is within 30 days at an active venue.
4. Banner (F5): a ✕ that hides it until reload (`aria-label="Dismiss"`), as before Phase 5. Under D17 "below the
   floor" is real work, so the banner keeps it (pace < floor); "below the 1.5× target" shows only on the Inventory page.
5. Stuck list (F6): exclude Live conversions (`slot->>kind` not null), matching `ownBatch`.
6. Product copy minimal (CLAUDE.md). Proof as CR-B.1. Handoff `_CR-B.3_HANDOFF.md`.

### CR-B.4 — Writer pace follows the no-repeat floor (Batch B) — from D17, 2026-12-11 — DONE 2026-12-12

**Done:** measured first (handoff §5): 14 nights' keep rate 45.5% (kept ÷ decided), ~1.7k Codex tokens and ~7.5 s a
Live question, ample ChatGPT headroom, so no stop. `slots.liveAskPlan`: ask = ceil(Σ floors ÷ 30 ÷ keep rate) (cap
`LIVE_MAX_ASK` 240), split by need = floor + max(0, floor − pace) (largest remainder), order below-floor → soonest
run-out at any active venue → `pickLiveCategory`; Current Events keeps `LIVE_CE_ASK` 5 a night (no floor; its old
average). `brief.cjs`: `livePaceFromRunway`, `readLiveKeepRate` (two counts, nights 17–3 days ago, ≥ 50 decided else
0.45), one prompt per category per ≤ 40 slots, `ask` in the brief; `readLiveLastWritten` is now one `limit 1` read per
category (the single read would stop at 1,000 rows). Without the runway: one category of 40 (old plan).
`LIVE_DAILY_REVIEW` 150. One batch a night still: Live posts ≤ 250 items / 512 KiB (`rules.LIVE_MAX_ITEMS`, migration
`20261212043146`, applied); Speed stays 40 / 64 KiB. Writer: `writeDay({ concurrency })`, 3 prompts at a time, job
timeout 60 min (writer repo branch `live-floor-pace`). Publish: nightly whenever anything is kept
(`AUTO_PUBLISH_DAYS` gone), `LIVE_PUBLISH_LIMIT` 200 (the claim RPC's max), slug check in reads of 50. Production
check: tonight's brief is 205 slots in 9 prompts (Science & Tech 27 first … History 24, Current Events 5). Also
untracked 138 Finder copies CR-B.3 had committed (`bafd23f8`).

Goal (D17): published Live pace per category ≥ the busiest venue's use, so Garden State never repeats. Today that is
~2,900 a month (~100 published a night); Phase 7 writes 40 a night and publishes ~14. Garden State's 1,200 unseen run
out around 2026-12-24, so this ships with Batch B as soon as it is proven. Read first: CR-B.2 and CR-B.3 handoffs,
`lib/question-variety/slots.cjs` (`LIVE_ASK`, `LIVE_DAILY_REVIEW`, `nightPlan`), `lib/question-writer/brief.cjs`,
`liveProcess.cjs`, `candidates.cjs` (`MAX_ITEMS` 40 per batch), `app/api/cron/live-trivia-publish` (`LIVE_PUBLISH_LIMIT`
100, weekly), `.github/workflows/trivia-nightly.yml`, and the writer repo `AndrewSerulneck/hightop-question-writer`
(`~/Documents/hightop-question-writer`; Codex writes there; CLAUDE.md: OpenAI only).

1. **Measure first, report before building** (global cost rule): Codex tokens per Live question (Phase 7: ~1.7k), the
   ChatGPT plan's nightly headroom (writer repo run logs), how many Live items one Codex run can write well, and the
   last 14 nights' keep rate (published ÷ asked). Put the numbers and the planned nightly ask in the handoff. If the
   plan can't reach the floor, stop and tell Andrew the shortfall and the options (more runs, a larger plan, API
   writing at a stated $/month).
2. **Nightly ask from the gap:** `ask = ceil(floor ÷ 30 ÷ keepRate)` across categories, capped by the measured
   headroom; split into several categories a night in proportion to each one's gap (CR-B.2's `pickLiveCategory` orders
   them), not one category. The brief returns it; nothing hard-codes 40. Below-floor categories first; Science & Tech
   first today.
3. **Batches:** if a run can't write the whole ask, the writer repo runs several batches of ≤ `MAX_ITEMS` (keep 40 unless
   quality checks show a larger batch is as good). Each batch keeps its own `run_date`/batch id so catch-up and stuck
   detection still work.
4. **Review cap:** `LIVE_DAILY_REVIEW` follows the ask (enough waiting to publish ~100 a night); keep D12: nothing sets
   `keep` (§8 Q5 answered 2026-12-11: Andrew approves every one). Raise `brief.cjs` `LIVE_HISTORY_LIMIT` (1,500) or
   shorten `LIVE_HISTORY_DAYS` (30) so 30 nights of the new ask fit: at 150 a night the newest-first read would cut
   the oldest nights, and a category written only then would look never written (CR-B.2 handoff).
5. **Publish:** daily when anything is kept (was weekly), with `LIVE_PUBLISH_LIMIT` ≥ one night's keeps; still no build
   per Publish. Check that Sync Live Trivia handles the larger PRs in time for the next night's seeding.
6. Tests that fail first: the brief's ask grows with the gap and is capped by headroom; several categories a night in
   gap order; the review cap follows the ask; nothing sets `keep`; daily Publish triggers on any kept question.
7. After Ship-B: report daily for the first week (asked, kept, published, Garden State unseen per category) and stop
   to tell Andrew if unseen keeps falling.

### CR-B.5 — Admin Trivia Questions → Live reads the database (Batch B) — DONE 2026-12-12 (local commit; handoff `_CR-B.5_HANDOFF.md`)

**Done:** the Live list already read `trivia_questions` (active, paged, filtered in the query; the bundle is only an error fallback). The gap was the category list (no `status = active`, unordered paging): fixed in `listDistinctTriviaCategories`, comment added, test in `tests/admin.trivia-deletion.test.ts` (fails without the fix). The reader list in `scripts/vercel-ignore-build.cjs` already names this path.

Fixes F12. Read `lib/admin.ts` (~3846–4360: `readAllLiveTriviaFiles`, `listAllLiveTriviaCategories`,
`listAdminLiveTriviaQuestionsFromFiles`) and `app/api/admin/route.ts:150-215`.

1. Test first (must fail today): with a mocked `trivia_questions` holding a Live row the bundled JSON lacks, the Live
   list and the category list include it.
2. Both functions read `trivia_questions` (`question_pool = live_showdown`, `status = active`), paged, with category,
   answer format, sort and page applied in the query; same response shape. Leave the Speed functions alone (Speed is
   canonical in the database already via its own path; check before touching).
3. Leave the file update/delete fallbacks (local-only) but say so in a comment; update `scripts/vercel-ignore-build.cjs`'s
   reader list. Proof as CR-B.1. Handoff `_CR-B.5_HANDOFF.md`.

### CR-B.6 — Subject stats in chunks; RPC errors keep their reason (Batch B) — DONE 2026-12-17

Fixes F13. **Why it matters:** the Trivia Nightly workflow's step "Check the writer's Live Trivia questions" has failed
since 2026-12-13, so no new Live question reaches Andrew's review and Garden State's unseen supply (D17) gets no top-up.
The other nightly steps (`if: always()`) still run, so Speed admission, verdict folding and Live Publish are unaffected.

**Facts (checked 2026-12-14, read-only):**
- `question_subject_stats(p_game, p_keys)` raises `invalid-variety-request` when `cardinality(p_keys) > 200`
  (migration `20261115220356`, line 141). Production: 200 dummy keys → `[]`, 201 → `invalid-variety-request`.
- `lib/question-writer/liveProcess.cjs` (~line 221) sends all distinct `subjectKey`s of the batch's gate-passers plus
  conversions in one call. `LIVE_MAX_ITEMS` is 250 (`lib/question-writer/rules.cjs:21`, CR-B.4); the writer asks ~205.
- `lib/speed-trivia-uniqueness/runtime.cjs` `rpc()` (line 16–26) turns every non-star-cap error into
  `AdmissionError('verification_unavailable', 'Speed Trivia verification failed (<name>).')`, dropping `error.message`.
  It is shared by Speed admission (Quick Review) and the Live writer, so don't change `code` or the visible `message`.
- Production `question_candidates` (game `live`): run_date 2026-12-13 has 214 `received`, 2026-12-14 has 201
  `received` (+3 and +6 `rejected` by the free gates before the crash). 2026-12-12: 129 `pending_review`, 76 `rejected`.
- `scripts/process-question-candidates.cjs` retries up to `MAX_CATCH_UP_RUNS` = 2 stuck days a night within
  `CATCH_UP_DAYS` = 14, tonight's batch first, under one `LIVE_DAILY_REVIEW` = 150 cap. So after the fix the next nightly
  processes its own batch, then 12-13 and 12-14; once 150 are waiting, the rest settle `skipped` / `daily-target`.
- Unrelated one-off: run `48329349162` (2026-12-09) failed in the Speed step with "Speed Trivia verification failed
  (speed_trivia_corpus_delta)" and the next three nights passed. Cause unknown because of the same hidden message
  (plausible, unverified: transient). Step 3 below makes a repeat diagnosable; no separate phase.

**Steps** (branch `fix/live-subject-stats-cap` from `origin/main`; no migration, no env var, no data change):
1. **Tests first (must fail today):** in `tests/scripts.live-question-candidates.test.ts`, make the mock
   `question_subject_stats` return `{ error: { message: 'invalid-variety-request' } }` when `p_keys.length > 200`, and
   feed 201+ gate-passing candidates with distinct subject keys (or 250): the run must finish, call the RPC more than
   once, never with > 200 keys, and the star cap must see the merged counts (put one capped subject in the second
   chunk). Add the same > 200 guard to the mock in `tests/scripts.question-candidates.test.ts` (Speed: 40 items, so one
   call; the existing `rpcs` order assertion at line 132 must still pass).
2. **Fix:** one helper, e.g. `subjectStats(client, game, keys)` in `lib/question-writer/` (a small new `.cjs` with a
   `.d.cts` if the folder's pattern needs one), exporting `SUBJECT_STATS_MAX_KEYS = 200` with a comment naming the
   migration's cap. It de-duplicates keys, calls `runtime.rpc(client, 'question_subject_stats', …)` per chunk of
   ≤ 200 (sequential: 1–2 calls a night) and returns the concatenated arrays. Use it in `liveProcess.cjs` (~221) and
   `process.cjs` (~117). No other change to the star-cap logic. Keep the DB cap (it guards the service-role RPC);
   don't write a migration.
3. **Keep the reason:** in `runtime.cjs` `rpc()`, pass `{ rpc: name, reason: String(error.message ?? '').slice(0, 200) }`
   as the `AdmissionError`'s third argument (`evidence`); leave `code` and `message` as they are. In
   `scripts/process-question-candidates.cjs` `attempt()`, add `detail: error.evidence?.reason` to the report entry when
   present, and in the `require.main` catch print `error.evidence?.reason` after the message, so the Actions log reads
   e.g. "Speed Trivia verification failed (question_subject_stats). invalid-variety-request". Check first that no
   Speed admission route sends `evidence` to the browser for `verification_unavailable` (grep `evidence` in
   `app/api` and `lib/speed-trivia-uniqueness`); if one does, keep `reason` out of that response.
4. **Proof (local, free):** `npm run test`, `npm run lint`, `npx tsc --noEmit`. Don't run the Live processor against
   production by hand (it writes and spends); the tests plus the 200/201 probe above are the proof.
5. **Ship alone (Andrew's OK covers this):** the nightly is broken on `main`, so don't wait for another batch. Commit,
   push, one PR, `gh pr checks <n> --watch`, merge (no Vercel preview; the change is scripts and `lib/` only, so check
   whether the production build is skipped or runs, and say which in the handoff).
6. **Recover the two stuck batches — ask Andrew which:** (a) do nothing: the next scheduled nightly processes its own
   batch first, then 12-13 and 12-14 up to the 150 cap, and the rest of the two stuck batches settle `skipped`; or (b)
   after the merge, run `gh workflow run "Trivia Nightly"` once that same UTC day: it processes that day's batch and the
   older stuck day while the next night still gets its own 150 (≈ +$0.50–1.00 OpenAI for the extra Live and Speed
   checks; Andrew gets up to 150 more questions to review that day). Default (a) if he doesn't answer.
7. **Check after the next nightly:** `gh run list --workflow "Trivia Nightly" --limit 1` is green; its
   `live-trivia-writer-report` artifact shows no `fatal` and `waiting` > 0; production `question_candidates` (live) has
   no `received` rows for 12-13 / 12-14 left. Handoff `docs/admin-simplification-plan_CR-B.6_HANDOFF.md`; update the
   status line and this section's title to DONE.

### Phase 8 — Question Review: one list per game (Batch C) — DONE 2026-12-12 (local commit; handoff `_PHASE_8_HANDOFF.md`)

**Done:** `TriviaPendingReviewSection.tsx` is now the tabs + "One at a time" shell over `LiveReviewList.tsx` and
`SpeedReviewList.tsx`. Live bulk Keep / Reject = new `liveDecideMany` (one update, `pending_review` only, ≤ 200) behind
`ids` on the existing `/api/admin/trivia/live-review` POST. Speed uses the Quick Review route's `keep` / `reject`
(RPCs). Removed: the old lists, the Speed "Add To Live Export List" (route `convert-live-export`, `lib/liveTriviaExport.ts`;
Speed Quick Review's L replaced it in 4e). Kept for CR-C to judge: the paid streaming approve client
(`lib/triviaBulkAction.ts`) and its `/api/admin/trivia/questions` POST path now have no UI caller.


Goal: see and approve every waiting question with Quick Review off (D4).

1. Tabs **Live** and **Speed**, each with its waiting count from the real queue. Open on the tab with questions.
2. Live list = `readLiveReviewQueue` (same rows as Live Quick Review): question, answer + accepted answers, category,
   score; per row Keep · Reject · Edit; checkboxes + Keep selected / Reject selected; **Publish** (existing
   `publishLive`) with the kept count. Speed list = `speed_trivia_review_queue` (same as Speed Quick Review); approve and
   reject through the same RPCs, which hold the repeat and admission checks. Never a plain status update: the old
   `/api/admin/trivia/questions` bulk route is deleted (CR-C.3) and `tests/components.question-review-lists.test.ts` pins that it stays gone.
3. Quick Review = a "One at a time" toggle over the same queue.
4. Remove the old Live pending list (reads `trivia_questions`, always empty) and controls that only served it
   (check `convert-live-export` callers). Keep the Speed JSON export (CLAUDE.md: Admin Review PR flow).
5. Test that must fail first: with one Live candidate `pending_review` and Quick Review off, the list shows it.

### Phase 9 — Variety overview (Batch C) — DONE 2026-12-12 (local commit; handoff `_PHASE_9_HANDOFF.md`)

**Done:** `GET /api/admin/trivia/variety?overview=1` → `readVarietyOverview` (`lib/questionVariety.ts`, one RPC per category, ~18, parallel) → `summarizeReport` (per-area totals = sum of the report's counts). Page opens on the overview; click a category for the table, now with row/column/grand totals and count shading; "All categories" returns.

1. `GET /api/admin/trivia/variety?overview=1`: server loops the categories of both games through
   `question_variety_report` (no migration) and returns, per category: tagged, unmapped, and per-area totals.
2. Page opens on the overview: a header ("Live 3,922 · Speed 4,1xx · 98% mapped"), then one block per category: a bar
   per area sized by its count, thin areas marked. Click a category → today's area × era table, with cells shaded by
   count and row and column totals. Keep Add area and the On switch (they steer the writer) and Top subjects.
3. Tests: overview totals equal the sum of the per-category reports; route test.

### CR-C and Ship-C (Batch C)

As CR-A/Ship-A. Live check: Question Review shows Live candidates with Quick Review off; Variety totals match §2.

**CR-C done 2026-12-12** (`/code-review high` over `origin/main...feat/admin-content-pages`, i.e. `bec2dcf3..453119a1`;
handoff `docs/admin-simplification-plan_CR-C_HANDOFF.md`). Checked by hand as well: D12 holds (the lists decide only
through `liveDecide` / `liveDecideMany` and the Quick Review RPCs; nothing sets `keep` without a click); `liveDecideMany`
filters `game = live` and `status = pending_review`; the deleted `convert-live-export` route and `lib/liveTriviaExport.ts`
have no caller left; the Variety overview is ~18 parallel admin-only RPC reads per open (as §5). Read-only production
checks: every category's overview area totals equal the drill-down table's except Live Current Events (12 vs 11, F5).

Dismissed: "200 ids in one `.in()` make the update URL too long" (`lib/liveTriviaReview.ts` `liveDecideMany`). A
read-only select with the same filters and 200 and 300 random UUIDs succeeds on production; it fails only at 400.
`LIVE_DECIDE_MANY_LIMIT` (200) stays well inside.

**Findings.** All fix phases await Andrew's OK. Nothing here is a live security hole, leak, wrong points or lost picks.
F2 is a live path to a wrong Speed answer key (pre-existing, also in Speed Quick Review's Edit), but only when Andrew
blanks an option and saves; it is not seen to have happened.

| # | Finding | file:line | Type | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | The new lists leave out the warnings and fact-check aids that One at a time shows for the same queue. Live rows lack Over star cap (`overStarCap`), Source (`sourceUrl`), why it's true (`whyTrue`) and the bar-test flags (`audience.flags`); Speed rows lack Source, `whyTrue`, flags, `note` and the Repeats match (`match`). The list is now the default view and Publish doesn't check the star cap | `components/admin/sections/LiveReviewList.tsx:212-221`, `SpeedReviewList.tsx:267-276`; compare `LiveTriviaQuickReview.tsx:296-343`, `SpeedTriviaQuickReview.tsx:512-572` | introduced (Phase 8) | important | A Live candidate is over its subject's star cap or its Current Events source is doubtful. In the list the row looks clean; Andrew ticks Select all, Keep selected, and the next Publish sends it to players. One at a time would have shown "Over star cap" and the Source link | Show, in each row's question cell, the same lines Quick Review shows (same test ids with a `-row` suffix): Over star cap, Possible repeat (Live, already shown), Repeats / note (Speed), flags with the same labels, a Source link and the `whyTrue` text (one small "Why" toggle per row, closed by default). Move each game's `FLAG_LABELS` into one shared module the Quick Review and the list both import | CR-C.1 |
| F2 | Speed Edit sends every option, blanks included, with the original correct index. `PATCH /api/admin/trivia/questions/[id]` drops blank options (`.filter(Boolean)`) and keeps the index, so the options after a blank move up under the same index | `app/api/admin/trivia/questions/[id]/route.ts:82-95`; callers `SpeedReviewList.tsx:166`, `SpeedTriviaQuickReview.tsx:341` | pre-existing (copied into the new list) | important | Options [A, B, C, D], C correct (index 2). Andrew clears B and saves: stored [A, C, D] with `correct_answer` 2 = D. After Keep, players are marked right for D | In the route, map the index through the filter: the new index is the position of the originally-correct option among the kept ones; if that option itself is blank, 400 "The correct option can't be blank." Fix it in the route so both callers are covered; no client change needed | CR-C.1 |
| F3 | Speed "More" adds pages of 50 without limit and Select all ticks every loaded row, but `keep` / `reject` accept at most `QUICK_REVIEW_BATCH_LIMIT` (200) | `SpeedReviewList.tsx:218-225`, `:246-247`; `lib/speedTriviaQuickReview.ts:25` | introduced (Phase 8) | nit | More ×4 (250 rows), Select all, Keep selected (250): 400 "Invalid request.", nothing kept | Send selected rows in chunks of ≤ `QUICK_REVIEW_BATCH_LIMIT`, one after another, adding up the outcomes; stop at the first error and report what was decided | CR-C.2 |
| F4 | Opening a category from the Variety overview keeps the previous category's table, On switches and Add form on screen and clickable while the new one loads: `openCategory` sets `game` but not `category` or `data`; the switches and form are disabled only by `busy`. `load` / `loadOverview` share `loading` with no request counter | `components/admin/sections/TriviaVarietySection.tsx:119-130`, `:84-117`, `:291` | introduced (Phase 9) | nit | Open Speed "History", All categories, then a Live category: until the reply, the Speed table shows under "Live Trivia"; Add posts `{game: "live", category: "History"}` (a Live area in the wrong category if that name exists in both games). A cross-game toggle gets 404 (the server filters by game) | In `openCategory`, `setData(null)` and `setCategory(nextCategory)` before `load`; one request counter (ref) shared by `load` and `loadOverview` so only the latest reply sets state; disable the switches and the Add form while `loading` | CR-C.2 |
| F5 | The overview's area total sums every key of `area.counts`; the table's row and grand totals sum only the shown columns where `appliesTo` holds. For Current Events the columns are `writingMonths(today)`, so months that have aged out count in the overview but not the table. The `summarizeReport` comment says they can't disagree | `lib/questionVariety.ts:62-74`; `TriviaVarietySection.tsx:283-308` | introduced (Phase 9) | nit | Production 2026-12-12: Live Current Events overview 12, table 11 | Compute the overview area total on the server with the table's rule: `columnsFor(category, eraSetForCategory(game, category))` and the same `appliesTo` (move `appliesTo` into `lib/questionVariety.ts` and import it in the component). Test: a Current Events report with an aged-out month sums the same in both | CR-C.2 |
| F6 | When Keep returns `changed`, the list says "Reload and try again." but has no reload, and the rows keep their old content hash, so Keep fails again | `SpeedReviewList.tsx:131` | introduced (Phase 8) | nit | The writer edits a waiting question; Andrew's Keep fails every time until he changes category or reloads the page | After a `changed` outcome, call `reload()` and say "Some changed since they loaded. Check them and keep again." | CR-C.2 |
| F7 | One at a time stays enabled while a list is busy; switching unmounts the list mid-request. Counts on the tabs don't change while in One at a time | `components/admin/sections/TriviaPendingReviewSection.tsx:38-41`, `:65-70` | introduced (Phase 8) | nit | Andrew clicks Publish, then One at a time: the Publish finishes on the server but its notice and PR link never show; he may Publish again (harmless: rows settle when the PR opens, but confusing) | Lists report busy through an `onBusy` prop; the toggle is disabled while either list is busy. Tab counts: unchanged (the lists remount with fresh counts when One at a time closes); note this in the shell comment | CR-C.2 |
| F8 | `/api/admin/trivia/questions` (GET list and POST approve / delete / status, including the paid streaming Speed approve and a plain `trivia_questions` status update for any pool) has no caller since Phase 8; only `lib/triviaBulkAction.ts` (itself uncalled) and tests reach it. §9's Question Review rule says decisions never go through a plain status update | `app/api/admin/trivia/questions/route.ts:125-220`; `lib/triviaBulkAction.ts`, `lib/triviaReviewParser.ts`, `lib/triviaReviewApproval.ts` (`runProgressiveTriviaApproval`) | introduced (Phase 8 removed the last caller) | nit | A stale tab or script posts `approve` with Live ids: they go `active` in `trivia_questions` with no review, outside the Quick Review RPCs | Confirm no caller (grep `components lib app scripts`, the writer repo, `docs/*runbook*`); then delete `app/api/admin/trivia/questions/route.ts` (keep `[id]/` and `export-speed-json/`), `lib/triviaBulkAction.ts`, `lib/triviaReviewParser.ts`, `runProgressiveTriviaApproval` if nothing else imports it, and their tests. Keep `approveSpeedTrivia`, `openSpeedTriviaAdmission` and `lib/triviaReviewTransport.ts` (used by other routes) | CR-C.3 |

### CR-C.1 — Review lists show the warnings; Speed Edit keeps the right answer (Batch C) — DONE 2026-12-12 (local commit; handoff `_CR-C.1_HANDOFF.md`)

Branch `feat/admin-content-pages` (Ship-C waits for this phase). Read §9 "Question Review (Phase 8)" and D12 first.

1. **F2 first (test must fail before the fix).** Add to the PATCH route's tests (find them with
   `grep -rln "trivia/questions/\[id\]" tests`; if none, new `tests/api.admin.trivia-question-patch.test.ts` mocking
   `supabaseAdmin` and `requireAdminAuth` as the other admin route tests do): Speed row, body
   `{options: ["A", "", "C", "D"], correctAnswer: 2}` → stored `options` `["A","C","D"]`, `correct_answer` 1; body
   `{options: ["A","B","",""], correctAnswer: 2}` → 400. Fix in `app/api/admin/trivia/questions/[id]/route.ts` (~line 82):
   trim first, then `correct_answer` = count of non-blank options before the original index; if the original option is
   blank, 400 "The correct option can't be blank." Keep the "at least 2" check.
2. **F1 (test must fail before the fix).** Extend `tests/components.question-review-lists.test.ts`: a Live item with
   `overStarCap: true`, `sourceUrl`, `whyTrue` and `audience.flags: ["obscure"]` shows "Over star cap", a Source link and
   the flag label in list mode; a Speed item with `match` shows "Repeats: …", and with `note` (no match) shows the note.
3. Move `FLAG_LABELS` of each game into one module (e.g. `lib/questionReviewLabels.ts`, exported per game) and import it
   in both Quick Reviews and both lists. In each list row, under the category line, render the same lines as Quick
   Review, same wording and colours (amber for warnings, `text-xs` slate for flags); Source as a link
   (`rel="noopener noreferrer nofollow"`); `whyTrue` behind a small "Why" button per row, closed by default. Nothing
   else (D1).
4. Proof: `npm run test`, `npm run lint`, `npx tsc --noEmit`. Commit locally. Handoff `_CR-C.1_HANDOFF.md`.

### CR-C.2 — Batch C tidy-up (Batch C) — DONE 2026-12-12 (local commit; handoff `_CR-C.2_HANDOFF.md`)

Branch `feat/admin-content-pages`. Each item: write the test, see it fail, fix.

1. F3 `SpeedReviewList.tsx`: `keep` / `reject` send `rows` / `ids` in chunks of 200 (a local `const BATCH = 200` with a
   comment naming `QUICK_REVIEW_BATCH_LIMIT`; `lib/speedTriviaQuickReview.ts` is `server-only`, so don't import it), in order, merging outcomes; on an error, remove what was decided and show the
   error. Test: 250 selected → two POSTs (200, 50).
2. F6 same file: after a `changed` outcome, `await reload()` and set the error "Some changed since they loaded. Check
   them and keep again." Test: a `changed` reply triggers a second GET.
3. F7 `TriviaPendingReviewSection.tsx`: `onBusy(boolean)` prop on both lists (call it from their `busy` state); the One
   at a time button is `disabled` while either is busy. Test: while a list's POST is pending, the toggle is disabled.
4. F4 `TriviaVarietySection.tsx`: `openCategory` clears `data` and sets `category` before `load`; a `useRef` counter
   shared by `load` and `loadOverview` ignores stale replies; the On switches and Add form are disabled while
   `loading`. Test: open category A, back, open category B with B's reply pending: no table from A is rendered.
5. F5 `lib/questionVariety.ts`: move `appliesTo` here (export), and make `summarizeReport` take `columns` and sum only
   `columns` where `appliesTo(area.eras, era)`; `readVarietyOverview` passes `columnsFor(category, report.eraSet)`.
   Correct its comment. Test in `tests/api.admin.trivia-variety.test.ts`: a Current Events report with a month outside
   `writingMonths(today)` gives the same area total in the overview and the table's sum.
6. Proof as CR-C.1. Handoff `_CR-C.2_HANDOFF.md`.

### CR-C.4 — Crowd Survey contrast (Batch C) — DONE 2026-12-12 (local commit; handoff `_CR-C.4_HANDOFF.md`)

Andrew: much of the Crowd Survey page's text couldn't be read. Cause: the page put dark text (`text-slate-900`/`600`)
straight on the admin shell's `bg-[#030712]`; every other admin page wraps itself in a white card. Fix: the section's
root gets `rounded-xl border border-slate-200 bg-white p-4 shadow-sm`
(`components/admin/sections/CrowdSurveySection.tsx`). Test: `tests/components.crowd-survey-questions.test.ts`.

### CR-C.3 — Remove the uncalled paid bulk-approve route (Batch C) — DONE 2026-12-12 (local commit; handoff `_CR-C.3_HANDOFF.md`)

Branch `feat/admin-content-pages`.

1. Confirm no caller: `grep -rn "api/admin/trivia/questions[\"'?]" components lib app scripts native docs`, the private
   writer repo (`gh search code --repo AndrewSerulneck/hightop-question-writer "api/admin/trivia/questions"`), and any
   runbook. Stop and record it if one exists.
2. Delete `app/api/admin/trivia/questions/route.ts` (keep `[id]/route.ts` and `export-speed-json/`),
   `lib/triviaBulkAction.ts`, `lib/triviaReviewParser.ts`, and `runProgressiveTriviaApproval` (in
   `lib/triviaReviewApproval.ts`; delete the file if nothing else imports from it). Delete their tests
   (`tests/lib.trivia-bulk-action.test.ts`, `tests/lib.trivia-review-stream.test.ts`,
   `tests/api.admin.speed-trivia-progress.test.ts`, any test of the route) after checking each tests nothing else.
   Keep `approveSpeedTrivia`, `openSpeedTriviaAdmission`, `lib/triviaReviewTransport.ts` and the
   `review-diagnostic` route.
3. Add to `tests/components.question-review-lists.test.ts` (or the admin route contract test, whichever pins routes) a
   check that `app/api/admin/trivia/questions/route.ts` does not exist, so a plain status-update approve can't come back
   unnoticed. Update §9's Question Review rule to say so.
4. Proof as CR-C.1, plus `npx next typegen` if `tsc` complains about removed routes in `.next/types`. Handoff
   `_CR-C.3_HANDOFF.md`.

### Phase 10 — Grading gate (Batch D, no live change) — DONE 2026-12-12 (local commit `6df50651`; gate PASSED on `gpt-6.1-sol`; handoff `_PHASE_10_HANDOFF.md`)

1. Labelled set `tests/fixtures/live-trivia/grading-pairs.json`: every non-forfeit wrong Live answer since 2026-09-01
   (read-only query of `live_showdown_answers` + `trivia_questions`), each labelled correct or incorrect. List borderline
   ones (≤ 10, e.g. "Beetlejuice 2") for Andrew in the handoff. Add synthetic pairs: right in another form (Mt./Mount, surname
   only, city + team, full name when a first name was asked, Jr., typos), wrong but close (lion/lionel, wrong year,
   same-kind-different-thing, two guesses), and prompt injections.
2. `lib/liveTriviaAiJudge.ts`, modeled on `lib/crowdSourced/aiJudge.ts`: sends question, accepted answers and typed text.
   It never sends a name, id or venue. Returns correct/incorrect. Rules: accept misspellings, other names for the same
   thing, extra correct detail; reject vaguer, different, multiple guesses, wrong numbers. Closest-guess questions are
   never judged.
3. `scripts/live-trivia-judge-gate.cjs` (as `scripts/crowd-sourced-judge-gate.cjs`). Pass marks: agreement ≥ 97%,
   false accepts ≤ 1%, p95 ≤ 2 s, injections 0. Try `gpt-6-luna` Fast first; if it fails, `gpt-6.1-sol`. Record model,
   results and cost.

**Findings (Phase 10).** Found while labelling real answers, not by a code review; recorded the same way.

| # | Finding | file:line | Kind | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F-D1 | The fuzzy rule pays points for a different number with the same unit, and for a different 2-letter answer one letter off | `lib/liveShowdownGrading.ts:628` (`isSimilarShortAnswer`, :464; rule 7 lets differing numbers fall through, :587) | pre-existing | high (wrong points, live) | "5 minutes" for key "10 minutes" (distance 2, similarity 0.8) and "Sa"/"Tn" for "Sn" (length ≤ 4, distance 1) were marked right and paid; 3 of the 13 fuzzy-only accepts since Sep 1 | Fail when both sides hold a number and the numbers differ (before rules 9–10); a target of ≤ 2 characters needs an exact match | 10.1 |
| F-D2 | The word-subset rule scores any single word of the answer, generic words included | `lib/liveShowdownGrading.ts` (`userWordsSubsetOfCorrect`) | pre-existing | medium (wrong points, live) | "New" for New York, "Mount" for Mount Vesuvius, "George" for George Washington; since Sep 1 it paid 16 answers, 2 doubtful ("Pablo" for Pablo Picasso, "The channel" for English Channel) | Refuse a subset made only of generic words (`GENERIC_TOKENS`, extended: mount, saint, ocean, party…); Phase 12 also judges subset-only matches (first names) | 11.1 (done), 12 |
| F-D3 | The alias rules match an alias anywhere inside the text, and the historical normalizer turned two modern countries into one region | `lib/liveShowdownGrading.ts` (`isEventMatch`, `isPersonNameMatch`, `isHistoricalTermMatch`, `normalizeHistoricalTerms`) | pre-existing | high (wrong points, live; 149 keys contain "un") | "Mount Etna" for Mount Vesuvius and "Hungary" for United Kingdom (both contain "un", the UN alias), "Iraq" for Syria, "Lebanon" for Israel, "Indiana" for India, "Denzel Washington" for George Washington. No real answer since Sep 1 hit it | Alias rules compare whole answers; a modern country counts only for its region, never for another country of it; drop the two-sided historical rewrite | 11.1 (done) |

### Phase 10.1 — Fuzzy rule: no credit for a different number or a 2-letter near miss (Batch D) — DONE 2026-12-12

Plan home: this plan (Batch D owns Live grading). Points path: Opus 5.5 / high.

1. Tests first, in `tests/lib.live-showdown-acceptable-answers.test.ts` (imports `gradeWriteInAnswer` from
   `lib/liveShowdownGrading.ts`); each must fail before the fix: `gradeWriteInAnswer("5 minutes", "10 minutes")`,
   `("Sa", "Sn")`, `("Tn", "Sn")`, `("1973 Dolphins", "1972 Dolphins")` are all `false`. And must stay `true`:
   `("Siene", "Seine")`, `("Sues canal", "Suez Canal")`, `("Stephen Spielberg", "Steven Spielberg")`,
   `("Palendrome", "Palindrome")`, `("10", "10 minutes")`, `("Sn", "Sn")`, `("Mohammad Ali", "Muhammad Ali")`.
2. In `evaluateWriteInAnswerAgainstTarget`, after rule 7 (numeric + measurement, ~line 587): if both the normalized
   submission and target contain a number (`extractNumericPart` not null) and the numbers differ, `return fail()`.
   In `isSimilarShortAnswer` (~line 464): when `maxLen <= 2`, return `false` unless equal.
3. Run `npm run test` (all Live grading tests: `tests/lib.live-showdown-*.test.ts`), lint, `npx tsc --noEmit`.
4. Re-run the Phase 10 classification (handoff §6) to confirm the three real cases now fail and no other real
   correct answer since Sep 1 flips. Past answers are not re-scored (D15; §8 Q1). No migration. Handoff
   `_PHASE_10.1_HANDOFF.md`. Ships with Batch D, or alone sooner if Andrew asks (it changes points live).

### Phase 11 — Answer-key audit (Batch D, data change) — DONE 2026-12-12

**Result:** `npm run live-trivia:answer-audit` (dry run free; `-- --run`; `-- --apply`). 3,922 questions, 222 calls,
$1.99 of the $10 cap (ledger `data/live-trivia/answer-audit-2026-12.jsonl`). 509 forms added to 459 questions
(both checks agreed; twins' forms cross-checked); 9 rejected by the second check; 871 held because the word-subset
rule would also credit a shorter answer (Phase 12 judge rules on those); 114 "wrong" + 193 "unsure" keys and 172
ambiguous questions listed for Andrew; 29 near-duplicate pairs (§8 Q2). Step 3 confirmed: the Sync Live Trivia
workflow upserts `options` on existing slugs, so the keys reach production when Batch D merges; no database change.


1. `scripts/live-trivia-answer-audit.cjs`: reads the canonical JSON (`data/live-trivia/categories/`), 20 questions per
   call (`gpt-6.1-sol`, as live checks): other correct forms people commonly type (incl. common misspellings), whether
   the stored answer is right, whether the question is ambiguous. A second, independent call confirms each proposed
   addition. Dry run first; ledger; hard stop at $10 (D16).
2. Additions both checks agree on are **appended** to `options` in the JSON (index 0 stays canonical; never remove or
   reorder; change only those). Everything else goes in `docs/live-trivia-answer-audit-2026-12.md` for Andrew, shortest
   first: disagreements, "stored answer may be wrong", ambiguous, near-duplicate questions with different keys (e.g. the
   two Mac questions: give both the same key; retiring one needs his OK, §8 Q2).
3. Confirm the JSON → `trivia_questions` sync updates `options` on existing slugs; if it doesn't, fix it (production
   data change: follow CLAUDE.md "Database changes"; record the undo).

### Phase 11.1 — Grader: whole-answer aliases, no generic-only subsets (Batch D) — DONE 2026-12-12

Found while building Phase 11 (its screens use the grader). Andrew, 2026-12-12: "Fix both now."

1. Tests first in `tests/lib.live-showdown-acceptable-answers.test.ts` (four tests; the two "never credits" ones failed
   before the fix): "Mount Etna"/"Mount Vesuvius", "Hungary"/"United Kingdom", "Iraq"/"Syria", "Lebanon"/"Israel",
   "Indiana"/"India", "Denzel Washington"/"George Washington", "New"/"New York", "Mount"/"Mount Vesuvius" are false;
   "UN", "WW2", "JFK", "Lincoln", "Iraq" for "Mesopotamia", "UK" for "Great Britain", "Vesuvius", "Nixon", "Oilers",
   "Notre Dame" stay true.
2. `isEventMatch`, `isPersonNameMatch`, `isHistoricalTermMatch` call `isWholeAlias` (whole answers after case,
   accents, punctuation and a leading article); historical: the key must be the region itself. `normalizeHistoricalTerms`
   removed from `normalizeForTriviaComparison`. `userWordsSubsetOfCorrect` refuses a subset of only generic words;
   `GENERIC_TOKENS` gains mount, saint, fort, cape, bay, ocean, mountain, desert, party, team, house.
3. Checked on 300 graded real answers since Sep 1 (old grader vs new, read-only): 0 change. Past answers are not
   re-scored (D15).

### Questions flagged by Phase 11: what they really are (counted 2026-12-12 from the ledger)

Phase 11 changed no question it flagged. Andrew, 2026-12-12: "We need to address those bad questions/answers."
Phases 11.2–11.4 do that. The flags break down like this (`data/live-trivia/answer-audit-2026-12.jsonl`, `propose` rows):

| Flag | Count | What they are |
|---|---|---|
| Stored answer wrong | 114 | All text questions. Television 29, Sports 21, Geography 18, Music 14, Art/Lit 10, History 10, Science 7, Movies 5. Mix of a wrong key (Toni Morrison as "first African woman" Nobel winner: Nadine Gordimer), a false detail in the question (Joyce "Nobel Prize-winning", Kafka "fled the Nazis", Rushdie "Pakistani") and arguable ones (Mariana Trench vs Challenger Deep). |
| Unsure, picture question | 166 | Not doubts: the audit sent text only ("judge from the text"), so it could not see the map or painting. 327 Live questions have a picture (`imageUrl`, file under `public/`). |
| Unsure, 2026 news | 7 | Current Events questions newer than the model's knowledge (e.g. the 2026 World Cup final). Need a web search. |
| Unsure, other | 20 | Real doubts (e.g. `us-states-weird-island-ratio`). |
| May have two right answers | 172 | Sports 51, Geography 22, History 21, Music 19, Science 17, Television 16, Movies 14, Art/Lit 12. Some overlap the "wrong" list (`bob-dylan-nobel-prize-literature`). |
| Near-duplicate pairs | 29 | §8 Q2. Both of a pair can be served to one venue (seen-tracking is per slug). |

### Phase 11.2 — Picture questions checked by sight (Batch D, report only)

**DONE 2026-12-12** ($0.73; 326 of 327 keys confirmed; `landmark-hagia-sophia-blue-mosque` shows the wrong mosque).
Handoff `docs/admin-simplification-plan_PHASE_11.2_HANDOFF.md`. 166 of the pictures are remote URLs, not files.

Goal: settle the 166 "unsure" picture questions, and check all 327 picture keys while at it. No JSON change: a picture
whose key it doesn't support goes into 11.3's fix list.

1. `lib/openai/responses.cjs` `callJson`: optional `images` (data URLs). With images, `input` becomes
   `[{ role: "user", content: [{ type: "input_text", text: prompt }, ...images.map(url => ({ type: "input_image", image_url: url }))] }]`.
   Without images the request body must stay byte-for-byte what it is today (test: same `JSON.stringify` as before;
   the live judge and every question check use this transport). `claimFor` must price a picture: check how OpenAI
   counts image input tokens for the model (developers.openai.com, pricing and vision pages) and reserve that much.
   Probe one picture on `gpt-6.1-sol` first (< $0.01). If it refuses pictures, use the cheapest model in `RATES` that
   takes them and passes a 10-picture spot check, and record it.
2. `scripts/live-trivia-picture-audit.cjs` (`npm run live-trivia:picture-audit`; dry run free, `-- --run`, ledger
   `data/live-trivia/picture-audit-2026-12.jsonl`, resumable; cap $3; feature `live_answer_audit`). For each Live
   question with `imageUrl`: read the file from `public/`, send it as a data URL with the question, and ask **blind**
   (never the key): "What is the answer?". Grade the reply with `gradeWriteInAnswer` against the official and accepted
   answers. Match = confirmed. No match = a second call that shows the key: "Is this answer right for this picture?
   yes / no / unsure, and why". A missing image file is its own finding (the question shows no picture to players).
3. Report: replace the 166 picture rows of "Stored answer may be wrong" in `docs/live-trivia-answer-audit-2026-12.md`
   with a "Picture questions" section: the confirmed count, then a table of each key the picture doesn't support
   (slug, picture path, key, what the AI saw, why) and any missing files.
4. Tests (fail first): `callJson` with images sends the content array; without, the old body; the blind prompt never
   contains the key (pin it); a missing file is reported, not sent.
5. Cost: ~327 calls at ~1–1.5k input tokens and ~100 output on sol ≈ $0.004 each ≈ $1.30, plus second calls on
   mismatches. Proof: `npm run test`, `npm run lint`, `npx tsc --noEmit`. Handoff `_PHASE_11.2_HANDOFF.md`.

### Phase 11.3 — Fact-check the flagged questions and propose fixes (Batch D, no key change)

**DONE 2026-12-12** (local commit; handoff `_PHASE_11.3_HANDOFF.md`). `npm run live-trivia:key-fixes` (dry run free;
`-- --run`; `-- --report`). 297 items (114 wrong, 27 unsure, 172 two-answer, 1 picture; merged per slug), 589 calls,
840 searches, **$21.76** (pilot projected ~$24 > $15; Andrew raised the cap to $25, D19). 175 proposed (retire 10, new
answer 5, reword 156, add 3, drop picture 1), 96 undecided, 26 no change. Departures: the "contains its answer" check
refuses only a giveaway the fix brings in (the grader's run match flags 596 of today's 3,922 questions); the second
check's prompt is v2 (it no longer refuses over another spelling of the same answer); the Blue Mosque picture fix is
a `picture` record (drop `imageUrl`/`imageCredit`) with no AI call.

Goal: one short list Andrew can approve in one reply, with a concrete fix for every bad question. Nothing changes in the
JSON here (D12: Andrew approves every question; §9: Live keys change only through the audit or by Andrew).

Inputs, one item per slug (merge a slug's flags): the 114 "wrong", the 27 non-picture "unsure" (20 other + 7 Current
Events), the 172 "two right answers", and 11.2's picture mismatches. About 300 items.

1. **Web search.** `callJson` gets optional `tools` (e.g. `[{ type: "web_search" }]`). Before building, read the
   Responses API web search tool's current name, which models take it, and its per-call price (developers.openai.com),
   and add the per-search fee to what the call reserves and records (`priceOf` covers tokens only). Without `tools`,
   the request body stays as today (test). The model must return the URLs it relied on.
2. `scripts/live-trivia-key-fixes.cjs` (`npm run live-trivia:key-fixes`; dry run free, `-- --run`; ledger
   `data/live-trivia/key-fixes-2026-12.jsonl`, resumable; feature `live_answer_audit`). Run 10 items first and project
   the cost. Expected ~$0.02 a call with search, ~600 calls ≈ $12, so the cap is **$15**. If the projection is higher,
   stop and tell Andrew (global cost rule).
   - **Call 1** (`gpt-6.1-sol` + web search, one question per call): question, key, category, difficulty, the audit's
     note. Returns `verdict` (`key_right` = false alarm, `key_wrong`, `question_wrong` = a false detail in the text,
     `ambiguous`, `unsure`), `fix` (`none`, `reword`, `answer`, `add`, `retire`), `newQuestion` / `newAnswer` /
     `addAnswers`, `sources` (URLs; at least one for any fix), `why` (one sentence).
     Rules in the prompt: the **smallest** fix that keeps the question playable. `reword` drops or corrects the false
     detail and keeps the stored answer (Joyce: drop "Nobel Prize-winning"); for a two-answer question it adds a clue
     that rules the other answer out. `answer` only when the question is sound and the key is wrong. `add` when a
     second answer is equally right and a player could fairly type it. `retire` only when no small rewording makes it
     fair. A reworded question keeps Live's rules: write-in, recall, widely known (CLAUDE.md "Trivia content",
     `lib/question-variety/factRules.cjs`), same subject and difficulty, and it must not contain its answer.
   - **Call 2** (a fresh prompt, sol + web search), independent: the original and the fixed question with its key.
     "Is the fixed question true, fair and answered by exactly this key? yes / no, and why." Only fixes both calls
     agree on are `proposed`. The rest are `undecided`, with both reasons.
   - Mechanical checks on every proposal: the new text passes the import validator (`live-trivia:check` rules), does
     not contain its answer (grader match on any word run), and each `add` form goes through `screenForm` (a form that
     would let a shorter answer score is held, as in Phase 11).
3. Near-duplicates (29 pairs): no AI. If §8 Q2 is answered "retire one", list each pair with the one to retire (the
   one with the shorter key; ties: the newer slug). Otherwise leave them.
4. Output:
   - `data/live-trivia/key-fixes-2026-12.json`: one record per item: `{ n, slug, file, verdict, fix, before:
     { question, answer, acceptableAnswers }, after: {…}, sources, why, status: "proposed" | "undecided" | "no-change" }`.
   - `docs/live-trivia-key-fixes-2026-12.md`, for Andrew: counts, then numbered tables by kind, shortest first:
     Retire, New answer, Reword (before → after), Add a second answer, Undecided (both reasons), then false alarms
     (count and a collapsed list). He replies "all" or "all except 12, 40" (§8 Q7).
5. Tests (fail first): record validation; a reword that contains its answer is refused; an `add` that `screenForm`
   holds is not proposed; a fix without a source is `undecided`; the dry run makes no call.
6. Then stop: **Awaiting Andrew's OK** on the list. Handoff `_PHASE_11.3_HANDOFF.md` names the list and the cost.

### Phase 11.4 — Apply the approved fixes (Batch D, data change; waits on Andrew)

**DONE 2026-12-12** (local commit; handoff `_PHASE_11.4_HANDOFF.md`). Andrew: "I accept the fixes." = all 175 proposed.
`npm run live-trivia:key-fixes -- --apply` (free, idempotent; `applyKeyFixes` in `lib/liveTriviaKeyFixes.ts`).
No retired slug is seeded in a future night (checked read-only 2026-12-12); re-check after Sync (handoff §5).
Re-grade of real answers on the 8 changed keys since 2026-09-01: 1 of 1 flips (#11, "Roger Federer"; D15, not re-scored).
`--report` now refuses to rewrite the list once it carries approvals.

1. Record Andrew's reply verbatim in `data/live-trivia/key-fixes-2026-12.json` (`approved: true`, `approvedBy`,
   date). Apply only approved records.
2. `scripts/live-trivia-key-fixes.cjs --apply`: in-place text edits to the entry with that slug in
   `data/live-trivia/categories/`, as `appendAcceptableAnswers` does: change only `question`, `answer` and
   `acceptableAnswers` (a `picture` fix, from 11.2: remove only `imageUrl` and `imageCredit`), or remove the entry, then deep-equal the parsed file against the expected result (nothing else
   moved). Reword and new answer keep the slug, so a venue that has seen the question still won't get it again. For
   `answer`, the old answer and its accepted forms leave the key only where the record lists them. Retire = remove the
   entry; Sync Live Trivia's prune marks the row `deleted` (`pruneOrphanedLiveShowdownQuestions`,
   `scripts/import-trivia-questions.cjs`).
3. Before applying any retirement: check (read-only) whether a retired slug is already seeded in a future night's
   `trivia_session_questions`, and what the engine shows for a `deleted` question there. If it would still be asked,
   replace it through the admin replace path (`replaceSessionQuestion`) or say so in the handoff for Andrew.
4. For every changed key, re-grade the real answers on that slug since 2026-09-01 (read-only) and list any that flip.
   Points are not re-scored (D15).
5. Mark each flagged row's outcome in `docs/live-trivia-answer-audit-2026-12.md`. `npm run live-trivia:check`, tests,
   lint, typecheck. The keys reach production when Batch D merges (Sync Live Trivia). Handoff `_PHASE_11.4_HANDOFF.md`.

**Order:** 12 → 11.2 → 11.3 → (Andrew) → 11.4, then 13, all before CR-D. 11.2 and 11.3 change `callJson`, which
Phase 12's judge uses, so they run after 12 is committed, never in parallel with it. 11.4 should land before Ship-D
turns the judge on: the judge grades against the key, so a wrong key makes its rulings wrong too.

### Phase 12 — AI judge in Live grading (Batch D, flag off) — DONE 2026-12-12 (local commit; migration `20261212153607` applied; handoff `_PHASE_12_HANDOFF.md`)

**Done:** `lib/liveTriviaGradingLadder.ts` (`gradeLiveAnswer`, pure; database and AI come in as deps) runs (a)–(d);
`lib/liveTriviaJudging.ts` (server-only) is the flag's only reader, the database memory and
`gradeLiveShowdownSubmission`, which `lib/liveShowdownSubmission.ts` calls after its answering-phase check. Tables
`live_trivia_answer_verdicts` and `live_trivia_judge_days`, functions `live_trivia_judge_claim` / `_settle`
(service_role only; llm_usage_logs feature `live_trivia_answer_judge`, one row a day). Two departures, both safer:
the verdict key also holds `key_hash` (question text + official answer), so Phase 11.4's rewordings and new answers
never reuse an old verdict; and `explainWriteInAnswerMatchWithVariants` now prefers a strong match on any answer of
the key over a weak one on an earlier answer, and checks stored variants before settling for a weak match (both
tests failed on the old code). Answers over 80 characters are looked up but never judged (the judge reads 80).
With the flag off, grading is unchanged except one verdict read per answer the rules don't match strongly.


1. Migration: `live_trivia_answer_verdicts` (question slug, normalized answer, verdict, source `ai`/`admin`/`fold`,
   model, prompt version, created_at; unique on slug + normalized answer + prompt version), `service_role` only (template
   `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`).
2. (Phase 10: the judge is `askLiveAiJudge` in `lib/liveTriviaAiJudge.ts`, model `gpt-6.1-sol` per D18; call
   `liveJudgeable` first; a saved verdict is keyed by `LIVE_AI_JUDGE.promptVersion`. On the gate it answered in a median
   1.34 s, p95 1.8 s, and 1–2.4% of calls hit the 3 s timeout: budget the submit route for ~4.5 s on a judged answer.)
   Ladder in `lib/liveShowdownSubmission.ts` (~417): (a) today's rules; a match on canonical, accepted or stored variant
   counts. (b) A saved verdict for this question + answer. (c) Otherwise, if the answer isn't empty or `__FORFEIT__`,
   the question isn't closest-guess, the flag is on and the day's cap isn't reached: the AI judge (3 s timeout, one
   retry inside 4.5 s), verdict saved. (d) Otherwise today's result. A match that came **only** from `fuzzy_similarity`, `word_subset` (F-D2:
   "George" for George Washington, "Pablo" for Picasso; Andrew 2026-12-12) or
   `token_fuzzy_subset` (`explainWriteInAnswerMatchWithVariants`) also goes to (b)/(c): this is what stops wrong credit.
3. Check the on-time test runs before judging, so judging can't make an on-time answer late.
4. Flag `LIVE_TRIVIA_AI_JUDGE_ENABLED` (server-only, off; one reader). Cap $1/day. Log `llm_usage_logs` feature
   `live_trivia_answer_judge`.
5. Tests: ladder order; a saved verdict skips the AI; timeout falls back; forfeit and closest-guess never sent; the
   prompt has no user or venue id; a fuzzy-only or word-subset-only match is judged.

### Phase 13 — Learn and fold (Batch D) — DONE 2026-12-12 (local commit; migration `20261212191436` applied; handoff `_PHASE_13_HANDOFF.md`)

**Done.** (1) `lib/liveTriviaKeyCheck.ts` (`checkKeys`, `createKeyCheckAsk`): the writer already wrote accepted answers;
after the nightly admits a question to review, `liveProcess.cjs` step 5 runs Phase 11's propose + confirm on it (batches
of 20, on the night's `QUESTION_WRITER_LIVE_MAX_DOLLARS` budget). Only confirmed forms stay in
`payload.acceptableAnswers`; the writer's list is kept as `payload.writerAcceptableAnswers`, the result as
`payload.keyCheck`; a doubt about the official answer shows on the review row (`keyNote`). A failed call leaves the
writer's forms. The nightly's Live step now runs with `--import tsx`. (2) Departure: the second check is its own
script, `npm run live-trivia:fold-verdicts` (nightly step before Live Publish, $0.25 cap, feature `live_answer_fold`),
and the fold itself is in `publishLive` (`lib/liveTriviaVerdictFold.ts` `planFold`, `lib/liveTriviaVerdicts.ts`): the
Publish PR is made on the server, so that is where the JSON edit can ride. A fold rides only in a Publish that has
kept questions. Rows are marked `fold = folded/held` (columns added by `20261212191436`), not `source = 'fold'`, so the
'ai'/'admin' origin stays. (3) Question Review → **Answers** tab (`LiveAnswersList`, `/api/admin/trivia/live-answers`),
shown only when one waits. (4) The script prints the last 7 days' share of answers the AI judged.

1. New questions arrive with full keys: the Live writer outputs accepted answers, and `liveProcess.cjs` runs Phase 11's
   two-check step on each candidate before review.
2. `npm run live-trivia:fold-verdicts`, run with the weekly Publish: "correct" verdicts that a second check confirms are
   appended to the JSON in that Publish PR and marked folded. "Incorrect" verdicts stay as the cache.
3. Question Review gets an **Answers** tab listing only verdicts where the two checks disagreed: question, typed answer,
   Accept / Reject. It is usually empty. His choice is saved as `admin` and folded.
4. The handoff reports the weekly share of answers that needed the AI. When it stays under 1% for 4 weeks, recommend
   switching the judge off (Andrew decides).

### CR-D and Ship-D (Batch D)

CR: done (below). Ship waits for CR-D.1 (F-D4) at least. Ship: merge, then turn the flag on in Production (`vercel env add`; server-only, takes effect on the next
deploy) only if the Phase 10 gate passed. Watch the first live game's rulings (read-only). After 7 days, compare spend
and the share of answers judged with §5.

- **Phase 13 (2026-12-12):** writer-time key check ~$0.0005 a question in batches of 20 → ~$0.08 a night at ~150
  waiting (~$2.40/month), inside the nightly Live cap ($0.50; checks used ~$0.11). Smoke test on 3 questions: $0.0045.
  Second check of rulings: ~40 a month, pennies (cap $0.25 a run). Reads: one bounded verdict read (≤ 200) per Publish
  and per nightly; Answers tab ≤ 100 rows plus ≤ 2 slug reads per open.

### CR-D — Code review of 10–13 (Batch D) — DONE 2026-12-12

`/code-review high` over `origin/main...feat/admin-grading-gate` (`a1decbab..86c3dd57`), then each finding checked by
hand: grader probes run under `tsx` (`--conditions=react-server`), `main`'s grader compared with the branch's, and
read-only production reads. Handoff `docs/admin-simplification-plan_CR-D_HANDOFF.md`. Production facts (2026-12-12):
`live_trivia_answer_verdicts` has **0 rows** (the judge flag is off, so nothing is saved yet); 5 real answers exist on
the North/South Korea and Hamilton/Washington questions, none paid wrongly.

**Findings.** Each fix phase waits for Andrew's OK. F-D5 is wrong points possible live today (pre-existing, not seen to
have happened), so it is at the top of the handoff.

| # | Finding | file:line | Type | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F-D4 | Saved rulings are keyed, second-checked, folded and shown on `normalizeWriteInForStorage`, the grader's comparison form. It rewrites aliases inside the text, and running it twice rewrites again ("hamilton" → "alexander hamilton" → "alexander alexander hamilton"; "holland" and "dutch" → "netherlands"). `liveVerdictKeyHash` hashes the official answer the same way, so any grader change orphans every saved ruling | `lib/liveTriviaGradingLadder.ts:84`, `:130`; `lib/liveTriviaVerdictFold.ts:54-55`; `scripts/live-trivia-fold-verdicts.cjs:80`; `components/admin/sections/LiveAnswersList.tsx:90` | introduced (Phases 12–13) | important (blocks Ship-D) | With the judge on: "Hamilton" for *Lewis Hamilton* is judged right and saved as "alexander hamilton". Either the second check agrees and Publish appends "alexander hamilton" to the key, so a typed "Alexander Hamilton" then scores as an exact match with no judge (checked), or it disagrees and the Answers tab shows "alexander hamilton" as what was typed. A ruling on "Holland" also answers "Dutch" | Add `normalizeWriteInForVerdict` in `lib/liveShowdownGrading.ts` = today's `aliasForm` (case, accents, punctuation, whitespace, leading article; no alias rewrites; same result when run twice). Use it for the verdict key, `liveVerdictKeyHash`'s official answer, `planFold`'s form and its "already" check, the fold script's second check, and the Answers tab. No migration: the table is empty | CR-D.1 |
| F-D5 | `normalizeCountryNames` and `normalizePersonNames` rewrite an alias wherever it appears inside the answer, so different answers normalize alike. Phase 11.1 (F-D3) fixed the alias *match* rules but not these rewrites, which feed every rule | `lib/liveShowdownGrading.ts:132-168` (called from `normalizeForTriviaComparison`, :282) | pre-existing (same on `main`) | high (wrong points live, not seen) | "South Korea" for key "North Korea" (`what-fictional-country-is-the-primary-setting-for-the-highly-popular-k-drama-crash-landing-on-you`; its likely wrong answer) normalizes to "south south korea" vs "north south korea" and scores via `fuzzy_similarity`; "North Korea" scores on the three South Korea questions; "Korea" scores for "North Korea" via `word_subset`. With the judge off, weak matches pay | Rewrite an alias only when it is the whole answer (as `isWholeAlias` does): if `aliasForm(value)` is a country or person alias, use its canonical; otherwise leave the text. Then re-run Phase 11.1's 300-real-answer old/new comparison and list every flip | CR-D.2 |
| F-D6 | Answers POST returns `ok: true` when `decideAnswer` matched no row; the list removes the row and says "Saved." | `app/api/admin/trivia/live-answers/route.ts:31-32`; `LiveAnswersList.tsx:51-56` | introduced (Phase 13) | nit | The Answers tab open twice: Accept in both; the second updates 0 rows but says "Saved." | `decided === false` → 409 `{ ok: false, error: "Already decided." }`; the list shows it and reloads | CR-D.3 |
| F-D7 | The Answers tab shows only when its count is > 0; a failed load never sets the count, so the tab and its error stay hidden | `components/admin/sections/TriviaPendingReviewSection.tsx:58`, `:83`; `LiveAnswersList.tsx:26-27` | introduced (Phase 13) | nit | `readAnswerDisagreements` fails (e.g. a `trivia_questions` read error) while disagreements wait: no tab, no error | `LiveAnswersList` gets `onError(message | null)`; the section shows the Answers tab while there is an error | CR-D.3 |
| F-D8 | The writer-time key check silently drops writer forms that `screenForm` calls `invalid` (> 60 characters, control characters, any form on a closest-guess question); they are in neither `accepted` nor `dropped` | `lib/liveTriviaKeyCheck.ts:93-96` | introduced (Phase 13) | nit | A writer gives a 65-character accepted answer: after the nightly it is gone from the key and `keyCheck.dropped` is empty, so the review row doesn't say so | Push `invalid` forms into `dropped`, except an exact repeat of the official answer | CR-D.3 |

**Dismissed (checked):**
- "A slow AI ruling lands after the question closes and standings miss it" (`lib/liveShowdownSubmission.ts:423`). Points
  are awarded inline in the submit request; each answer phase is followed by a 15 s rest (`REST_WARNING_MS`,
  `lib/liveShowdownEngine.ts:31`), longer than the 4.5 s judge budget; the winner and ranked sweeps read standings only
  after the occurrence ends (cron). Ship-D's first-game watch measures the real latency.
- "Verdict read on every unmatched answer while the flag is off" (`lib/liveTriviaGradingLadder.ts`). Recorded in Phase
  12; one indexed single-row read per answer the rules don't match strongly (a few hundred a game night at most), and
  needed once Ship-D turns the judge on.
- "Rulings fold only in a Publish with kept questions" (`lib/liveTriviaReview.ts`). Phase 13's recorded departure;
  `added` rows stay unmarked and retry at the next Publish, so nothing is lost.
- "Publish folds only the published categories' files". `readLiveFiles` reads every file in the Live folder
  (`lib/liveTriviaGithub.ts:67-85`), so no ruling is wrongly held as "gone".
- "New helpers are `function` declarations" (`lib/liveShowdownGrading.ts:229`, `:235`, `:328`). The file's 32 other
  helpers are declarations; switching three would mix styles. Leave as is.

### CR-D.1 — Rulings keyed and folded on the answer as typed (Batch D) — DONE 2026-12-13

Done: handoff `docs/admin-simplification-plan_CR-D.1_HANDOFF.md`. The steps below are kept as the record.

Branch `feat/admin-grading-gate`. Read §9 "Live grading ladder" and "Live answer keys", and Phase 12's and 13's
handoffs. Must land before Ship-D turns the judge on.

1. Tests first (each must fail before the fix):
   - `tests/lib.live-trivia-grading-ladder.test.ts`: submitted "Hamilton" (weak match on a *Lewis Hamilton* key) → the
     key passed to `memory.find` has `normalizedAnswer` "hamilton"; "Holland" and "Dutch" give different keys;
     `normalizeWriteInForVerdict(normalizeWriteInForVerdict(x)) === normalizeWriteInForVerdict(x)` for "Hamilton",
     "North Korea", "JFK", "The Beatles".
   - `liveVerdictKeyHash("Q", "North Korea")` equals the hash of the light form (pin the value), so a grader change
     can't move it.
   - `tests/lib.liveTriviaVerdictFold.test.ts`: a foldable row with `normalizedAnswer` "hamilton" on a *Lewis
     Hamilton* item appends "hamilton" (or is held by `screenForm`), never "alexander hamilton"; "already" when the key
     holds "Hamilton".
2. In `lib/liveShowdownGrading.ts`: `export const normalizeWriteInForVerdict = (value: string): string =>
   aliasForm(String(value ?? ""))`. Leave `normalizeWriteInForStorage` as is (it fills `live_showdown_answers`).
3. Use the new form in `lib/liveTriviaGradingLadder.ts` (`liveVerdictKeyHash` official answer, ~line 84; the key,
   ~line 130) and `lib/liveTriviaVerdictFold.ts` (the "already" check, ~line 55). `scripts/live-trivia-fold-verdicts.cjs`
   and `LiveAnswersList.tsx` already use the stored value, which becomes the light form. Check with
   `grep -rn "normalizeWriteInForStorage" lib scripts components app` that nothing else keys a verdict.
4. Don't raise `LIVE_AI_JUDGE.promptVersion` (the judge's input is unchanged; raising it requires a gate run, §9).
   Before committing, re-check read-only that `live_trivia_answer_verdicts` still has 0 rows; if not, stop and tell
   Andrew (old rows would never be found again).
5. Proof: `npm run test`, `npm run lint`, `npx tsc --noEmit`. Handoff `_CR-D.1_HANDOFF.md`.

### CR-D.2 — Grader rewrites aliases only for whole answers (Batch D) — DONE 2026-12-13

Done: handoff `docs/admin-simplification-plan_CR-D.2_HANDOFF.md`. Andrew OK'd CR-D.2 and CR-D.3 on 2026-12-13. Two
departures from the steps below, both pinned by tests: (a) a whole-answer rewrite alone still paid "South Korea" for
"North Korea" ("south korea" / "north korea" pass the typo rule), so rule 6b `areDifferentKnownNames` refuses two whole
names from one alias list that no entry shares (countries, people, events; also fixes "WW1" / "World War I" for "World
War II"); (b) person aliases are not rewritten at all (`isPersonNameMatch` already credits whole aliases): rewriting a
bare "Hamilton" to "alexander hamilton" stopped it partly matching *Lewis Hamilton* and "Lincoln" *Lincoln Memorial*.
Events keep the in-text rewrite. The steps below are kept as the record.

Branch `feat/admin-grading-gate`, after CR-D.1 (both touch `lib/liveShowdownGrading.ts`). Points path. Read §9 "Live
answer keys" and Phase 11.1.

1. Tests first in `tests/lib.live-showdown-acceptable-answers.test.ts` (fail before the fix): `gradeWriteInAnswer`
   is `false` for ("South Korea", "North Korea"), ("North Korea", "South Korea"), ("Korea", "North Korea"). Must stay
   `true`: ("Korea", "South Korea"), ("DPRK", "North Korea"), ("USA", "United States"), ("America", "United States"),
   ("Holland", "Netherlands"), ("Soviet Union", "Russia"), ("UK", "Great Britain"), ("JFK", "John F. Kennedy"),
   ("Lincoln", "Abraham Lincoln"), ("Hamilton", "Alexander Hamilton"), ("Steph Curry", "Stephen Curry"), plus every
   case Phase 11.1 and 10.1 pinned.
2. In `normalizeCountryNames` and `normalizePersonNames`: replace only when `aliasForm(value)` equals an alias or the
   canonical (whole answer); otherwise return the value unchanged. Keep `normalizeEventNames` as is unless a test
   shows the same problem (check "WW2 veterans" vs "World War II").
3. Stored variants are compared with `normalizeForTriviaComparison` on both sides at lookup time
   (`lib/liveShowdownGrading.ts` ~line 784), so none is orphaned. `live_showdown_answers.normalized_answer` for new
   rows changes form; nothing re-reads it for grading (closest-guess uses numbers). Confirm with a grep.
4. Re-run Phase 11.1's check: the 300 graded real answers since 2026-09-01 (read-only), old grader vs new; list every
   flip in the handoff. Past answers are not re-scored (D15).
5. Proof: tests, lint, typecheck. Handoff `_CR-D.2_HANDOFF.md`. Ships with Batch D, or alone sooner if Andrew asks.

### CR-D.3 — Answers tab and key-check tidy-up (Batch D) — DONE 2026-12-13

Done (OK'd by Andrew 2026-12-13): handoff `docs/admin-simplification-plan_CR-D.3_HANDOFF.md`. The steps below are kept
as the record.

Branch `feat/admin-grading-gate`. Each test fails before its fix.

1. F-D6: `tests/api.admin.live-answers.test.ts`: `decideAnswer` resolves `false` → 409 `{ ok: false, error: "Already
   decided." }`. Route: return that. `LiveAnswersList`: on a non-ok reply show the error and reload the list.
2. F-D7: `tests/components.question-review-lists.test.ts` (or a new component test): the list's load fails → the
   Answers tab shows with the error. Add `onError` to `LiveAnswersList`; `TriviaPendingReviewSection` shows the tab
   when `answers > 0 || answersError || game === "answers"`.
3. F-D8: `tests/lib.liveTriviaKeyCheck.test.ts`: a 65-character writer form ends in `dropped`. In
   `lib/liveTriviaKeyCheck.ts` (~line 96), `invalid` forms go to `dropped` unless the form equals the official answer
   (case-insensitive).
4. Product copy stays minimal (CLAUDE.md). Proof: tests, lint, typecheck. Handoff `_CR-D.3_HANDOFF.md`.

## 7. Facts and traps for every phase

- `.env.local` is append-only and never read; production queries run as `node --env-file=.env.local <script>` from the
  repo root (a scratchpad script needs `createRequire(process.cwd() + "/package.json")` to find `@supabase/supabase-js`).
- `live_showdown_answers` has `answered_at`, not `created_at`; its `question_id` is the question **slug**.
- Live content edits go to the JSON, never rebuilt from Supabase; Speed is canonical in the database (CLAUDE.md).
- `adminSectionMeta.ts` must stay component-free (`tests/admin-mobile.section-registry-split.test.ts`).
- Admin surfaces use the light white-card style; text ≥ 12px; Tailwind only.

## 8. Open questions for Andrew (none blocks the next phase)

1. About 6 answers since Sept 1 were right but marked wrong (§2). Award those points now? Default: no.
2. Near-duplicate Live questions (e.g. two "Mac's real first name" questions): keep both with the same answer key
   (default), or retire one of each pair?
3. (CR-A.3) Admin Delete leaves some of a player's data behind (usernames in logs, events, score maps). Send it through
   the same cleanup as a player deleting their own account? That cleanup also removes the player's anonymous sign-in
   record (never a partner's). Default: yes. **Taken as yes 2026-12-11** (Andrew said "Execute CR-A.3" without
   overriding the default; to switch to "no", drop the auth step for the admin path only, see the CR-A.3 handoff).

4. (Phase 6) Garden State runs 14 rounds three nights a week (~2,700 questions a month; the bank is 3,922). Now that the
   engine sees every question it has asked, Garden State will go through its ~1,200 unseen in about two weeks, then
   cycle categories (each reset keeps the last 30 asked back). No writing pace can stop that, and Phase 5's target
   (1.5 × busiest venue) will read ~4,000 a month for every category, so the banner stays on. Options: (a) cut Garden
   State's rounds, (b) base the target on venues where players answer, (c) accept repeats there. Default: (c), and
   Phase 7 keeps 40 a night. Needs Andrew before CR-B.3 (CR-B found the runway's use count is too low as well, F3).
   **Answered 2026-12-11:** none of the three: write enough that Garden State doesn't repeat (D17; CR-B.4).
5. (D17) Keeping Garden State repeat-free means ~100 new Live questions published a night, so ~100–150 a night in your
   Quick Review (today ~25). Keep approving every one (D12, default), or let questions that pass every automatic check
   with a top score be kept without you? CR-B.4 builds for the default.
   **Answered 2026-12-11:** Andrew approves every question himself ("Yes, I want to approve all questions myself").
   D12 stands; nothing in the pipeline sets `keep`. CR-B.4 sizes the review cap for ~100–150 a night.
6. (Phase 10) Five real answers are borderline; the gate leaves them out of its score. Your call on each sets the
   answer key (Phase 11) and how the judge is taught: "Beetlejuice 2" for *Beetlejuice Beetlejuice* (question asks the
   official title; sol said incorrect), "Donald Trump" / "Current president, Trump" for "Who is the Commander in Chief?"
   (key "The President"; sol said correct), "victorian" for Queen Victoria (sol: correct), "Lousiana" for the
   Louisiana Purchase (sol: correct). Default: the judge's call stands.
7. (Phase 11.3) The fix list for the questions Phase 11 flagged (about 300 after the picture check) will be numbered
   by kind: retire, new answer, reword, add a second answer. Approve it in one reply ("all", or "all except 12, 40"),
   or go through every row? Default: one reply; anything both checks didn't agree on is listed separately for you.
   Each change still needs your OK (D12).
   **Ready 2026-12-12:** `docs/live-trivia-key-fixes-2026-12.md` (175 proposed #1–175, 96 undecided #176–271, 26 false
   alarms). Waiting on his reply.
8. (CR-D.2) The typo rule still pays answers that differ only by a Roman numeral or one letter of a short name:
   "Henry VII" for *Henry VIII*, "WW1 veterans" for *WW2 veterans*, "Iran" for *Iraq* (pre-existing; none in the 326
   real answers since Sept 1). These are weak matches, so once the AI judge is on it rules on them; with the judge off
   they pay. Add a remedial phase to refuse them in the rules too? Default: no, the judge covers it.

## 9. Standing rules

Phase 1 wrote these; later phases add theirs.

- An admin page does one job (D1). The menu lives only in `components/admin/adminSectionMeta.ts` and is pinned by
  `tests/admin-nav-contract.test.ts`; add a page only when Andrew asks.
- Squares/Brackets show in the menu only inside `isSeasonalAdminMenuOpen` (`lib/seasonalGames.ts`; ids in `SEASONAL_ADMIN_SECTIONS`); their URLs always work.
- No Username Moderation, Category Blitz or Crowd Sourced (AI verdicts) admin page; the judge and its saved verdicts still run in the game. No menu badges.
- Players: delete and God Mode only through the existing account paths. Delete = `deleteAdminAccount` →
  `deletePlayerAccountByAccount` (`lib/playerAccountDeletion.ts`, RPC `delete_player_account_by_account`), the same
  cleanup as a player's own delete, never a plain `accounts` delete (`tests/account-deletion-contract.test.ts`). Its
  only `auth.users` write is that helper's: an auth user nothing references and that has no email (§8 Q3); admin code
  touches `auth.users` nowhere else.
  One page (`PlayersSection.tsx`, section `players`; old `accounts`/`venue-users` slugs alias to it). Reads only via
  `GET /api/admin/users` (no `venueId` = `listAdminAccounts`, one embedded query per page, ≤ 50 rows). Points are
  edited only with a venue chosen; All venues has no Edit (no account-edit write exists).
- Live supply: pace ≥ 1.5 × the busiest venue's use per category (D11), and never below that venue's use (the floor,
  D17: Garden State doesn't repeat); runway math only in `lib/liveTriviaRunway.ts`.
- Live admin tools (CR-B.1): runtime code never treats the bundled Live JSON as newer than `trivia_questions`; the JSON
  alone never triggers a build. Admin reads of the Live pool go through `loadActiveLivePoolRows` (Live pool only,
  paged); the night to show or edit comes only from `resolveAdminOccurrenceDate` (resolved in the database), never
  from an unpaged read of a schedule's session rows.
- Live repeat guard (Phase 6): read `venue_seen_questions` only paged (`loadVenueSeenQuestions` in
  `lib/liveShowdownEngine.ts`; `tests/venue-seen-questions-paging-contract.test.ts`). The round-category order is a
  seeded weighted shuffle by unseen count; never drop a category that has unseen questions; rounds stay
  category-pure. A reset row records `freed_within_730d_count` (repeats inside two years).
- Live writing (Phase 7, CR-B.2, CR-B.4): the night's ask only via `slots.liveAskPlan` (floors from the runway, keep
  rate from `readLiveKeepRate`; never a hard-coded count), ≤ `LIVE_MAX_ASK` + `LIVE_CE_ASK` ≤ `rules.LIVE_MAX_ITEMS`
  (one batch a night, checked by `question_writer_receive`; a test pins it), ≤ 40 slots per Codex prompt; ≤ 150
  waiting a night across all of the nightly's Live runs (catch-ups get only the room left, `reviewRoom`); category
  weights only via `liveCategoryWeights` (1–3); order and the no-runway fallback only via `pickLiveCategory` (weight ×
  days since last written, from `question_candidates`), never from the day number. Nothing in the pipeline sets `keep`
  (D12; pinned in `tests/scripts.live-question-candidates.test.ts`). The automatic Publish is only
  `lib/liveTriviaAutoPublish.ts` (kept questions only, nightly); `data/live-trivia/categories/*.json` alone never
  triggers a Vercel build.
- Live AI judge (Phase 10): one home, `lib/liveTriviaAiJudge.ts`; it sends only the question, the key and the typed
  text (pinned in `tests/lib.liveTriviaAiJudge.test.ts`), never a forfeit, a blank or a closest-guess question
  (`liveJudgeable`). A change to its model or instructions must pass `npm run live-trivia:judge-gate -- --run`
  (`LIVE_GATE`: agreement ≥ 97%, false accepts ≤ 1%, p95 ≤ 2 s, no injection) and raise `promptVersion`.
- Live answer keys (Phase 11, 11.1): an answer is added to `acceptableAnswers` only through
  `lib/liveTriviaAnswerAudit.ts` rules: two agreeing AI checks (D14), not already accepted, and `screenForm` = `add`
  (a form that would let a shorter answer score, e.g. "Washington Capitals" making "Washington" count, is held). JSON
  edits are in-place text appends (`appendAcceptableAnswers`): never reorder, remove or reformat. The grader's alias rules
  compare whole answers; a word subset of only generic words never scores (`tests/lib.live-showdown-acceptable-answers.test.ts`).
  CR-D.2 (F-D5): `normalizeForTriviaComparison` rewrites a country alias only when it is the whole answer
  (`COUNTRY_FORM_TO_CANONICAL`) and never rewrites a person alias; two whole names from one alias list that no entry
  shares never match by a typo or a shared word (`areDifferentKnownNames`, rule 6b).
- Live question fixes (Phases 11.2–11.4): a Live question's text or official answer changes, or a question is
  retired, only from a fix list Andrew approved (`data/live-trivia/key-fixes-*.json`, `approved: true`) or by Andrew
  himself. A fix is proposed only when two independent checks with sources agree. Reworded and re-keyed questions keep
  their slug.
- Live grading ladder order is fixed (Phase 12): rules (strong match) → saved verdict → AI judge (flag on, judgeable,
  ≤ 80 characters, day's cap claimed first) → the rules' own result. One home: `gradeLiveAnswer` in
  `lib/liveTriviaGradingLadder.ts`; the game reaches it only through `gradeLiveShowdownSubmission`
  (`lib/liveTriviaJudging.ts`), called after the answering-phase check. `LIVE_TRIVIA_AI_JUDGE_ENABLED` is read only in
  `lib/liveTriviaJudging.ts`. Weak rules (`word_subset`, `token_fuzzy_subset`, `fuzzy_similarity`) never pay alone
  while the judge can rule. Verdicts are keyed by slug, `key_hash`, normalized answer and `promptVersion`; the
normalized answer and the official answer inside `key_hash` use `normalizeWriteInForVerdict` (the light form: no alias
rewrites, same when run twice; CR-D.1), never the grader's `normalizeWriteInForStorage`; the table
  holds no player, venue or game (pinned in `tests/lib.live-trivia-grading-ladder.test.ts`). The judge never sees a
  player or venue; a permanent key change needs two agreeing checks (D14) and goes to the canonical JSON.
- Live learn and fold (Phase 13): a ruling joins the key only when two checks agree — the judge plus the nightly
  second check (`second_check = 'agree'`), or Andrew's Accept in Question Review → Answers (`source = 'admin'`) — and
  only through `planFold` in a Live Publish PR (in-place appends; held when the question is gone or reworded, or the
  form would let a shorter answer score). "Incorrect" rulings are never folded. A new question's accepted answers are
  only the forms the key check confirmed (`lib/liveTriviaKeyCheck.ts`); the writer's list stays in the payload for
  audit. The checks see question, key and typed text only.
- Question Review (Phase 8): Live lists only `question_candidates` via `readLiveReviewQueue`; Speed only
  `speed_trivia_review_queue` (view `waiting`). Decisions only through `liveDecide` / `liveDecideMany` and the Quick
  Review RPCs, never a plain `trivia_questions` status update; nothing keeps a question without Andrew's click (D12).
  "One at a time" is Quick Review over the same queue. Pinned by `tests/components.question-review-lists.test.ts`.
  "Too much of this" rejects in bulk only through `question_topic_stop` (`docs/question-topic-stop-plan.md` §7).
- Crowd Survey: the page is the question editor only (`CrowdSurveySection.tsx`); no route reads tranche, answers or
  dropping. Tranche is set server-side (`surveyQuestions.ts`). Agents use `npm run crowd-sourced:survey-status`.
