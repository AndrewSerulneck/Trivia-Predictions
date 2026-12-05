# Crowd Sourced — Phase CR3.3 handoff (F30)

Done: after you drop spammers, a tranche whose rounds are already in the game now stays in, even if a question falls
below 100 answers. The build tells you ("tranche 1 kept: its rounds are in the game (cs-xxx at 98)"), and it refuses to
take any survey round out of the game unless you add `--allow-removed`. Script only: no database change, nothing live
(the survey is still switched off). Committed on `feat/crowd-sourced`, not pushed. Needs you: OK for CR3.4.

## For the next agent
- **Next:** CR3.4 (plan §13; Haiku 5.5 / low; awaiting Andrew's OK): privacy words in `app/privacy/page.tsx` and
  `CROWD_SURVEY_SECRET` → `SESSION_SECRET` fallback in `surveyHttp.ts`. Out of scope: S5, any Vercel env change, BotID.
- **State:** worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`; CR3.3 is one commit on top of
  `c4c4873a` (CR3.2). Nothing pushed; batch C ships at the end of S5. No migration, env or data change.
- **Changed:** `scripts/crowd-sourced-build-boards.cjs` — `withSurvey(args, sheet, sheetText, published)` now reads the
  published boards (read once in `main`, before `withSurvey`); `used` = `--tranches` if named, else full tranches plus
  any tranche with a `fromSurvey` board in `boards.json`, printing a "kept" line with each question under
  `SURVEY_RULES.peopleTarget`. New flag `--allow-removed` (only with `--survey`, else an error). On `--write` with
  `--survey`, a published `fromSurvey` board in `changes.removed` stops the write ("N survey round(s) would leave the
  game: …"). The old no-`--survey` guard (removed or changed survey rounds) is unchanged. Usage comment and the plan's
  §13 routine step 4 updated.
- **Tests:** `tests/scripts.crowd-survey-rounds.test.ts` — two new cases ("keeps a tranche in the game after a drop…",
  "never removes a survey round on --write without --allow-removed"); both failed before the fix (the second build
  saved 0 boards). `npm run test` (660 files pass), `npm run lint`, `npx tsc --noEmit` clean.
- **Trap:** with `--tranches` named, kept tranches are not added automatically — the removal guard catches it instead
  (by design, so a rehearsal with `--tranches=2` can't silently drop tranche 1; use `--allow-removed` to mean it).
