#!/usr/bin/env node
/**
 * Crowd Sourced: the survey sheet → playable boards (docs/crowd-sourced-plan.md Phase 2). The rules are in
 * lib/crowdSourced/content/; this file only reads and writes.
 *
 * Reads  data/crowd-sourced/starter-questions.csv   (never written)
 *        data/crowd-sourced/groupings.json          (approved merges, left-off answers, rounds on "hold": true)
 * Writes data/crowd-sourced/boards.json             (what a person approved; the daily update adds new answers after)
 *        data/crowd-sourced/refresh.json            (with --survey: what the daily update may do, D152; --import saves it)
 *
 * Nothing is written without --write.
 *
 * A switched-off question's board (ask = no) is published like any other. Never leave it out: the import would set it
 * inactive, and switching the question back on would not restore the round. Games skip it through the view
 * crowd_sourced_playable_boards (D131).
 *
 *   npm run crowd-sourced:build                         show every board that would be published
 *   npm run crowd-sourced:build -- --write              publish them to boards.json
 *   npm run crowd-sourced:status                        counts only
 *
 * Ungrouped answers → starter-questions.proposed.csv, to copy into the sheet:
 *   npm run crowd-sourced:build -- --raw=answers.csv [--source="Reddit form"] [--collected-on=2026-12-10] [--write]
 *   npm run crowd-sourced:build -- --raw=answers.txt --question=cs-106 [--write]
 *
 * AI merge suggestions → groupings.json as "proposed" (paid, well under $0.10 for 100 questions):
 *   npm run crowd-sourced:suggest -- [--raw=…] [--question=cs-106]             the cost first
 *   npm run crowd-sourced:suggest -- [--raw=…] [--question=cs-106] --write     ask, and save
 *
 * Survey page answers (npm run crowd-sourced:survey-export first), added to the sheet's counts. The file is the whole
 * set, so running it again gives the same boards. Only full tranches go in, unless --tranches names them:
 *   npm run crowd-sourced:build -- --survey=data/crowd-sourced/raw/survey-latest.csv [--tranches=1,2] [--write]
 *   A tranche whose survey rounds are already in boards.json stays in, full or not. --write never removes a survey
 *   round unless --allow-removed is added. A survey round whose question was deleted in the admin (no row in the
 *   sheet at all) is kept unchanged.
 *   (--survey works with crowd-sourced:status and crowd-sourced:suggest too)
 *
 * boards.json → the database the game plays from (production; ask Andrew before --write):
 *   npm run crowd-sourced:import                        show what would change
 *   npm run crowd-sourced:import -- --write             change it. A board not in the file is switched off, not deleted
 *
 * Other flags: --max-dollars=0.25  --dir=<data folder>
 */
const fs = require("node:fs");
const path = require("node:path");
const { readSheet, buildBoards, serializeBoards, boardChanges, statusText } = require("@/lib/crowdSourced/content/boards");
const { formatCsv } = require("@/lib/crowdSourced/content/csv");
const { groupAnswers, parseGroupings } = require("@/lib/crowdSourced/content/groupings");
const { normalizeAnswer } = require("@/lib/crowdSourced/content/normalize");
const { mergeRaw, proposeSheet, readRawList, readRawTable } = require("@/lib/crowdSourced/content/raw");
const { SUGGEST_MODEL, runSuggestions, suggestPlan } = require("@/lib/crowdSourced/content/suggest");
const { canJoin, roundRule } = require("@/lib/crowdSourced/content/refresh");
const { addSurvey, fromSurvey, keepRounds } = require("@/lib/crowdSourced/content/survey");
const { trancheStates } = require("@/lib/crowdSourced/survey/pick");
const { SURVEY_RULES: RULES } = require("@/lib/crowdSourced/survey/rules");
const { surveyQuestionsFromSheet } = require("@/lib/crowdSourced/survey/questions");

