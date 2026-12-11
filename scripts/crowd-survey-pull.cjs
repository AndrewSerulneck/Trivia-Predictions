#!/usr/bin/env node
/**
 * Crowd Sourced survey: copy the admin's questions into the game builder's sheet (docs/crowd-survey-question-admin-plan.md
 * Phase 5, D110). Reads production (read-only); writes data/crowd-sourced/starter-questions.csv and
 * docs/crowd-sourced-questions.md.
 *
 *   npm run crowd-sourced:survey-pull             update the sheet and the readable list
 *   npm run crowd-sourced:survey-pull -- --check  change nothing; fail if either is behind
 *
 * Rules are in lib/crowdSourced/content/sheetSync.ts: only question, topic, style, tranche and ask are written; new ids go
 * at the bottom; deleted ids' rows are removed; answer columns, retired rows and the practice question are never touched.
 */
const fs = require("node:fs");
const path = require("node:path");
const { readAllSurveyQuestions } = require("@/lib/crowdSourced/server/surveySheet");
const { questionsMarkdown, syncSheet } = require("@/lib/crowdSourced/content/sheetSync");

const ROOT = path.join(__dirname, "..");
const SHEET = path.join(ROOT, "data", "crowd-sourced", "starter-questions.csv");
const LIST = path.join(ROOT, "docs", "crowd-sourced-questions.md");

const show = (label, ids) => ids.length && console.log(`${label} (${ids.length}): ${ids.join(", ")}`);

const main = async () => {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const unknown = args.filter((a) => a !== "--check");
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(" ")}`);

  const questions = await readAllSurveyQuestions();
  if (!questions.length) throw new Error("The table returned no questions; nothing was changed.");
  const sheet = syncSheet(fs.readFileSync(SHEET, "utf8"), questions);
  const list = questionsMarkdown(questions);
  const listBehind = fs.readFileSync(LIST, "utf8") !== list;
  const sheetBehind = sheet.added.length + sheet.changed.length + sheet.removed.length > 0;

  show("Added", sheet.added);
  show("Changed", sheet.changed);
  show("Removed", sheet.removed);
  if (!sheetBehind && !listBehind) return console.log(`Up to date (${questions.length} questions).`);
  if (check) {
    console.error(`Behind the admin: ${sheetBehind ? "starter-questions.csv" : ""}${sheetBehind && listBehind ? " and " : ""}${listBehind ? "crowd-sourced-questions.md" : ""}. Run npm run crowd-sourced:survey-pull.`);
    process.exitCode = 1;
    return;
  }
  if (sheetBehind) fs.writeFileSync(SHEET, sheet.text);
  if (listBehind) fs.writeFileSync(LIST, list);
  console.log(`Wrote ${[sheetBehind && "starter-questions.csv", listBehind && "crowd-sourced-questions.md"].filter(Boolean).join(" and ")}.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
