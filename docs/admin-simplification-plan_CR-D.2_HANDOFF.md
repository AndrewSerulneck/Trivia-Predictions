# Admin simplification — CR-D.2 handoff (grader: whole-answer aliases, F-D5)

## For Andrew

Fixed the Live Trivia answer checker so "South Korea" no longer scores for "North Korea" (and the reverse, and a bare
"Korea" for "North Korea"). The same fix stops "WW1" or "World War I" scoring for "World War II". Answers that should
score still do: "Korea" for South Korea, "DPRK" for North Korea, "Holland" for the Netherlands, "JFK", "Lincoln",
"Steph Curry" and the rest. I re-checked all 326 real answers players have typed since Sept 1 with the old and new
checker: none changes. Nothing is pushed or live yet; it ships with the rest of Batch D. No database change.

One new question for you (plan §8 Q8, doesn't block anything): the checker still forgives answers that differ by a
Roman numeral or one letter of a short name ("Henry VII" for Henry VIII, "Iran" for Iraq). These were already like this,
none showed up in real answers, and once the AI judge is on it decides them. Default: leave it to the judge.

## For the next agent

### 1. Next phase
**CR-D.3** (Sonnet 5.5 / medium): plan §6 "CR-D.3" — F-D6 (Answers POST returns 409 "Already decided." when nothing was
updated), F-D7 (Answers tab shows on a load error), F-D8 (key check lists every dropped writer form). **Andrew OK'd
CR-D.3 on 2026-12-13** ("You have my Ok for both that phase and CR-D.3"). Then **Ship-D** (Opus 5.5 / medium). Out of
scope for CR-D.3: the grader (this phase), re-scoring past answers (D15).

### 2. Starting state
- Branch `feat/admin-grading-gate`, base `origin/main` `a1decbab`. All Batch D commits local, none pushed; the CR-D.2
  commit sits on top of `99dc0742` (CR-D.1). `git log --oneline origin/main..HEAD` lists them.
- No migration, data change or env var. Production unchanged. `LIVE_TRIVIA_AI_JUDGE_ENABLED` not set (judge off).
- Production reads this phase made (read-only): `live_showdown_answers` since 2026-09-01 (326 rows) and their 245
  `trivia_questions` rows (slug, options, correct_answer). Nothing written.

### 3. Decisions
- Andrew OK'd CR-D.2 and CR-D.3 together on 2026-12-13, CR-D.3 to run after CR-D.2.
- Two departures from the plan's steps (recorded in plan §6 "CR-D.2"):
  - A whole-answer rewrite alone did not fix the bug: "south korea" vs "north korea" still passes `isSimilarShortAnswer`
    (distance 2 of 11). Added rule **6b** `areDifferentKnownNames`: both answers are whole names from one alias list
    (countries, people, events) and no entry holds both → fail before the numeric, subset and typo rules.
  - Person aliases are **not rewritten at all** (plan said whole-answer). Rewriting a whole "hamilton" to "alexander
    hamilton" stopped "Hamilton" partly matching *Lewis Hamilton*, "Lincoln" *Lincoln Memorial*, "Washington"
    *Washington D.C.* (all old weak matches the judge should rule on). `isPersonNameMatch` (Phase 11.1) already credits
    whole person aliases both ways.
- Events (`normalizeEventNames`) keep the in-text rewrite: "WW2 veterans" = "World War II veterans" still scores.
  "WW1 veterans" for "WW2 veterans" still passes the typo rule (the rewrite hides the digits); left for §8 Q8.
- `LIVE_AI_JUDGE.promptVersion` not raised: the judge's input is unchanged.

### 4. Files
- `lib/liveShowdownGrading.ts`:
  - `COUNTRY_FORM_TO_CANONICAL` (built once from `COUNTRY_ALIASES`, first entry wins, keys and values in `aliasForm`) and
    `normalizeCountryNames` = whole-answer lookup, else the value unchanged. Replaces the per-call regex loops.
  - `normalizePersonNames` deleted and removed from `normalizeForTriviaComparison`.
  - `entriesByForm`, `KNOWN_NAME_ENTRIES`, `areDifferentKnownNames` (above `stripLeadingArticle`); rule 6b in
    `evaluateWriteInAnswerAgainstTarget` right after the event-alias rule.
- `tests/lib.live-showdown-acceptable-answers.test.ts`: three tests. "never credits a different country or person that
  shares an alias's words" failed before the fix (South/North Korea both ways, Korea/North Korea, WW1 and World War I
  for World War II, George Washington for Washington D.C.). "still credits a whole country, person or event alias after
  the F-D5 fix" and "keeps a surname alias as a part of a longer answer" (Hamilton / Lewis Hamilton = `word_subset`)
  pin what must not regress.
