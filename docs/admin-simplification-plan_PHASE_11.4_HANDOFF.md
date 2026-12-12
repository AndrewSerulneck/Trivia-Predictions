# Phase 11.4 handoff — approved Live key fixes applied (2026-12-12)

**For Andrew:** All 175 fixes you approved ("I accept the fixes.") are now in the Live question files: 156 questions
reworded, 5 given a new official answer, 3 given a second accepted answer, 10 retired, and the wrong Blue Mosque
picture removed. Live Trivia goes from 3,922 to 3,912 questions. The 96 undecided and 26 false alarms are unchanged.
**Not live yet:** players see the changes when Batch D merges and Sync Live Trivia runs. One past answer would now be
marked wrong ("Roger Federer" for the Wimbledon record, now Martina Navratilova); its points stay as they are (D15).
None of the 10 retired questions is scheduled for an upcoming night. Cost: $0 (no AI calls). **Needs you:** nothing.

---

## For the next agent

### 1. Next phase
**Phase 13 — Learn and fold** (plan `docs/admin-simplification-plan.md`, "Phase 13"; Opus 5.5 / medium): writer-time
keys, `live-trivia:fold-verdicts`, the Answers tab. Out of scope here and still open: near-duplicate pairs (§8 Q2),
the 96 undecided fixes (#176–271; Andrew can still take any by number), pushing/deploying (Batch D ships after CR-D).

### 2. Starting state
- Branch `feat/admin-grading-gate`, local, unpushed (Batch D). 11.4 is one commit on top of `dad54500` (11.3).
- No database change, env var, deploy or paid call. Production was only read (2 read-only queries, §6).
- Changed data: the 8 files in `data/live-trivia/categories/` (175 entries; undo = revert this commit's JSON changes);
  `data/live-trivia/key-fixes-2026-12.json` (each proposed record gained `approved: true`, `approvedBy: "Andrew"`,
  `approvedAt: "2026-12-12"`, `approval: "I accept the fixes. Let's move on."`).

### 3. Decisions
- "I accept the fixes." = "all" = every `status: "proposed"` record (#1–175). No undecided record was taken.
- The fix list is frozen once it carries approvals: `--report` refuses to rewrite it (it would read the edited files
  and renumber). Don't re-run `--run` either.
- Trimmed comparison: a file value like `" infield fly rule"` (leading space, `baseball-infield-fly-rule`) counts as
  the record's trimmed `before`; the fix then writes the trimmed list.
- An `answer` fix leaves `"acceptableAnswers": []` in place when the old answer's forms leave the key (e.g.
  `hulk-hogan-wrestlemania-main-event`); the importer treats `[]` as none.

### 4. Files
- `lib/liveTriviaKeyFixes.ts`: `isApproved`, `applyKeyFixes(source, records, file)` (text edits per entry: `question`,
  `answer`, `acceptableAnswers`; picture = remove `imageUrl` + `imageCredit`; retire = remove the entry and one comma;
  refuses unapproved records, another file's records, and an entry that no longer holds `before`; skips one already
  holding `after`; parses the result and deep-equals it against the expected object). `KeyFixRecord` has the four
  optional approval fields; `validRecord` checks them.
- `lib/liveTriviaAnswerAudit.ts`: `escapeRegExp` and `findEntryEnd` exported (no behaviour change).
- `scripts/live-trivia-key-fixes.cjs`: `--apply` (all files edited in memory first; one refusal writes nothing).
- `tests/lib.liveTriviaKeyFixes.test.ts`: 3 new tests (apply + idempotence + byte-preservation, refusals, approval
  validation). Written after the code; mutation-checked: disabling the `before` guard and the deep-equal guard each
  fail a test.
- Docs: `docs/live-trivia-key-fixes-2026-12.md` (applied note at the top), `docs/live-trivia-answer-audit-2026-12.md`
  (outcome note + an "Outcome (11.4)" column on the 314 flagged rows: 141 wrong/unsure, 172 two-answer, 1 picture).
  Re-running `live-trivia:answer-audit -- --apply` would regenerate that doc and drop the column.

### 5. Facts and traps
- Retirement check (read-only, 2026-12-12): no retired slug is in `trivia_session_questions` for
  `occurrence_date >= 2026-12-12`. Seeding draws only `status = 'active'` (`loadActiveLiveTriviaSeedQuestionPool`), and
  the retired rows stay active in the database until Sync Live Trivia prunes them, so a night seeded before the merge
  could still pick one. **At Ship-D, after Sync, re-run the check** (query `trivia_session_questions` with
  `.in("question_id", <the 10 retired slugs>).gte("occurrence_date", today)`); if any appear, use
  `replaceSessionQuestion` (`lib/liveShowdownAdmin.ts`) or tell Andrew. Retired slugs: vatican-first-pope-on-tv,
  mlb-single-season-strikeout-record-batter, masked-singer-judge-robin, first-color-broadcast-series,
  first-scripted-pay-cable-original-series, friends-monica-geller-middle-name, i-love-lucy-ethel-mertz-middle-name,
  arrested-development-george-michael-fake-girlfriend, modern-family-claire-dunphy-college-boyfriend,
  arrested-development-lucille-bluth-private-investigator.
- Two reworded questions are seeded for 2026-12-12 (`quote-oscar-wilde-themselves`, `largest-city-by-population`);
  session rows hold slugs, so they show the new text once synced, the old text before.
- Re-grade (read-only, `live_showdown_answers`, `answered_at >= 2026-09-01`, `gradeWriteInAnswer` against official +
  accepted, old key vs new) on the 8 changed keys (#11–15, #172–174): 1 answer in all; it flips —
  `most-wins-in-wimbledon` "Roger Federer", stored correct, now wrong. Not re-scored (D15).
- The grader accepts "nine" for "9" and "Andre the Giant" for "André the Giant" (checked).
- `live_showdown_answers` has `answered_at`, not `created_at`; `trivia_session_questions` has no `venue_id`.

### 6. Build / run / test
- `npm run live-trivia:key-fixes -- --apply` (free; re-run is a no-op: "0 applied now, 175 already applied").
- Verified: `npm run live-trivia:check` passed (3,912 questions); `npx tsc --noEmit` clean; `npm run lint` clean;
  `npm run test` 697 files, 9,806 passed, 13 skipped (run after the apply).
- Not verified: how each reworded question reads on a real TV/phone (text lengths passed the import validator).

### 7. Open questions for Andrew
- None from this phase. Still open from earlier: §8 Q2 (near-duplicate pairs), the 96 undecided fixes.

### 8. First steps for Phase 13 (Opus 5.5 / medium)
Read the plan's Phase 13 and `_PHASE_12_HANDOFF.md` (the verdict table and `key_hash`). Note the verdict key includes
the question text + official answer, so 11.4's rewordings never reuse an old verdict.