const parseArgs = (argv) => {
  const args = {
    write: false, status: false, suggest: false, import: false, raw: [], question: "", source: "", collectedOn: "",
    survey: "", tranches: "", allowRemoved: false,
    dir: path.join(__dirname, "..", "data", "crowd-sourced"), maxDollars: 0.25,
  };
  const values = { "--question": "question", "--source": "source", "--collected-on": "collectedOn", "--dir": "dir", "--survey": "survey", "--tranches": "tranches" };
  for (const raw of argv) {
    const [flag, ...rest] = raw.split("=");
    const value = rest.join("=");
    if (raw === "--write") args.write = true;
    else if (raw === "--status") args.status = true;
    else if (raw === "--suggest") args.suggest = true;
    else if (raw === "--import") args.import = true;
    else if (raw === "--allow-removed") args.allowRemoved = true;
    else if (flag === "--raw" && value) args.raw.push(value);
    else if (flag === "--max-dollars" && Number(value) > 0) args.maxDollars = Number(value);
    else if (values[flag] && value) args[values[flag]] = value;
    // A mistyped --write must not pass as a dry run.
    else throw new Error(`Unknown option: ${raw}`);
  }
  if (args.status && (args.write || args.suggest || args.raw.length)) throw new Error("--status takes no other action.");
  if (args.import && (args.status || args.suggest || args.raw.length || args.question || args.survey)) throw new Error("--import takes no other action.");
  // --raw fills the sheet's empty rows; --survey adds to its counts without writing it.
  if (args.survey && args.raw.length) throw new Error("--survey and --raw can't be used together.");
  if (args.tranches && !(args.survey && /^\d+(,\d+)*$/.test(args.tranches))) throw new Error("--tranches is a list like 1,2, with --survey.");
  if (args.allowRemoved && !args.survey) throw new Error("--allow-removed goes with --survey.");
  return args;
};

const readIf = (file, fallback) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : fallback);

const printBoards = ({ reports }, only) => {
  for (const report of reports.filter((r) => r.state !== "waiting" && (!only || r.id === only))) {
    console.log(`\n${report.id} [${report.state}] ${report.question}`);
    for (const a of report.answers) {
      const note = a.leftOff ? `left off (${a.leftOff})` : a.onBoard ? (a.check ? "CHECK THIS" : "") : "not in the top answers";
      const also = a.aliases.length ? ` = ${a.aliases.join(", ")}` : "";
      console.log(`  ${String(a.people).padStart(4)}  ${a.label}${also}${note ? `   <- ${note}` : ""}`);
    }
    if (report.pending) console.log(`  ${report.pending} suggested merge(s) waiting in groupings.json`);
  }
};

const readRaw = (args, sheet) => {
  const read = mergeRaw(args.raw.map((file) => {
    const text = fs.readFileSync(file, "utf8");
    return args.question ? readRawList(text, args.question) : readRawTable(text, sheet);
  }));
  if (!Object.keys(read.answers).length) {
    throw new Error("No column matches a question id or its wording. For a plain list, add --question=cs-…");
  }
  return read;
};

/**
 * The sheet's rows with the survey export's people added, for the tranches that are full (every question at the target),
 * or the ones named. An unfilled tranche's few answers would otherwise become rounds. A tranche already in the game
 * (a survey round of it in boards.json) stays in after a drop takes it below full (F30).
 */
const withSurvey = (args, sheet, sheetText, published) => {
  const { answers, ignored } = readRawTable(fs.readFileSync(args.survey, "utf8"), sheet);
  if (ignored.filter(Boolean).length) console.log(`Survey columns ignored (not a usable row): ${ignored.join(", ")}`);
  const asked = surveyQuestionsFromSheet(sheetText);
  if (asked.problems.length) throw new Error(`Fix these rows in the sheet first.\n  ${asked.problems.join("\n  ")}`);
  const counts = Object.fromEntries(Object.entries(answers).map(([id, list]) => [id, list.length]));
  const states = trancheStates(asked.questions, counts);
  const named = args.tranches ? args.tranches.split(",").map(Number) : null;
  const unknown = (named ?? []).filter((n) => !states.some((s) => s.tranche === n));
  if (unknown.length) throw new Error(`No tranche ${unknown.join(", ")}.`);
  const inGame = new Set(published.filter(fromSurvey).map((b) => b.id));
  const kept = new Set(asked.questions.filter((q) => inGame.has(q.id)).map((q) => q.tranche));
  const used = new Set(states.filter((s) => (named ? named.includes(s.tranche) : s.full || kept.has(s.tranche))).map((s) => s.tranche));
  for (const s of states.filter((t) => !named && !t.full && kept.has(t.tranche))) {
    const short = asked.questions
      .filter((q) => q.tranche === s.tranche && (counts[q.id] ?? 0) < RULES.peopleTarget)
      .map((q) => `${q.id} at ${counts[q.id] ?? 0}`);
    console.log(`tranche ${s.tranche} kept: its rounds are in the game (${short.join(", ")})`);
  }
  const ids = new Set(asked.questions.filter((q) => used.has(q.tranche)).map((q) => q.id));
  const included = Object.fromEntries(Object.entries(answers).filter(([id]) => ids.has(id)));
  const people = Object.values(included).reduce((sum, list) => sum + list.length, 0);
  console.log(used.size ? `Survey: tranche ${[...used].join(", ")}, ${people} answer(s) added.` : "Survey: no full tranche, nothing added.");
  for (const s of states.filter((t) => !used.has(t.tranche) && t.answers)) {
    console.log(`  left out: tranche ${s.tranche} (${Math.floor(s.fill * 100)}% full)`);
  }
  return addSurvey(sheet.rows, included);
};