- `docs/admin-simplification-plan.md`: status line, phase-table rows (CR-D.2 done, CR-D.3 OK'd), §6 CR-D.2 and CR-D.3
  headings, §8 Q8, §9 "Live answer keys" rule.

### 5. Facts and traps
- `live_showdown_answers.normalized_answer` for new rows changes form (e.g. "jfk" stays "jfk"; "the korean dmz" no
  longer gains "south"). Nothing grades from it: the only reader is closest-guess (`lib/liveShowdownClosestGuess.ts`),
  which parses numbers, and only after the typed text. Verdict keys use `normalizeWriteInForVerdict` (CR-D.1), so
  nothing is orphaned. Stored variants are normalized on both sides at lookup.
- `matchedBy` for "JFK" vs "John F. Kennedy" is now `person_alias` instead of `exact`; both are strong rules.
- `COUNTRY_ALIASES` lists "united kingdom" both as its own entry and as a "great britain" alias; the first-wins map and
  the overlap test in rule 6b keep "Britain", "UK", "United Kingdom" and "Great Britain" all equal.
- Pre-existing, unchanged: "George Washington" scores for a key of just "Washington" (`isPersonNameMatch`, correct may be
  an alias); "Iran" for "Iraq", "Henry VII" for "Henry VIII", "WW1 veterans" for "WW2 veterans" pass the typo rule
  (weak, judge rules when on; §8 Q8).
- Comparison method (no script kept): fetch the rows above read-only with `node --env-file=.env.local` from the repo
  root (a scratchpad script needs `createRequire(process.cwd() + "/package.json")`), then a temporary vitest file that
  imports `git show HEAD:` and `git show origin/main:` copies of the grader and calls
  `explainWriteInAnswerMatchWithVariants(typed, options[correct_answer], undefined, undefined, otherOptions)` with
  `@/lib/triviaAnswerVariants` mocked. Delete the temporary files after.

### 6. Build, run, test — what was verified
- `npm run test`: 700 files, 9,829 tests passed (13 skipped). `npm run lint` clean. `npx tsc --noEmit` clean.
- Real answers: 326 graded answers since 2026-09-01: **0 change** between HEAD (CR-D.1) and CR-D.2, in match or rule.
  Against `origin/main` (live today) 3 answers go true → false, all from Phase 10.1 (F-D1, already recorded there):
  "5 minutes" for "10 minutes", "Sa" and "Tn" for "Sn". The other main-vs-new differences are only the rule name.
- Unverified until Ship-D: live games with the new grader.

### 7. Open questions for Andrew
- §8 Q8 (new): refuse Roman-numeral / one-letter near misses in the rules too? Default: no, the judge covers it.
- Still open (none blocks): §8 Q1, Q2, Q6 (defaults stand).

### 8. Recommended first steps (CR-D.3)
1. Read plan §6 "CR-D.3" and the F-D6–F-D8 rows of the CR-D findings table.
2. Write the three failing tests first (`tests/api.admin.live-answers.test.ts`, a component test for the Answers tab,
   `tests/lib.liveTriviaKeyCheck.test.ts`), then the fixes. Copy stays minimal ("Already decided.").
3. Proof: `npm run test`, `npm run lint`, `npx tsc --noEmit`; handoff `_CR-D.3_HANDOFF.md`; commit locally.
