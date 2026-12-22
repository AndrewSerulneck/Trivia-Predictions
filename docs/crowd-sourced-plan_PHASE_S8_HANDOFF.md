# Crowd Sourced: S8 handoff (100 questions before the share screen, 2026-12-21)

**For Andrew:** the survey now keeps going until 100 questions, then asks people to share or continue. Every answer is saved
as it's given, so anyone can leave at any point. The share button now appears only at 100, or when questions run out.

**For the next agent**
- **Next phase:** 12's rehearsal on the 33 rounds (Sonnet 5.5 / medium); see `crowd-sourced-plan_PHASE_12_HANDOFF.md`.
- **Changed:** `SURVEY_RULES.run` in `lib/crowdSourced/survey/rules.ts` is the 100. `advance` in `components/ask/useSurvey.ts`
  calls `/api/ask/next` after each ten; `before` counts the run's earlier questions. If that call fails, the end screen shows
  early with everything saved. Label in `components/ask/SurveyPage.tsx`. Sharing posts no longer say "10 questions" or "a minute".
- **Unchanged:** the routes, the picker, rate limits, the database. Cost: one `/next` per 10 questions, as before.
- **Limits people may now reach (not changed):** 200 answers and skips a person a day, so a third run in a day fails to save;
  2,000 a day per address (D109), about 20 people doing 100 each on one bar's Wi-Fi.
- **Baseline before release** (production, 2026-12-21): 63 people, 1,452 answers and skips; 31 people stopped at exactly 10,
  8 at 20; 4 did 100 or more. 15 of the 63 came through someone's share link. **Compare both about 2027-01-04:** if
  answers per person rise but share arrivals fall away, propose a share button during the questions.
- **Checked:** `npm run test`, `npm run lint`, typecheck (only errors: old generated `.next` files for deleted pages); a mocked
  run to 100 in Chromium at 289x568 and 390x844 (Reduce Motion), WebKit at 390x844 and 390x420. Not checked: a real phone's keyboard.
- **Branch:** `feat/crowd-rounds-merged-answers`, shipped in the same PR as the rounds and S6 commits.
