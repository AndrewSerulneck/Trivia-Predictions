# Phase 11.2 handoff — Picture questions checked by sight (2026-12-12)

**For Andrew:** All 327 Live picture questions were shown to the AI with their picture, and it answered without seeing
the answer key. 326 keys hold up. One question is wrong: "Blue Mosque" (`landmark-hagia-sophia-blue-mosque`) shows a
photo of the Sheikh Zayed Grand Mosque in Abu Dhabi, not Istanbul's Blue Mosque. That fix goes on Phase 11.3's list for
your OK. No question or answer changed. Cost $0.73 (cap $3). Nothing is live; it is committed locally on
`feat/admin-grading-gate`, not pushed. Nothing needs you now.

---

## For the next agent

### 1. Next phase: 11.3 — fact-check the flagged questions and propose fixes (no key change)
Plan: `docs/admin-simplification-plan.md`, "Phase 11.3". Inputs, one item per slug: the 114 "wrong", the 27 non-picture
"unsure" (20 other + 7 Current Events), the 172 "two right answers", and **11.2's one picture mismatch**
(`landmark-hagia-sophia-blue-mosque`: the picture is wrong, not the key; the fix is a new picture or a reworded
question). About 300 items. Out of scope: changing any JSON (that is 11.4, after Andrew approves), pushing, deploying.

### 2. Starting state
- Branch `feat/admin-grading-gate`, local, unpushed (Batch D). This phase is one commit on top of `b827fa07` (Phase 12).
- No database change, no env var, no deploy. Paid OpenAI only: ledger `data/live-trivia/picture-audit-2026-12.jsonl`
  (committed) totals **$0.730**; per-run usage rows went to `llm_usage_logs` (feature `live_answer_audit`, metadata
  phase "admin-simplification 11.2").
- `docs/live-trivia-answer-audit-2026-12.md`: new "## Picture questions (327)" section; "Stored answer may be wrong" went
  from 307 to 141 rows (the 166 picture "unsure" rows were removed; the picture "wrong" rows stay for 11.3).

### 3. Decisions made
- Model `gpt-6.1-sol` takes pictures (probe: `artist-the-scream-munch`, 804×1024, 1,158 input tokens, $0.0028), so no
  fallback model was needed.
- Picture pricing: OpenAI bills 32 px patches × a per-model multiplier. sol isn't listed; the highest published multiplier
  is 2.46, so `claimFor` reserves 2.5 tokens per patch (`IMAGE_TOKENS_PER_PATCH`). Actual is ~1.2× — safe over-reserve.
- Pictures are resized to ≤ 1024 px and sent as JPEG data URLs with `detail: "high"`.
- Blind answer graded by the players' grader (`acceptedByKey`); only a mismatch gets the second call that shows the key.

### 4. Files
- `lib/openai/responses.cjs` / `.d.cts`: `callJson({ images })` and `claimFor({ images })`; image validation
  (`openai-invalid-image`, data URLs of png/jpeg/webp/gif only, ≤ 2048 px). With no images the request body is
  byte-for-byte unchanged (pinned in `tests/lib.openai-transport.test.ts`, "pictures").
- `lib/liveTriviaPictureAudit.ts`: pure logic — item selection, `pictureSource`, `loadPicture`, `blindPrompt` (never
  holds the key), `checkPrompt`, schemas, `blindMatches`, `pictureSection`, `withPictureSection` (idempotent).
- `scripts/live-trivia-picture-audit.cjs` + `npm run live-trivia:picture-audit` (dry run free; `-- --run` paid, resumable;
  `-- --report` rewrites the report section). Options `--limit=N`, `--at-once=N` (default 4).
- `tests/lib.liveTriviaPictureAudit.test.ts` (9 tests).

### 5. Facts and traps
- **Not all pictures are files.** 161 are under `public/` (71 PNG, 90 SVG — OpenAI refuses SVG, so sharp renders them);
  166 are remote (61 Wikimedia, 1 Met Museum, ~104 Unsplash). The plan assumed all local.
- **Wikimedia throttles (HTTP 429)**, even with a browser User-Agent. The script fetches one at a time per host, 1.5 s
  apart, and retries 429s after 10/30/60 s; a failed fetch is logged `unusable` and retried on the next `--run`. It
  took three runs to clear all 327. Every link is alive.
- Some Wikimedia pictures are huge originals (e.g. American Gothic Google Art Project, 7.2 MB; "Last Supper high res")
  that players' phones download. Not fixed here; worth a note to Andrew or a later phase.
- **Grader near-misses** (blind answer right but not credited): "Mesa Verde National Park" vs "Mesa Verde", "Karnak
  Temple Complex", "Notre-Dame de Paris" vs "Notre-Dame Cathedral", "The July Revolution of 1830". Second look said the
  key is right. Phase 12's AI judge covers these when its flag is on; 11.3 may propose them as accepted forms.
- The dry run's "reservation ceiling" ($1.21 for 12 left) is huge because 4k output tokens are reserved per call; real
  spend is ~$0.0023 a call.

### 6. Build / run / test
- `npm run live-trivia:picture-audit` (free), `-- --run` (paid; needs `OPENAI_API_KEY` in `.env.local`), `-- --report`.
- Verified 2026-12-12: `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test` 696 files, 9,786 passed,
  13 skipped. Tests were written first and failed before the code.

### 7. Open questions for Andrew
None for this phase. The Blue Mosque picture fix waits for his OK on 11.3's list.

### 8. First steps for 11.3 (Opus 5.5 / high)
Read the Phase 11.3 section of the plan, then `docs/live-trivia-answer-audit-2026-12.md` ("Picture questions",
"Stored answer may be wrong (141)", "Question may have two right answers (172)"). Picture verdicts are in the
`check` rows of `data/live-trivia/picture-audit-2026-12.jsonl`. The transport now accepts `images`, if a fix needs one.
