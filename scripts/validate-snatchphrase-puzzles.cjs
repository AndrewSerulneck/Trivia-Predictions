#!/usr/bin/env node
// Checks a Snatchphrase puzzle file against the content rules (docs/snatchphrase-plan.md Phase 1 / C1). Offline: no
// database, no network.
//   npm run snatchphrase:validate -- --file ../hightop-question-writer/snatchphrase/puzzles.json
// From the writer repo, call this repo's copy by path:
//   node --import tsx <this repo>/scripts/validate-snatchphrase-puzzles.cjs --file snatchphrase/puzzles.json
//   (run from this repo's root so `tsx` and the `@/` paths resolve)
//
// The rules live in lib/snatchphrasePuzzleRules.ts. Exit 0 = valid; 1 = errors (all of them are printed).
const fs = require("node:fs");
const path = require("node:path");
const { puzzleListOf, validateSnatchphrasePuzzles } = require("@/lib/snatchphrasePuzzleRules");

const argValue = (name) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1] ?? null;
};

/** Reads and checks one file. Returns { errors, puzzles } or throws with a readable message. */
const validateFile = (file) => {
  const text = fs.readFileSync(file, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`${file}: not valid JSON (${error.message})`);
  }
  const list = puzzleListOf(parsed);
  if (!list) throw new Error(`${file}: expected an array of puzzles or {"puzzles": [...]}`);
  return validateSnatchphrasePuzzles(list);
};

module.exports = { validateFile };

if (require.main === module) {
  const file = argValue("--file");
  if (!file) {
    console.error("usage: validate-snatchphrase-puzzles --file <puzzles.json>");
    process.exit(2);
  }
  try {
    const { errors, puzzles } = validateFile(path.resolve(file));
    if (errors.length > 0) {
      for (const error of errors) console.error(`✗ ${error}`);
      console.error(`${errors.length} error(s); ${puzzles.length} puzzle(s) valid.`);
      process.exit(1);
    }
    const byCategory = {};
    for (const p of puzzles) byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
    const active = puzzles.filter((p) => p.status === "active").length;
    console.log(`✓ ${puzzles.length} puzzle(s) valid (${active} active, ${puzzles.length - active} retired).`);
    for (const [category, count] of Object.entries(byCategory).sort()) console.log(`  ${category}: ${count}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
