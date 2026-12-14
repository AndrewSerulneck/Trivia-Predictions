# Crowd Sourced: CR1.3 handoff (answer ids and the word list; done 2026-12-02)

## For Andrew

Fixed. The game is still off; nothing is pushed or deployed. No database change, no new cost.

1. **A player can no longer break the judging with a made-up answer id.** The server takes only ids our phones make, and
   the judge can't be fooled even if one got through.
2. **The word list is harder to dodge.** "n i g g e r", "c.u.n.t", "f@ggot", "$lut", "c*nt", "cu nt", Cyrillic look-alike
   letters, "ni99er", "sluttt", "cocksucker", "motherfucker", "dickhead" and the like are now caught. Ordinary answers such
   as "7 11", "AT&T", "p!nk", "ke$ha", "Scunthorpe", "cocktail", "analysis" and "shih tzu" still pass.
3. **An answer nobody could check is never shown to the other phones.** When the AI judge is off, down or over its daily
   cap, a "no" decided without it shows as a dash to everyone but the person who typed it.

Batch A's branch now also holds CR1.2 and CR1.4 (they were on side branches).

**Needs you:** nothing for this phase. CR1.5 still awaits your OK (plan §10).

## For the next agent

### 1. Next phase: CR1.5 (Opus 5.5 / high), awaiting Andrew's OK
Plan §11 "CR1.5" (F13: a team forfeits only once it was seen missing twice). Out of scope: scoring, questions, batch B
(13, 14, CR2.x). When CR1.5 is done (or Andrew drops it), batch A (0–11, 5.1, CR1, CR1.1–CR1.5) is ready to push as one PR.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Not pushed. On top of `0dbe9f3a` (CR1.1):
  - `42981830` CR1.4, fast-forwarded in from `feat/crowd-sourced-cr14` (that branch is now redundant).
  - `bea1eae6` CR1.2 code, cherry-picked from `a8d317b7` (`feat/crowd-sourced-prize`). One conflict, in
    `scripts/test-crowd-sourced-sql.cjs`: kept `NEW_FACES`, dropped `NIGHTS`, `PRIZES` and `BRACKETS` (13's and 14's).
  - `3794e30a` CR1.2 docs, cherry-picked from `8ea1d483`; the plan's status line and §10 were merged by hand.
  - Then the CR1.3 commit (code, tests, plan, this note).
- `feat/crowd-sourced-prize` (batch B) still has its own copies of CR1.2. When it later merges `feat/crowd-sourced`, the
  code is identical; expect conflicts only in `docs/crowd-sourced-plan.md` and the SQL test script's file list (keep all
  four of `NEW_FACES`, `NIGHTS`, `PRIZES`, `BRACKETS` there). It also still has `docs/crowd-sourced-plan_CR1_PROBES.md`,
  deleted here; let the deletion win.
- No migration, env var, flag, deploy, paid call or production row. The AI prompt and model are unchanged, so the paid
  grading gate wasn't rerun (plan §11 CR1.3).

### 3. Decisions
- "Execute CR1.3" from Andrew, 2026-12-02, is the OK.
- **Ids:** `clientId` allows `^[A-Za-z0-9-]{1,64}$`, exactly what `newId` (`lib/crowdSourced/client.ts`) makes with and
  without `crypto.randomUUID`. Unlike `shortText` it doesn't trim.
- **Unchecked text is hidden in the views, not erased from the state**, so the admin panel still sees it; `view.ts` is the
  only way out to phones (standing rule). The screens draw "—" for `text: null`, the same path as an unsafe answer, so no
  copy changed and nothing accuses ("crude" appears nowhere). The player who typed it sees their own text while it is
  checked; at Closing Time's reveal they too see "You: —".
- **Plural and -ed forms added:** `negroes`, `penises`, `anuses`, `dildoes`, `ejaculated`, `masturbated`, `molested`,
  `orgasmed`, `wanked`, `whored`, `jizzed`, plus `cocksucker`, `motherfucker`, `dickhead` (their plurals fold). Left out on
  purpose: `cocked` ("a cocked hat") and `spices`/`spiced` (not forms of the slur).
- The pair rule ("cu nt") reads two neighbouring pieces of 1–3 letters each, for slurs only.

### 4. Files
- `lib/crowdSourced/server/http.ts` `clientId`; used in `app/api/crowd-sourced/games/[id]/action/route.ts` (submissionId)
  and `.../suggest/route.ts` (idea id).
- `lib/crowdSourced/judge.ts` `judgeSubmissions`: verdicts collected in a `Map`, returned with `Object.fromEntries`.
- `lib/crowdSourced/engine.ts`: `verdictOf` (own properties only) in `judge` and `settle`; the deadline fallback built in a
  `Map`; `validVerdict` is a type guard; `judge` sets `unchecked: true` on a degraded "no"; `finishTurn` carries it to the
  turn result.
