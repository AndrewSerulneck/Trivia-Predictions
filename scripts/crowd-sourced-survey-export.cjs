#!/usr/bin/env node
/**
 * Crowd Sourced survey: every counted answer → data/crowd-sourced/raw/survey-latest.csv (docs/crowd-sourced-plan.md
 * §13, S4). Reads production, writes nothing there. The file is never committed.
 *
 *   npm run crowd-sourced:survey-export
 *
 * Then: npm run crowd-sourced:build -- --survey=data/crowd-sourced/raw/survey-latest.csv
 *
 * Flag: --dir=<data folder>
 */
const fs = require("node:fs");
const path = require("node:path");
const { exportSurvey } = require("@/lib/crowdSourced/server/surveyExport");

const main = async () => {
  let dir = path.join(__dirname, "..", "data", "crowd-sourced");
  for (const raw of process.argv.slice(2)) {
    if (raw.startsWith("--dir=") && raw.length > 6) dir = raw.slice(6);
    else throw new Error(`Unknown option: ${raw}`);
  }
  const { csv, questions, answers } = await exportSurvey();
  const file = path.join(dir, "raw", "survey-latest.csv");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Written even when empty, so an old file with since-dropped people can't be built from by mistake.
  fs.writeFileSync(file, csv);
  console.log(`${answers} answer(s) to ${questions} question(s) → ${file}`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