/** With the survey, a held round with enough agreement plays (D147), by the daily update's own rule (D152). */
const releaseHeld = (rows, groupings) => {
  const open = Object.fromEntries(Object.entries(groupings).map(([id, own]) => [id, { ...own, hold: false }]));
  const ready = new Set(buildBoards(rows.filter((r) => groupings[r.id]?.hold), open).boards.filter(canJoin).map((b) => b.id));
  if (ready.size) console.log(`no longer held (enough people agree): ${[...ready].join(", ")}`);
  return Object.fromEntries(Object.entries(groupings).map(([id, own]) => [id, ready.has(id) ? open[id] : own]));
};

const suggest = async (args, sheet, groupings, raw, file) => {
  const items = sheet.rows
    .filter((row) => !args.question || row.id === args.question)
    .map((row) => {
      const counted = raw
        ? (raw.answers[row.id] ?? []).filter((a) => normalizeAnswer(a)).map((spelling) => ({ spelling, people: 1 }))
        : row.answers;
      const open = groupAnswers(counted, groupings[row.id]).filter((a) => a.leftOff === null);
      return { id: row.id, question: row.question, answers: open.map((a) => a.label) };
    });
  const plan = suggestPlan(items);
  console.log(`${SUGGEST_MODEL}: ${plan.calls.length} question(s), at most $${plan.maxDollars.toFixed(4)}.`);
  if (!args.write || !plan.calls.length) {
    if (plan.calls.length) console.log("Nothing sent. Add --write to ask and save.");
    return;
  }
  const result = await runSuggestions(items, groupings, { apiKey: process.env.OPENAI_API_KEY, budgetDollars: args.maxDollars });
  if (result.proposed) fs.writeFileSync(file, `${JSON.stringify(result.groupings, null, 2)}\n`);
  console.log(`${result.proposed} merge(s) proposed. Spent about $${result.dollars.toFixed(4)}.`);
  for (const failure of result.failures) console.log(`  failed ${failure}`);
  if (result.stopped) console.log(`Stopped early: ${result.stopped}.`);
  if (result.proposed) console.log(`Change "proposed" to "approved" or "rejected" in ${file}.`);
  if (result.failures.length || result.stopped) process.exitCode = 1;
};

