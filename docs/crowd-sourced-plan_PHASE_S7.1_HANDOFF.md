# Crowd Sourced — S7.1 handoff (2026-12-13)

**For Andrew:** `/ask` no longer tells anyone how many people gave the same answer. After an answer the whole crowd cheers
once and the next question pops in with sparks; a skip gets a shrug. I also removed the line on the privacy page that
promised the count. **Not live yet:** it is committed on this computer only and ships at S7.3, after S7.2. Nothing needed
from you until then, when you try it on your phone.

## For the next agent (S7.2)

**Goal:** `crowd_survey_answer` stops counting (new migration, same 9-argument signature, no `same` / `total`). Steps:
`docs/crowd-sourced-plan.md` §13 "S7.2". Model / effort: Opus 5.5 / high (SECURITY DEFINER function on a public write
path). Out of scope: pushing the branch or running `supabase db push` (S7.3).

**State:** branch `feat/ask-no-counts` (from `main` at `524a7fa8`), two local commits (plan, then S7.1), **not pushed**.
No migration, data, env or deploy change. The database still returns `same` / `total`; the route ignores them.

**Changed:**
- `lib/crowdSourced/server/surveyService.ts`: a saved or repeated answer replies `{ ok: true, saved: true }`.
- `components/ask/useSurvey.ts`: `result` replaced by `last: { id, kind: "answer" | "skip" | "plain" }`; only
  `saved: true` counts toward 25 / 50 / 100. `plain` is the quiet refusal (`{ ok: true }`).
- `components/ask/scene.ts`: moment `cheer`; `common` / `rare` / `first` and their drawing are gone.
- `components/ask/QuestionSparks.tsx` (new), `SurveyPage.tsx`, `api.ts`; `ResultLine.tsx` deleted.
- `lib/crowdSourced/survey/page.ts`, `lib/themeTokens.ts` (`spark`; `you`, `beam` removed), `tailwind.config.ts`
  (`ask-q-pop`, `ask-spark`; unused `ask-pop`, `ask-pop-big` removed).
- `app/privacy/page.tsx`: the count clause removed.
- Tests: `tests/components.ask.test.ts`, `tests/api.ask.test.ts`, `tests/crowd-survey-contract.test.ts`.

**Still to do in S7.2 (step 3):** `SavedAnswer` in `lib/crowdSourced/server/survey.ts` (≈ line 121) still declares
`same` / `total`.

**Verified:** new tests failed before the change. Full `npm run test`: 9,831 passed, 13 skipped, 1 failed, that one a
false match in the new contract test (`credentials: "same-origin"`), fixed and rerun; after the later privacy, sparks and
Tailwind edits only the affected test files, `tsc` and lint were rerun. In a browser (scratchpad copy, no `.env.local`,
`/api/ask/*` mocked, port 3461) at 390×844, 289×568, 390×420 (keyboard up) and 390×844 Reduce Motion: fits with no
scroll, focus stays in the box, sparks and pop run, no count words.

**Unverified:** a real phone (S7.3). The final Tailwind cleanup was not re-run in the browser (it removes unused
animations only).

**Traps:** a long `npm run test` in the foreground was killed once (exit 137); run it in the background. The contract
test bans the words `same` and `total` in `components/ask/*`, comments included.

**Next steps:** S7.2 step 1, change the expectations in `scripts/test-crowd-survey-sql.cjs` so they fail first.
