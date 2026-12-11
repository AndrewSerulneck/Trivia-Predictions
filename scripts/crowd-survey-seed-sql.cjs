#!/usr/bin/env node
/**
 * Crowd Sourced survey: the SQL that seeds crowd_survey_questions from the sheet (docs/crowd-survey-question-admin-plan.md
 * Phase 2, D110). Run once to write the seed into its migration; kept so the seed can be re-made and diffed.
 *
 * Reads data/crowd-sourced/starter-questions.csv (never written).
 *
 *   node --import tsx scripts/crowd-survey-seed-sql.cjs                 print the seed
 *   node --import tsx scripts/crowd-survey-seed-sql.cjs --write <file>  put it between `-- seed:begin` and `-- seed:end`
 *   node --import tsx scripts/crowd-survey-seed-sql.cjs --check <file>  change nothing; fail if the file's seed differs
 *
 * The rules are in lib/crowdSourced/survey/seed.ts. Nothing is written while the sheet has a problem.
 */
const fs = require("node:fs");
const path = require("node:path");
const { surveySeedSql, withSeed } = require("@/lib/crowdSourced/survey/seed");

const SHEET = path.join(__dirname, "..", "data", "crowd-sourced", "starter-questions.csv");

const main = () => {
  const [mode, target, ...rest] = process.argv.slice(2);
  if (rest.length || (mode && !["--write", "--check"].includes(mode)) || (mode && !target)) {
    throw new Error("Usage: crowd-survey-seed-sql.cjs [--write <file> | --check <file>]");
  }
  const seed = surveySeedSql(fs.readFileSync(SHEET, "utf8"));
  if (!seed.ok) {
    console.error(`The sheet has ${seed.problems.length} problem(s); nothing was written.\n  ${seed.problems.join("\n  ")}`);
    process.exitCode = 1;
    return;
  }
  if (!mode) return console.log(seed.sql);

  const current = fs.readFileSync(target, "utf8");
  const next = withSeed(current, seed.sql);
  console.log(`${seed.rows} questions (${seed.asked} asked); last id cs-${seed.lastId}.`);
  if (next === current) return console.log(`${target}: seed is up to date.`);
  if (mode === "--check") {
    console.error(`${target}: seed differs from the sheet.`);
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(target, next);
  console.log(`Wrote the seed into ${target}.`);
};

if (require.main === module) main();
