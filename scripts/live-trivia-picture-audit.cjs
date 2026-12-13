#!/usr/bin/env node
/**
 * Live Trivia picture questions checked by sight (docs/admin-simplification-plan.md Phase 11.2). Report only.
 *
 *   npm run live-trivia:picture-audit                      free: counts and the most a full run could cost
 *   npm run live-trivia:picture-audit -- --run             paid: blind answer, then a second look on a mismatch
 *   npm run live-trivia:picture-audit -- --run --limit=10  paid, the first 10 pictures not yet checked
 *   npm run live-trivia:picture-audit -- --report          free: write the picture section of the Phase 11 report
 *
 * Every reply is appended to LEDGER as it arrives, so a stopped run resumes without paying twice. Hard stop: the
 * ledger's total spend plus the calls in flight never pass PICTURE_AUDIT.capDollars ($3). Spend is also written to
 * llm_usage_logs (feature live_answer_audit), one row per run. Prompts carry question data and the picture only.
 * Pictures come from public/ or, for a remote imageUrl, the same https URL players load; each is scaled to fit
 * 1024 x 1024 (SVG rendered) and sent as a data URL.
 */
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { auditItems } = require("@/lib/liveTriviaAnswerAudit");
const {
  BLIND_SCHEMA, CHECK_SCHEMA, PICTURE_AUDIT, blindMatches, blindPrompt, checkPrompt, loadPicture, pictureItems,
  pictureSection, readBlind, readCheck, withPictureSection,
} = require("@/lib/liveTriviaPictureAudit");
const { callJson, claimFor, jsonOf } = require("@/lib/openai/responses.cjs");
const ledger = require("@/lib/openai/ledger.cjs");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "data", "live-trivia", "categories");
const PUBLIC = path.join(ROOT, "public");
const LEDGER = path.join(ROOT, "data", "live-trivia", "picture-audit-2026-12.jsonl");
const REPORT = path.join(ROOT, "docs", "live-trivia-answer-audit-2026-12.md");
const SQUARE = { width: PICTURE_AUDIT.maxSide, height: PICTURE_AUDIT.maxSide };

const parseArgs = (argv) => {
  const args = { run: false, report: false, limit: Infinity, atOnce: 4 };
  for (const raw of argv) {
    const [flag, value = ""] = raw.split("=");
    if (raw === "--run") args.run = true;
    else if (raw === "--report") args.report = true;
    else if (flag === "--limit" && Number.isInteger(Number(value)) && Number(value) > 0) args.limit = Number(value);
    else if (flag === "--at-once" && Number.isInteger(Number(value)) && Number(value) > 0) args.atOnce = Number(value);
    else throw new Error(`Unknown option: ${raw}`);
  }
  if (args.run && args.report) throw new Error("Use --run or --report, not both.");
  return args;
};

const readFiles = () => fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()
  .map((file) => ({ file, json: JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")) }));

const readLedger = () => {
  const lines = fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, "utf8").split("\n").filter(Boolean) : [];
  const state = { blind: new Map(), check: new Map(), unusable: new Map(), spent: 0 };
  for (const line of lines) {
    const row = JSON.parse(line);
    if (row.t === "blind") state.blind.set(row.slug, row);
    else if (row.t === "check") state.check.set(row.slug, row);
    else if (row.t === "unusable") state.unusable.set(row.slug, row.reason);
    else if (row.t === "spend") state.spent += row.dollars;
  }
  return state;
};

const write = (row) => fs.appendFileSync(LEDGER, `${JSON.stringify({ ...row, at: new Date().toISOString() })}\n`);

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const hostQueue = new Map();
const fetchSpaced = async (url) => {
  for (const wait of [10_000, 30_000, 60_000, 0]) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "trivia-picture-check/1.0" }, signal: AbortSignal.timeout(30_000) });
      if (response.status === 429 && wait) {
        const after = Number(response.headers.get("retry-after"));
        await pause(Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 120_000) : wait);
        continue;
      }
      if (!response.ok || !/^image\//.test(response.headers.get("content-type") ?? "")) return null;
      return Buffer.from(await response.arrayBuffer());
    } catch {
      if (!wait) return null;
      await pause(wait);
    }
  }
  return null;
};

const io = {
  readLocal: async (relative) => {
    const file = path.join(PUBLIC, relative);
    if (!file.startsWith(`${PUBLIC}${path.sep}`)) return null;
    return fs.promises.readFile(file).catch(() => null);
  },
  // A generic client name, no contact details (CLAUDE.md privacy rule). Wikimedia refuses requests with no agent.
  // Wikimedia throttles (429) even a browser after a few quick requests: one request per host at a time, spaced, and a
  // 429 waits and tries again. Only a link that still fails after that is reported.
  fetchRemote: (url) => {
    const host = new URL(url).host;
    const turn = (hostQueue.get(host) ?? Promise.resolve()).then(() => fetchSpaced(url));
    hostQueue.set(host, turn.then(() => pause(1500), () => pause(1500)));
    return turn;
  },
  // White behind transparent maps, as players see them on the light card; JPEG keeps photos small.
  toDataUrl: async (bytes, maxSide) => {
    const { data, info } = await sharp(bytes, { density: 144 }).rotate().resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true });
    return { url: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height };
  },
};

