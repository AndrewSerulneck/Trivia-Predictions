# Phase 11.3 handoff — Live key fixes fact-checked with web search (2026-12-12)

**For Andrew:** The 297 Live questions the answer audit flagged were each fact-checked by the AI with web search, then
checked again by a second, independent AI check. Your fix list is `docs/live-trivia-key-fixes-2026-12.md`:
**175 fixes both checks agree on** (retire 10, new answer 5, reword 156, add a second answer 3, drop the wrong Blue
Mosque picture 1), **96 undecided** that need your call, and 26 false alarms. Reply "all", "all except 12, 40", or add
undecided numbers you like ("all, plus 176"). Nothing has changed yet. Cost **$21.76**: you raised the cap from $15 to
$25 after the 10-question pilot. Committed locally on `feat/admin-grading-gate`, not pushed, not live.
**Needs you:** your reply on the list. Phase 11.4 applies it.

Worth a glance before you say "all": #11 makes Martina Navratilova the Wimbledon record holder (the question doesn't
say men's); #12 swaps Johnny Carson for David Letterman ("longest-running late-night host"); #40 changes Marco Polo's
question from "by sea" to "via the Silk Road"; #100 names Jakarta in the Tokyo question.

---

## For the next agent

### 1. Next phase: 11.4 — apply the approved fixes (waits on Andrew)
Plan `docs/admin-simplification-plan.md`, "Phase 11.4". Input: `data/live-trivia/key-fixes-2026-12.json` and Andrew's
reply, recorded verbatim. Scope: only approved records. "all" = every `status: "proposed"` record (#1–175). "plus N" =
an undecided record taken as shown in its `after` (check that it has one: undecided `none` or `retire` records with no
`after` mean retire or nothing; ask him if unclear). Out of scope: near-duplicate pairs (§8 Q2 still open), the 26
false alarms, pushing or deploying. If Andrew hasn't replied, the next phase an agent can do now is **Phase 13**
(Opus 5.5 / medium).

### 2. Starting state
- Branch `feat/admin-grading-gate`, local, unpushed (Batch D). Phase 11.3 is one commit on top of `91555bec` (11.2).
- No database change, env var or deploy. Paid OpenAI only. Ledger `data/live-trivia/key-fixes-2026-12.jsonl`
  (committed): $0.784 pilot + $20.978 full run = **$21.762**, 589 calls, 840 searches. Two `llm_usage_logs` rows
  (feature `live_answer_audit`, metadata phase "admin-simplification 11.3", with `searches`).
- The canonical JSON (`data/live-trivia/categories/`) is unchanged.

### 3. Decisions made
- **D19 (Andrew, 2026-12-12): cap $25, not $15; both checks keep web search.** The pilot cost $0.078 a question
  (~$0.04 a call, ~45% of it search fees) and projected ~$24. Options shown were $25, ~$15 without search on the
  second check, or stop.
- Web search is the Responses API tool `{ type: "web_search", search_context_size: "low" }` (developers.openai.com
  guides/tools-web-search and pricing, read 2026-12-12): $10 per 1,000 searches plus search content billed as input
  tokens at the model rate (~6k tokens a search at "low"). `gpt-6.1-sol` takes it with strict JSON output (probed).
  Call 1 may search twice, call 2 once (`max_tool_calls`), and `tool_choice: "required"`.
- **"Contains its answer" refuses only a giveaway the fix brings in.** The plan's literal rule (the grader matches any
  word run) flags 596 of today's 3,922 questions (the grader credits "comma" for Oxford Comma, a hero's real name,
  either-or questions). The rule now: the new question holds a whole answer of the key, or an accepted run, that the
  question as it is today didn't hold. On today's bank it flags 0.
- **Second-check prompt v2** (`KEY_FIXES.checkPromptVersion`): the pilot's v1 refused rewords because the key lacked
  "mallet" or "Peter Benjamin Parker". v2 refuses only an untrue or unfair question, a wrong accepted answer, or a
  DIFFERENT equally correct answer. v1 check rows stay in the ledger and are ignored (`readLedger`).