- `lib/crowdSourced/types.ts`: `JudgedSubmission.unchecked?`, `TurnResult.unchecked?`.
- `lib/crowdSourced/view.ts` `shownText`: used by `judgedView` (Tip-Off, Closing Time) and `turnResultView` (turns, Swing).
- `lib/crowdSourced/content/contentLine.ts`: rewritten check. `readings` = Cyrillic/Greek look-alikes as Latin × signs as
  letters (`unmasked`, with 1, `!`, `|` as i and as l) × repeats cut to two and to one × single letters joined; each reading
  is matched by whole words against `BLOCKED_PHRASES` (`*` matches any one letter), plus `splitSlur`. "review" is unchanged
  and still reads the plain text.
- `lib/crowdSourced/content/normalize.ts`: `foldText` (folding without dropping a leading article, so "a n a l" joins) split
  out of `foldAnswer`, which behaves as before; `singular` exported.
- Tests: `tests/lib.crowdSourced.judge.test.ts` ("the word list, dodged", "a made-up answer id"),
  `tests/lib.crowdSourced.engine.test.ts` ("a made-up answer id" under Closing Time; "an answer nobody could check is
  shown to nobody else" under turns), `tests/api.crowd-sourced.test.ts` ("takes only answer and idea ids a phone makes",
  "a made-up id can't wipe the AI's verdicts…", "with the AI off, a dodged crude word and an unchecked 'no'…").
- `docs/crowd-sourced-plan_CR1_PROBES.md` deleted, as it said to once CR1.2 and CR1.3 were done.

### 5. Facts and traps
- **The engine alone already survived `__proto__`**: its new tests passed before the fix, because its plain-object fallback
  happened to read back the prototype it set. The hole was `judge.ts`: `verdicts["__proto__"] = …` set the prototype, the
  engine's `hasOwn` check then refused the whole verdict, and the deadline fallback (local matching only) decided. Both walls
  are now explicit anyway.
- NFKD turns the Greek lunate sigma (ϲ, looks like c) into a final sigma, so it is mapped before normalising.
- **Changes from the sweep** (old check vs new, over every text in these sources):
  - `data/crowd-sourced/starter-questions.csv` (223 texts; no answers yet), `docs/crowd-sourced-questions.md`,
    `docs/crowd-sourced-question-candidates.md`: **no change**. No board stops being playable.
  - Judge fixtures (`tests/fixtures/crowd-sourced/judge-pairs.json`, 440 texts, which `judgeGate.ts` reads): one,
    `"dressed like a sl*t"` ok → blocked. Its expected verdict is `unsafe`, so the gate's answer is the same, now without an
    AI call.
  - Wider false-positive hunt (not checked by this game): Live Trivia (12,391 texts) one change, a question quoting
    "S**t!" (`s**t` now reads as "slut"); Speed Trivia (15,494) and Category Blitz (900): none.
- Known over-blocks, all improbable as survey answers: "go ok" (gook), "who re" (whore), "fa g", and `s**t`. Already blocked
  before and unchanged: "cum laude", "Dyke March", "Cock-a-doodle-doo", "Dick's", "spic and span", "Kike Hernandez".
- Teammates' ideas still get only the word list (step 5: AI checks would triple the AI bill).

### 6. Verified (2026-12-02)
- Before the fix: 32 word-list and 1 judge-id tests in `lib.crowdSourced.judge.test.ts`, the 4 `unchecked` engine tests,
  and the 3 new API tests (probes C, C2, H) failed.
- After: Crowd Sourced tests 20 files, 723 passed; `npm run test:crowd-sourced-sql` passed (confirms the CR1.2 carry-over);
  `npm run lint` clean; `npx tsc --noEmit` clean.
- `npm run test`: 641 files, 8,826 passed, 13 skipped, 8 failed by 12-second timeouts under load (two Crowd Sourced, six
  Speed Trivia / question-variety PGlite tests). The same 8 files run alone: 168 passed.
- Not verified on a phone: the dash at 289 and 350 px. It is the existing render for an unsafe answer; no layout changed.

### 7. Open questions
None for this phase. Plan §10 question 0 (CR1.5).

### 8. First steps for CR1.5
`cd .claude/worktrees/crowd-sourced`, `git log --oneline -5`, read plan §11 "CR1.5" and the CR1.1 handoff (its simulation
`playThroughCutOff`), make the 1v1 25–33 s case fail first, then fix in `engine.ts` `endIfDeserted`.