const runPaid = async (args, items) => {
  const apiKey = (process.env.OPENAI_API_KEY ?? "").trim().replace(/^"+|"+$/g, "");
  if (!apiKey) throw new Error("OPENAI_API_KEY isn't set.");
  const state = readLedger();
  let committed = state.spent;
  let held = 0;
  const run = { calls: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, dollars: 0 };
  let stopped = false;
  const model = PICTURE_AUDIT.model;

  const ask = async (prompt, image, schema, name) => {
    const claim = claimFor({ model, prompt, maxOutputTokens: PICTURE_AUDIT.maxOutputTokens, images: [image] }).dollars;
    if (committed + held + claim > PICTURE_AUDIT.capDollars) {
      stopped = true;
      return null;
    }
    held += claim;
    try {
      const reply = await callJson({ model, apiKey, prompt, schema, name, maxOutputTokens: PICTURE_AUDIT.maxOutputTokens, timeoutMs: 180_000, images: [image] });
      const u = reply.usage;
      committed += u.dollars;
      Object.assign(run, { calls: run.calls + 1, inputTokens: run.inputTokens + u.inputTokens, outputTokens: run.outputTokens + u.outputTokens,
        reasoningTokens: run.reasoningTokens + u.reasoningTokens, dollars: run.dollars + u.dollars });
      write({ t: "spend", model, name, width: image.width, height: image.height, ...u });
      try { return jsonOf(reply, name); } catch (error) { console.log(`  unusable reply: ${error.message}`); return null; }
    } catch (error) {
      // No usage came back: a timeout may still be billed, so its reservation stays spent.
      if (/network-or-timeout/.test(error.message)) { committed += claim; write({ t: "spend", model, name, dollars: claim, assumed: true }); }
      console.log(`  call failed: ${error.message}`);
      return null;
    } finally {
      held -= claim;
    }
  };

  const todo = items.filter((item) => !state.blind.has(item.slug)
    || (!state.blind.get(item.slug).match && !state.check.has(item.slug))).slice(0, args.limit);
  let done = 0;
  const queue = [...todo];
  await Promise.all(Array.from({ length: args.atOnce }, async () => {
    for (let item = queue.shift(); item && !stopped; item = queue.shift()) {
      const picture = await loadPicture(item.imageUrl, io);
      done++;
      if (!picture.ok) {
        write({ t: "unusable", slug: item.slug, imageUrl: item.imageUrl, reason: picture.reason });
        console.log(`${done}/${todo.length} ${item.slug}: picture ${picture.reason}, not sent.`);
        continue;
      }
      let blind = state.blind.get(item.slug);
      if (!blind) {
        const reply = readBlind(await ask(blindPrompt(item), picture.image, BLIND_SCHEMA, "picture_blind"));
        if (!reply) continue;
        blind = { ...reply, match: blindMatches(item, reply.answer) };
        write({ t: "blind", v: PICTURE_AUDIT.promptVersion, slug: item.slug, ...blind });
        state.blind.set(item.slug, blind);
      }
      if (!blind.match) {
        const check = readCheck(await ask(checkPrompt(item, blind.answer), picture.image, CHECK_SCHEMA, "picture_check"));
        if (check) {
          write({ t: "check", v: PICTURE_AUDIT.promptVersion, slug: item.slug, ...check });
          state.check.set(item.slug, check);
        }
      }
      const check = state.check.get(item.slug);
      console.log(`${done}/${todo.length} ${item.slug}: ${blind.match ? "confirmed" : `"${blind.answer}" vs "${item.answers[0]}", key ${check?.verdict ?? "?"}`}. $${committed.toFixed(3)} spent.`);
    }
  }));

  if (run.calls) {
    const { createClient } = require("@supabase/supabase-js");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    const rows = await ledger.recordUsage(client, { feature: "live_answer_audit", byModel: { [model]: run }, metadata: { phase: "admin-simplification 11.2" } });
    console.log(rows ? "Cost ledger written." : "Cost ledger not written.");
  }
  console.log(`This run: ${run.calls} calls, $${run.dollars.toFixed(3)} (${run.inputTokens} input tokens). Ledger total: $${committed.toFixed(3)} of $${PICTURE_AUDIT.capDollars}.`);
  if (stopped) { console.log(`STOPPED at the $${PICTURE_AUDIT.capDollars} cap.`); process.exitCode = 1; }
};

const report = (items) => {
  const state = readLedger();
  const section = pictureSection(items, state);
  const before = fs.readFileSync(REPORT, "utf8");
  fs.writeFileSync(REPORT, withPictureSection(before, section, new Set(items.map((item) => item.slug))));
  console.log(section.split("\n").filter((line) => line.startsWith("#")).join("\n"));
  console.log(`Written: ${path.relative(ROOT, REPORT)}.`);
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const files = readFiles();
  const items = pictureItems(auditItems(files), files);
  if (args.report) return report(items);
  if (args.run) return runPaid(args, items);

  const state = readLedger();
  const todo = items.filter((item) => !state.blind.has(item.slug));
  // Each blind call at its largest picture, plus a second look for every one (the most a run could reserve).
  const ceiling = todo.reduce((sum, item) => sum
    + claimFor({ model: PICTURE_AUDIT.model, prompt: blindPrompt(item), maxOutputTokens: PICTURE_AUDIT.maxOutputTokens, images: [SQUARE] }).dollars
    + claimFor({ model: PICTURE_AUDIT.model, prompt: checkPrompt(item, "x".repeat(60)), maxOutputTokens: PICTURE_AUDIT.maxOutputTokens, images: [SQUARE] }).dollars, 0);
  const local = items.filter((item) => item.imageUrl.startsWith("/")).length;
  console.log(`${items.length} picture questions (${local} files under public/, ${items.length - local} remote); ${state.blind.size} answered blind, ${state.check.size} second looks.`);
  console.log(`${todo.length} left; the most they could reserve is $${ceiling.toFixed(2)} (real spend is far lower; hard stop $${PICTURE_AUDIT.capDollars}).`);
  console.log(`Ledger so far: $${state.spent.toFixed(3)}. Nothing sent. Add --run to check, --report to write the report.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