const importToDatabase = async (args) => {
  const file = path.join(args.dir, "boards.json");
  const boards = JSON.parse(readIf(file, "[]"));
  // No file yet must never read as "every board was dropped".
  if (!Array.isArray(boards) || !boards.length) return console.log(`No boards in ${file}. Nothing to do.`);
  const { boardProblems, importBoards, importDiff, saveRoundRules } = require("@/lib/crowdSourced/server/boards");
  const rules = JSON.parse(readIf(path.join(args.dir, "refresh.json"), "{}"));
  const problems = boardProblems(boards);
  if (problems.length) throw new Error(`Nothing was imported.\n  ${problems.join("\n  ")}`);
  const changes = await importDiff(boards);
  for (const [name, ids] of Object.entries(changes)) console.log(`${name === "removed" ? "switched off" : name}: ${ids.length ? ids.join(", ") : "none"}`);
  const updated = Object.keys(rules).length;
  console.log(updated ? `updated daily from now on: ${updated} question(s)` : "No refresh.json: the daily update keeps the rules it has.");
  if (!args.write) return console.log("Dry run. Add --write to change the database.");
  const done = await importBoards(boards);
  if (updated) await saveRoundRules(rules);
  console.log(`Saved ${done.saved} board(s), switched off ${done.switched_off}.`);
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.import) return importToDatabase(args);
  const sheetPath = path.join(args.dir, "starter-questions.csv");
  const groupingsPath = path.join(args.dir, "groupings.json");
  const boardsPath = path.join(args.dir, "boards.json");
  const proposedPath = path.join(args.dir, "starter-questions.proposed.csv");

  const sheet = readSheet(fs.readFileSync(sheetPath, "utf8"));
  let groupings = parseGroupings(readIf(groupingsPath, ""));
  if (sheet.problems.length) {
    console.log(`Fix these rows in the sheet. Nothing was written.\n  ${sheet.problems.join("\n  ")}`);
    process.exitCode = 1;
    if (!args.status) return;
  }
  if (args.question && !sheet.rows.some((r) => r.id === args.question)) throw new Error(`No question ${args.question}.`);

  // The sheet itself is only read: with --survey, its rows plus the survey's people exist in memory alone.
  const published = JSON.parse(readIf(boardsPath, "[]"));
  const counted = new Set(sheet.rows.filter((r) => r.total !== null).map((r) => r.id));
  if (args.survey) sheet.rows = withSurvey(args, sheet, fs.readFileSync(sheetPath, "utf8"), published);
  const raw = args.raw.length ? readRaw(args, sheet) : null;
  if (raw?.ignored.length) console.log(`Columns ignored: ${raw.ignored.join(", ")}`);
  if (args.suggest) return suggest(args, sheet, groupings, raw, groupingsPath);

  if (raw) {
    const proposal = proposeSheet(sheet, raw.answers, groupings, { source: args.source, collectedOn: args.collectedOn });
    for (const note of proposal.notes) console.log(note);
    const proposed = readSheet(formatCsv(proposal.cells));
    printBoards(buildBoards(proposed.rows.filter((r) => proposal.filled.includes(r.id)), groupings));
    console.log(`\n${proposal.filled.length} row(s) filled.`);
    if (!args.write) console.log("Dry run. Add --write to save the proposed sheet.");
    else if (proposal.filled.length) {
      fs.writeFileSync(proposedPath, formatCsv(proposal.cells));
      console.log(`Saved ${proposedPath}. Check it, then copy its rows into the sheet.`);
    }
    return;
  }

  if (args.survey) groupings = releaseHeld(sheet.rows, groupings);
  const build = buildBoards(sheet.rows, groupings);
  if (args.status) {
    console.log(statusText(build));
  } else {
    printBoards(build, args.question);
    console.log(`\n${statusText(build)}`);
  }
  for (const warning of build.warnings) console.log(warning);
  if (args.status) return;

  // A survey round whose question was deleted (D112) or switched off (D131) in the admin stays in the file unchanged.
  const off = new Set(surveyQuestionsFromSheet(fs.readFileSync(sheetPath, "utf8")).all.filter((q) => !q.ask).map((q) => q.id));
  const { boards, kept } = keepRounds(published, build.boards, sheet.rows.map((r) => r.id), [...off]);
  const [keptOff, deleted] = [kept.filter((id) => off.has(id)), kept.filter((id) => !off.has(id))];
  if (deleted.length) console.log(`kept (question deleted): ${deleted.join(", ")}`);
  if (keptOff.length) console.log(`kept (question off): ${keptOff.join(", ")}`);
  const changes = boardChanges(published, boards);
  for (const [name, ids] of Object.entries(changes)) if (ids.length) console.log(`${name}: ${ids.join(", ")}`);
  const skipped = boards.filter((b) => off.has(b.id)).map((b) => b.id);
  if (skipped.length) console.log(`off in the survey (the game skips it): ${skipped.join(", ")}`);
  if (!args.write) console.log("Dry run. Read every board above, then add --write to publish boards.json.");
  else {
    // Without the export, rounds made from survey answers would vanish, and the next import would switch them off.
    const lost = args.survey ? [] : published.filter((b) => fromSurvey(b) && (changes.removed.includes(b.id) || changes.changed.includes(b.id)));
    if (lost.length) {
      throw new Error(`Nothing was written: ${lost.length} round(s) hold survey answers. Add --survey=data/crowd-sourced/raw/survey-latest.csv.`);
    }
    // With the export, a survey round leaves the game only when Andrew says so (F30).
    const removed = args.survey && !args.allowRemoved ? published.filter((b) => fromSurvey(b) && changes.removed.includes(b.id)) : [];
    if (removed.length) {
      throw new Error(`Nothing was written: ${removed.length} survey round(s) would leave the game: ${removed.map((b) => b.id).join(", ")}. Add --allow-removed if they should.`);
    }
    fs.writeFileSync(boardsPath, serializeBoards(boards));
    if (args.survey) {
      // Rounds in the game and those held back. One with counts typed in the sheet isn't: the server can't see the sheet.
      const inGame = new Set(boards.map((b) => b.id));
      const rows = sheet.rows.filter((r) => r.answers.length && !counted.has(r.id) && !off.has(r.id) && (inGame.has(r.id) || groupings[r.id]?.hold));
      const rules = Object.fromEntries(rows.map((r) => [r.id, roundRule(r, groupings[r.id])]));
      fs.writeFileSync(path.join(args.dir, "refresh.json"), `${JSON.stringify(rules, null, 2)}\n`);
    }
    console.log(`Saved ${boards.length} board(s) to ${boardsPath}.`);
  }
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
