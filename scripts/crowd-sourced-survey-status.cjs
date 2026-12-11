#!/usr/bin/env node
/**
 * Crowd Sourced survey: tranche fill and rounds ready (docs/admin-simplification-plan.md Phase 3). The admin page shows
 * only the questions now, so agents read this instead. Reads production (read-only), a few small calls per run.
 *
 *   npm run crowd-sourced:survey-status
 */
const { getSurveyOverview, getSurveyRoundsReady } = require("@/lib/crowdSourced/server/surveyAdmin");

const percent = (fill) => `${Math.floor(fill * 100)}%`;

const main = async () => {
  if (process.argv.length > 2) throw new Error(`Unknown option: ${process.argv.slice(2).join(" ")}`);
  const overview = await getSurveyOverview();
  if (!overview.ok) throw new Error(overview.error);
  const ready = await getSurveyRoundsReady();
  if (!ready.ok) throw new Error(ready.error);
  const o = overview.value;
  console.log(`Survey ${o.enabled ? "on" : "off"}: ${o.people} people, ${o.dropped} dropped, ${o.weekAnswers} answers in 7 days.`);
  for (const t of o.tranches) {
    const note = t.status === "full" ? (t.addRounds ? "full, rounds not in the game yet" : "full, in the game") : t.status;
    console.log(`  tranche ${t.tranche}: ${percent(t.fill)} (${t.answers}/${t.target}), ${t.questions} questions, ${note}`);
  }
  console.log(`Rounds ready: ${ready.value.standard} standard, ${ready.value.spicy} spicy (a launch needs ${ready.value.needed}).`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