- Blue Mosque (11.2's wrong picture) is a `picture` record with no AI call: drop `imageUrl` (and `imageCredit` in
  11.4); the text names the mosque on its own. Its "source" is the picture URL itself (11.2's check).
- Only cited URLs that the search really consulted count as sources (`backedSources`: `include:
  ["web_search_call.action.sources"]` plus `url_citation`s, matched without tracking parameters or fragments).
  A fix with none is undecided (1 case).
- The second check is skipped (saves money) for an unsure verdict, a mechanical failure, or a picture; 12 items.

### 4. Files
- `lib/openai/responses.cjs` / `.d.cts`: `WEB_SEARCH` (fee, reserve, max calls); `callJson({ tools, maxToolCalls })`
  takes only `web_search` (`openai-unknown-tool`), needs a cap 1–10 (`openai-invalid-tool-cap`), adds `tools`,
  `tool_choice`, `max_tool_calls`, `include`; the reply gains `searches` and `sources`, and `usage.dollars` includes
  the search fees. `claimFor({ searches })` reserves fee + 30k content tokens per allowed search. With no tools the
  body and the reply are exactly as before (pinned in `tests/lib.openai-transport.test.ts`, "web search").
- `lib/liveTriviaKeyFixes.ts` (pure): `KEY_FIXES`; `fixItems` (merges flags per slug; drops picture "unsure");
  `fixPrompt` / `checkPrompt` (retire has its own prompt; the second check never sees the first's reasoning);
  `readFix` / `readCheck` (strip pasted markdown citations); `answerInQuestion`; `backedSources`; `decide` (all
  mechanical checks + status); `needsCheck`; `validRecord` (for 11.4 too); `numberRecords`; `fixReport`.
- `scripts/live-trivia-key-fixes.cjs` + `npm run live-trivia:key-fixes` (dry run free; `-- --run [--limit=N]
  [--at-once=N]`, resumable; `-- --report` rewrites the JSON and the doc from the ledger, free, deterministic).
  It validates rewords with `normalizeAndValidate` from `scripts/import-trivia-questions.cjs` (the `live-trivia:check`
  rules) and screens added forms with Phase 11's `screenForm`.
- Outputs: `data/live-trivia/key-fixes-2026-12.json` (297 records: `{ n, slug, file, flags, verdict, fix, before,
  after, sources, why, check, status, reason, held }`), `docs/live-trivia-key-fixes-2026-12.md`.
- `tests/lib.liveTriviaKeyFixes.test.ts` (12 tests, including a spawned dry run whose fetch is replaced with a
  recorder: no call, no ledger write).

### 5. Facts and traps
- Numbering: proposed #1–175 by kind (retire, new answer, reword, add, picture; shortest question first), undecided
  #176–271, false alarms #272–297. `--report` is deterministic, so the numbers hold while the ledger is unchanged.
  **Don't re-run `--run`** before 11.4: new rows would renumber the list Andrew answered.
- For a `answer` fix, `after.acceptableAnswers` holds only the new answer's forms: the old answer and its forms leave
  the key (as the plan says). For `add`, `after.acceptableAnswers` is the old list plus the new forms; a few old lists
  repeat the official answer (e.g. `liquid-rock-volcano` has "Volcano" twice), which is pre-existing and harmless.
- 84 of 96 undecided come from the second check, often "too obscure for a write-in" (TV-history firsts, sitcom middle
  names). These are verdicts on today's questions too, which may matter to Andrew beyond this list.
- The model sometimes writes post-cutoff facts it found by search (e.g. #2: a 2026-09-26 strikeout record). Sources are
  in the record.
- `lib/openai/ledger.d.cts`'s `LedgerFeature` type lacks `live_answer_audit` (pre-existing; scripts are .cjs).

### 6. Build / run / test
- `npm run live-trivia:key-fixes` (free), `-- --report` (free). `-- --run` is paid and needs `OPENAI_API_KEY`.
- Verified 2026-12-12: `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test` 697 files, 9,803 passed,
  13 skipped. The transport tests were written first and failed (4) before the code; the library tests were written
  after the library, so each guard was mutation-checked instead (disabling the giveaway, held-form, source and record
  checks each made a test fail).
- Not verified: whether every reword reads well to players. A sample of ~30 was read by hand and looked right; the
  list is Andrew's to approve (D12).

### 7. Open questions for Andrew
- His reply on `docs/live-trivia-key-fixes-2026-12.md` (§8 Q7). Nothing else from this phase.

### 8. First steps for 11.4 (Opus 5.5 / medium)
Record the reply verbatim in the JSON (`approved`, `approvedBy`, date), then follow the plan's 11.4 steps. Check
`validRecord` on every approved record first; for `picture` remove only `imageUrl` and `imageCredit`.
