# Admin simplification — Phase 3 handoff (Crowd Survey: question editor only)

## For Andrew
Crowd Survey now opens straight on the question list: Search, Add, and per row Question · Topic · Spicy · On/Off · Edit ·
Delete. Everything else is off the page (survey on/off, people, dropped, 7-day answers, tranche table, answers, link tags,
arrivals, drop buttons). New questions get their tranche automatically. Not pushed, not live.
**Heads-up:** the "drop a flood of fake answers" buttons left with the page (D6), so there is no screen to drop people now;
the database functions are still there if it's ever needed. Tranche fill and rounds ready are read by agents with
`npm run crowd-sourced:survey-status`.

## For the next agent (Phase 4 — Ads: one page, Sonnet 5.5 / low)
**Scope:** plan §6 Phase 4 only (merge `ads-list` + `ads-create` into one `ads` page; old slugs alias; update
`tests/admin-nav-contract.test.ts`; no API change). Out of scope: CR-A and later batches.

**State:** branch `feat/admin-simplification`; commits: plan, Phase 1, Phase 2, Phase 3 (this one, local). Nothing pushed
or deployed. No migration, no data change; production untouched.

**Decisions**
- Removed the whole `/api/admin/crowd-survey` route (all its GET/POST branches were used only by the old page).
  `lib/crowdSourced/server/surveyAdmin.ts` now holds only `getSurveyOverview` (no sources/chains/arrivals) and
  `getSurveyRoundsReady`, for the new script. Dead data-layer code removed from `lib/crowdSourced/server/survey.ts`
  (answer page, set-status, window, arrivals) and unused types from `survey/adminTypes.ts`. The SQL functions remain.
- Tranche: `POST` without `tranche` → highest open tranche, else highest asked (`defaultTranche`); `PATCH` without it keeps
  the question's own (`currentTranche`, one bounded read). A tranche sent as a non-number is still refused.
- Edit form: Question, Topic, Spicy checkbox. Delete confirm unchanged (answer count + "Also a round in the game").
  "Saved." only; the new id and the "Similar:" warning text no longer show ids.

**Changed**
- `components/admin/sections/CrowdSurveySection.tsx` is now the list (was the old panel); `CrowdSurveyQuestions.tsx` deleted.
- `lib/crowdSourced/server/surveyQuestions.ts` (tranche rule), `surveyAdmin.ts`, `survey.ts`, `survey/adminTypes.ts`.
- Deleted `app/api/admin/crowd-survey/route.ts`, `tests/api.admin.crowd-survey.test.ts`, `tests/components.crowd-survey-section.test.ts`.
- New `scripts/crowd-sourced-survey-status.cjs` + `npm run crowd-sourced:survey-status` (read-only; **not run** against production).
- Tests: new `tests/lib.crowdSourced.survey-status.test.ts` (status + export, trimmed from the deleted API test);
  `tests/api.admin.crowd-survey-questions.test.ts` (no-tranche add/edit); `tests/components.crowd-survey-questions.test.ts`
  (list opens, no extras); `tests/crowd-survey-contract.test.ts` (route gone, nothing in app/ reads surveyAdmin).
- Docs: plan status line + §9, `docs/crowd-sourced-plan.md` Standing rules, `docs/crowd-survey-question-admin-plan.md` D114.

**Traps:** a bash command containing the text `.env.local` with `sed -i` is blocked by the hook (even on package.json); use
the Edit tool. `tests/crowd-survey-contract.test.ts` pins that `isCrowdSurveyEnabled()` is read in `surveyAdmin.ts`.

**Verified:** `npx tsc --noEmit` clean; `npm run lint` clean; full `npm run test`: 687 files passed, 9,655 tests passed, 13 skipped. **Unverified:** browser look; the status script against production.
