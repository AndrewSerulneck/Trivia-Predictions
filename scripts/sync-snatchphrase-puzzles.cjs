#!/usr/bin/env node
// Syncs the Snatchphrase puzzle bank from the PRIVATE writer repo's JSON (docs/snatchphrase-plan.md Phase 1; run in
// Phase 7). This repo is public: real puzzles never live here.
//   npm run snatchphrase:sync -- --file ../hightop-question-writer/snatchphrase/puzzles.json --dry-run
//   npm run snatchphrase:sync -- --file ../hightop-question-writer/snatchphrase/puzzles.json
//
// * Validates first (lib/snatchphrasePuzzleRules.ts); any error → nothing is written.
// * Refuses any row marked "fixture" and any file inside this repo (tests/fixtures is made-up test data).
// * Upserts by slug. NEVER deletes: a puzzle missing from the file is left as it is; `"status": "retired"` retires it.
// * --dry-run prints what would change. Without database credentials it checks the file only.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (from .env.local via the npm script) to read or write.
const path = require("node:path");
const { validateFile } = require("./validate-snatchphrase-puzzles.cjs");
const { SNATCHPHRASE_BANK_COLUMNS, planSnatchphraseSync } = require("@/lib/snatchphrasePuzzleRules");

const REPO_ROOT = path.resolve(__dirname, "..");
const PAGE = 1000;
const CHUNK = 200;

const argValue = (name) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1] ?? null;
};

/** Why a file can't be synced, or null. Real content comes only from outside this public repo, never from fixtures. */
const refusal = (file, puzzles) => {
  const relative = path.relative(REPO_ROOT, file);
  if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
    return `${file} is inside this public repo; real puzzles live only in the private writer repo`;
  }
  const fixtures = puzzles.filter((p) => p.fixture).map((p) => p.slug);
  if (fixtures.length > 0) return `refusing fixture rows: ${fixtures.slice(0, 5).join(", ")}${fixtures.length > 5 ? " …" : ""}`;
  return null;
};

module.exports = { refusal };

const readBank = async (supabase) => {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("snatchphrase_bank")
      .select(["slug", ...SNATCHPHRASE_BANK_COLUMNS].join(", "))
      .order("slug")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`reading snatchphrase_bank: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
};

const main = async () => {
  const fileArg = argValue("--file");
  const dryRun = process.argv.includes("--dry-run");
  if (!fileArg) {
    console.error("usage: snatchphrase:sync -- --file <private writer repo>/snatchphrase/puzzles.json [--dry-run]");
    process.exit(2);
  }
  const file = path.resolve(fileArg);
  const { errors, puzzles } = validateFile(file);
  if (errors.length > 0) {
    for (const error of errors) console.error(`✗ ${error}`);
    console.error(`${errors.length} error(s). Nothing synced.`);
    process.exit(1);
  }
  const refused = refusal(file, puzzles);
  if (refused) {
    console.error(`✗ ${refused}. Nothing synced.`);
    process.exit(1);
  }

  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const active = puzzles.filter((p) => p.status === "active").length;
  console.log(`File: ${puzzles.length} valid puzzle(s), ${active} active, ${puzzles.length - active} retired.`);
  if (!url || !key) {
    if (dryRun) {
      console.log("No database credentials: checked the file only.");
      return;
    }
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Nothing synced.");
    process.exit(1);
  }

  const { createClient } = require("@supabase/supabase-js");
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { upserts, counts, refused: clash } = planSnatchphraseSync(await readBank(supabase), puzzles);
  if (clash) {
    console.error(`✗ ${clash}. Nothing synced.`);
    process.exit(1);
  }
  const summary = `added ${counts.added}, changed ${counts.changed}, retired ${counts.retired}, unchanged ${counts.unchanged}, in the bank but not the file (left alone) ${counts.notInFile}`;
  if (dryRun) {
    console.log(`Dry run — would upsert ${upserts.length}: ${summary}.`);
    return;
  }
  const now = new Date().toISOString();
  for (let i = 0; i < upserts.length; i += CHUNK) {
    const chunk = upserts.slice(i, i + CHUNK).map((row) => ({ ...row, updated_at: now }));
    const { error } = await supabase.from("snatchphrase_bank").upsert(chunk, { onConflict: "slug" });
    if (error) throw new Error(`upserting rows ${i + 1}–${i + chunk.length}: ${error.message}`);
  }
  console.log(`Synced ${upserts.length}: ${summary}.`);
};

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}
