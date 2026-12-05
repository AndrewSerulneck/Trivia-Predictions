#!/usr/bin/env node
/**
 * Crowd Sourced survey page: publish the questions it asks (docs/crowd-sourced-plan.md S1 step 3, D95, D100).
 *
 * Reads  data/crowd-sourced/starter-questions.csv   (never written)
 * Writes data/crowd-sourced/survey-questions.json   (what /api/ask serves; server only)
 *
 *   npm run crowd-sourced:survey-questions             write the file and say what changed
 *   npm run crowd-sourced:survey-questions -- --check  change nothing; fail if the file is out of date
 *
 * Nothing is written while the sheet has a problem. A contract test fails while the file differs from the sheet, so an
 * edit that isn't published fails CI. The rules are in lib/crowdSourced/survey/questions.ts.
 */
const fs = require("node:fs");
const path = require("node:path");
const { serializeSurveyQuestions, surveyQuestionsFromSheet } = require("@/lib/crowdSourced/survey/questions");

const DIR = path.join(__dirname, "..", "data", "crowd-sourced");
const SHEET = path.join(DIR, "starter-questions.csv");
const OUT = path.join(DIR, "survey-questions.json");

const main = () => {
  const args = process.argv.slice(2);
  for (const arg of args) if (arg !== "--check") throw new Error(`Unknown option: ${arg}`);
  const check = args.includes("--check");

  const { questions, problems } = surveyQuestionsFromSheet(fs.readFileSync(SHEET, "utf8"));
  if (problems.length) {
    console.error(`The sheet has ${problems.length} problem(s); nothing was written.\n  ${problems.join("\n  ")}`);
    process.exitCode = 1;
    return;
  }

  const next = serializeSurveyQuestions(questions);
  const before = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : [];
  const old = new Map(before.map((q) => [q.id, q]));
  const now = new Map(questions.map((q) => [q.id, q]));
  const added = questions.filter((q) => !old.has(q.id)).map((q) => q.id);
  const removed = before.filter((q) => !now.has(q.id)).map((q) => q.id);
  const changed = questions.filter((q) => old.has(q.id) && JSON.stringify(old.get(q.id)) !== JSON.stringify(q)).map((q) => q.id);

  const tranches = new Map();
  for (const q of questions) {
    const t = tranches.get(q.tranche) ?? { all: 0, spicy: 0 };
    t.all += 1;
    if (q.style === "spicy") t.spicy += 1;
    tranches.set(q.tranche, t);
  }
  console.log(`${questions.length} questions to ask.`);
  for (const [n, t] of [...tranches].sort((a, b) => a[0] - b[0])) console.log(`  tranche ${n}: ${t.all} (${t.spicy} spicy)`);
  const list = (label, ids) => ids.length && console.log(`${label} (${ids.length}): ${ids.slice(0, 30).join(", ")}${ids.length > 30 ? ", …" : ""}`);
  list("Added", added);
  list("Removed", removed);
  list("Changed", changed);

  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (current === next) return console.log("survey-questions.json is up to date.");
  if (check) {
    console.error("survey-questions.json is out of date. Run npm run crowd-sourced:survey-questions.");
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(OUT, next);
  console.log(`Wrote ${path.relative(process.cwd(), OUT)}.`);
};

main();
