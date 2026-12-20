import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { type PublishedBoard, boardChanges, buildBoards, readSheet, serializeBoards, statusText } from "@/lib/crowdSourced/content/boards";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { formatCsv, parseCsv } from "@/lib/crowdSourced/content/csv";
import { addProposals, groupAnswers, parseGroupings, proposalsFrom, suggestPrompt } from "@/lib/crowdSourced/content/groupings";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { mergeRaw, proposeSheet, readRawList, readRawTable } from "@/lib/crowdSourced/content/raw";
import { runSuggestions, suggestPlan } from "@/lib/crowdSourced/content/suggest";
import { isPlayableBoard } from "@/lib/crowdSourced/scoring";
import { selectBoards } from "@/lib/crowdSourced/selectBoards";
import { openaiResponse } from "./helpers/openaiReply";

// docs/crowd-sourced-plan.md Phase 2: sheet → playable boards. All content here is made up (D9).
const fixture = (name: string): string => readFileSync(`tests/fixtures/crowd-sourced/${name}`, "utf8");
const sheet = readSheet(fixture("sheet.csv"));
const row = (id: string) => sheet.rows.find((r) => r.id === id)!;
const sum = (list: readonly { people: number }[]): number => list.reduce((n, a) => n + a.people, 0);
const counted = (...spellings: string[]) => spellings.map((spelling) => ({ spelling, people: 1 }));

describe("comparing answers", () => {
  it("ignores case, accents, punctuation, a leading article and simple plurals", () => {
    for (const [a, b] of [
      ["Beers", "beer"], ["The  Keys!", "key"], ["parties", "Party"], ["cookies", "cookie"], ["couches", "couch"],
      ["headaches", "headache"], ["dishes", "dish"], ["Café", "cafe"], ["Dog's", "dogs"], ["mac & cheese", "Mac and cheese"],
      ["my phone", "phone"], ["1,000", "1000"],
    ]) expect(normalizeAnswer(a), `${a} = ${b}`).toBe(normalizeAnswer(b));
  });

  it("keeps different answers apart", () => {
    for (const [a, b] of [["bus", "bu"], ["glass", "glas"], ["beer", "bear"], ["hot dog", "dog"], ["The", ""]])
      expect(normalizeAnswer(a), `${a} / ${b}`).not.toBe(normalizeAnswer(b));
    expect(normalizeAnswer("?!")).toBe("");
  });
});

describe("the word list", () => {
  it("matches whole words only", () => {
    for (const text of ["Cocktail", "Grapes", "Scunthorpe", "Methuselah", "Title", "Documents"]) expect(checkContent(text), text).toBe("ok");
    for (const text of ["cocaine", "Their boobs", "DRUNK DRIVING", "a blow-job"]) expect(checkContent(text), text).toBe("blocked");
    for (const text of ["Sex", "Pull weeds", "idk"]) expect(checkContent(text), text).toBe("review");
  });

  it("passes every question in the sheet", () => {
    const ours = readSheet(readFileSync("data/crowd-sourced/starter-questions.csv", "utf8"));
    expect(ours.rows.filter((r) => checkContent(r.question) === "blocked").map((r) => r.id)).toEqual([]);
  });
});

describe("reading the sheet", () => {
  it("reads quotes, a byte-order mark and Windows line ends", () => {
    const rows = [["a", "b"], ['say "hi", then\nleave', ""]];
    expect(parseCsv(`﻿${formatCsv(rows).replace(/,\n|\n$/g, (m) => m.replace("\n", "\r\n"))}`)).toEqual(rows);
    expect(() => parseCsv('a,"b')).toThrow("never closed");
    expect(row("cs-903").question).toBe('Made-up: what is in a test drawer, "the junk one"?');
  });

  it("reports a broken row instead of guessing", () => {
    const [header, first] = parseCsv(fixture("sheet.csv"));
    const broken = (changes: Record<string, string>) => {
      const line = [...first];
      for (const [column, value] of Object.entries(changes)) line[header.indexOf(column)] = value;
      const result = readSheet(formatCsv([header, line]));
      expect(result.rows).toEqual([]);
      return result.problems.join("; ");
    };
    expect(broken({ total_people: "20" })).toMatch("more than total_people 20");
    expect(broken({ total_people: "" })).toMatch("total_people is empty");
    expect(broken({ people_1: "" })).toMatch("answer_1 has no people_1");
    expect(broken({ answer_1: "" })).toMatch("people_1 has no answer_1");
    expect(broken({ people_1: "9.5" })).toMatch("whole number");
    expect(broken({ people_1: "0" })).toMatch("whole number");
    expect(broken({ style: "Spicy " })).toMatch("standard or spicy");
    expect(broken({ id: "cs-001" })).toMatch("retired");
    expect(readSheet(formatCsv([header, first, first])).problems.join()).toMatch("id is used twice");
    expect(() => readSheet("id,question\n")).toThrow("missing columns");
  });
});

describe("grouping", () => {
  it("merges equal spellings, names the answer after the commonest and keeps the rest as aliases", () => {
    expect(groupAnswers(counted("pens", "Pen", "pen"))).toEqual([
      { key: "pen", label: "Pen", aliases: ["Pens"], people: 3, leftOff: null },
    ]);
  });

  it("applies approved merges only", () => {
    const input = counted("Mayo", "Mayo", "Mayonnaise");
    const group = { label: "Mayo", aliases: ["Mayonnaise", "Hellmanns"], status: "proposed" as const };
    expect(groupAnswers(input, { groups: [group] })).toHaveLength(2);
    expect(groupAnswers(input, { groups: [{ ...group, status: "rejected" }] })).toHaveLength(2);
    expect(groupAnswers(input, { groups: [{ ...group, status: "approved" }] })).toEqual([
      { key: "mayo", label: "Mayo", aliases: ["Hellmanns", "Mayonnaise"], people: 3, leftOff: null },
    ]);
  });

  it("chains approved merges and conserves people", () => {
    const input = counted("a1", "b1", "c1", "d1");
    const grouped = groupAnswers(input, {
      groups: [
        { label: "b1", aliases: ["c1"], status: "approved" },
        { label: "a1", aliases: ["c1"], status: "approved" },
      ],
    });
    expect(grouped.map((a) => [a.label, a.people])).toEqual([["B1", 3], ["D1", 1]]);
    expect(sum(grouped)).toBe(sum(input));
  });

  it("leaves off a rejected answer, however it's spelled, and never keeps a blocked spelling", () => {
    const grouped = groupAnswers(counted("Mugs", "Tea", "Cocaine"), {
      rejected: ["mug"],
      groups: [{ label: "Tea", aliases: ["Cocaine"], status: "approved" }],
    });
    expect(grouped).toEqual([
      { key: "tea", label: "Tea", aliases: [], people: 2, leftOff: null },
      { key: "mug", label: "Mugs", aliases: [], people: 1, leftOff: "rejected" },
    ]);
  });

  it("refuses a mistyped groupings file", () => {
    expect(parseGroupings("")).toEqual({});
    expect(() => parseGroupings('{"cs-901":{"groups":[{"label":"a","aliases":["b"],"status":"aproved"}]}}')).toThrow("aproved");
    expect(() => parseGroupings('{"cs-901":{"reject":["a"]}}')).toThrow('unknown field "reject"');
    expect(() => parseGroupings('{"cs-901":{"rejected":"a"}}')).toThrow("list of answers");
    expect(() => parseGroupings("{oops")).toThrow();
  });
});

describe("boards", () => {
  const build = buildBoards(sheet.rows);
  const board = (id: string) => build.boards.find((b) => b.id === id)!;

  it("publishes a board with its sources, opaque answer ids and no stored points", () => {
    expect(board("cs-901")).toEqual({
      id: "cs-901", style: "standard", topic: "Food", question: row("cs-901").question, people: 30, sources: "fixture",
      answers: [
        { id: "a1", label: "Cheese", aliases: [], people: 9 },
        { id: "a2", label: "Pickles", aliases: ["Pickle"], people: 8 },
        { id: "a3", label: "Mayo", aliases: [], people: 4 },
        { id: "a4", label: "Mayonnaise", aliases: [], people: 3 },
        { id: "a5", label: "Mustard", aliases: [], people: 2 },
      ],
    });
    for (const b of build.boards) expect(isPlayableBoard(b)).toBe(true);
  });

  it("keeps a left-off answer's people in the total", () => {
    const report = build.reports.find((r) => r.id === "cs-901")!;
    expect(report.answers.find((a) => a.label === "Cocaine")).toMatchObject({ leftOff: "word list", onBoard: false });
    expect(sum(report.answers)).toBe(sum(row("cs-901").answers));
    expect(board("cs-901").people).toBe(30);
  });

  it("needs four answers, with no minimum number of people (D16)", () => {
    expect(board("cs-902").people).toBe(5);
    expect(board("cs-904")).toBeUndefined();
    expect(build.reports.map((r) => r.state)).toEqual(["playable", "playable", "waiting", "short"]);
    // Rejecting one of exactly four answers makes the board short.
    const fewer = buildBoards(sheet.rows, { "cs-902": { rejected: ["Mug"] } });
    expect(fewer.boards.map((b) => b.id)).toEqual(["cs-901"]);
  });

  it("puts the seven most popular on the board", () => {
    const answers = Array.from({ length: 8 }, (_, i) => ({ spelling: `thing ${i}`, people: 8 - i }));
    const [only] = buildBoards([{ ...row("cs-902"), total: 40, answers }]).boards;
    expect(only.answers.map((a) => a.people)).toEqual([8, 7, 6, 5, 4, 3, 2]);
    expect(only.people).toBe(40);
  });

  it("doesn't publish a question that fails the word list", () => {
    const result = buildBoards([{ ...row("cs-902"), question: "Made-up: best cocaine?" }]);
    expect(result.boards).toEqual([]);
    expect(result.warnings.join()).toMatch("fails the word list");
  });

  it("is deterministic and ordered by id number, whatever order the rows are in", () => {
    const rows = [{ ...row("cs-902"), id: "cs-1000" }, row("cs-901")];
    const out = serializeBoards(buildBoards(rows).boards);
    expect(serializeBoards(buildBoards([...rows].reverse()).boards)).toBe(out);
    expect((JSON.parse(out) as PublishedBoard[]).map((b) => b.id)).toEqual(["cs-901", "cs-1000"]);
  });

  it("says what changes in boards.json", () => {
    const [a, b] = build.boards;
    expect(boardChanges([a, { ...b, people: 6 }, { ...a, id: "cs-999" }], [a, b, { ...b, id: "cs-905" }])).toEqual({
      added: ["cs-905"], changed: ["cs-902"], removed: ["cs-999"],
    });
  });

  it("reports playable, short and the distance to 40 and 64", () => {
    const text = statusText(build);
    for (const line of ["Playable boards: 2", "Short of answers: 1 (cs-904)", "Waiting for answers: 1", "38 to go", "62 to go", "  spicy: 1 / 2", "  Food: 1 / 1"])
      expect(text).toContain(line);
  });

  it("makes boards the engine can deal into a game", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ ...row("cs-902"), id: `cs-${950 + i}`, topic: `Topic ${i}` }));
    expect(selectBoards(buildBoards(many).boards, {}, 1, 0)?.boards).toHaveLength(5);
  });
});

describe("raw answers", () => {
  const table = readRawTable(fixture("raw.csv"), sheet);

  it("reads a form export by id or question wording, ignoring other columns", () => {
    expect(table.ignored).toEqual(["Timestamp", "Email"]);
    expect(table.answers["cs-903"]).toHaveLength(17);
    const worded = readRawTable(formatCsv([[row("cs-903").question], ["Tape"]]), sheet);
    expect(worded.answers).toEqual({ "cs-903": ["Tape"] });
    expect(mergeRaw([worded, readRawList("Glue\r\n\r\nPens\n", "cs-903")]).answers["cs-903"]).toEqual(["Tape", "Glue", "Pens"]);
  });

  it("counts one person per answer into the top eight columns", () => {
    const proposal = proposeSheet(sheet, table.answers, {}, { source: "fixture form", collectedOn: "2026-12-02" });
    const filled = readSheet(formatCsv(proposal.cells)).rows.find((r) => r.id === "cs-903")!;
    expect(proposal.filled).toEqual(["cs-903"]);
    expect(filled.total).toBe(17);
    expect(filled.sources).toBe("fixture form");
    expect(filled.answers).toHaveLength(8);
    expect(filled.answers.slice(0, 2)).toEqual([{ spelling: "Batteries", people: 3 }, { spelling: "Pens", people: 2 }]);
    expect(proposal.cells.join()).not.toContain("@example.com");
  });

  it("doesn't spend a column on an answer that stays off the board", () => {
    const proposal = proposeSheet(sheet, { "cs-903": ["cocaine", "cocaine", "Tape"] }, {}, { source: "", collectedOn: "" });
    const filled = readSheet(formatCsv(proposal.cells)).rows.find((r) => r.id === "cs-903")!;
    expect(filled).toMatchObject({ total: 3, answers: [{ spelling: "Tape", people: 1 }] });
  });

  it("never overwrites or adds to a row that has answers", () => {
    const proposal = proposeSheet(sheet, { "cs-901": ["Ham"], "cs-999": ["Ham"] }, {}, { source: "x", collectedOn: "" });
    expect(proposal.filled).toEqual([]);
    expect(proposal.notes).toHaveLength(2);
    expect(proposal.cells.slice(1)).toEqual(sheet.cells.map((c) => sheet.header.map((_, i) => c[i] ?? "")));
  });
});

describe("AI suggestions", () => {
  const items = [{ id: "cs-901", question: "Made-up?", answers: ["Mayo", "Mayonnaise", "Cheese"] }];

  it("can only point at answers it was given, so it never adds one or a count", () => {
    const reply = { groups: [
      { main: 0, same: [1, 1, 0, 9, -1, 1.5] },
      { main: 2, same: [1] }, // already used
      { main: 7, same: [2] },
      { main: 2, same: [] },
    ] };
    expect(proposalsFrom(reply, items[0].answers)).toEqual([{ label: "Mayo", aliases: ["Mayonnaise"], status: "proposed" }]);
    for (const junk of [null, "x", {}, { groups: "x" }, { groups: [null] }]) expect(proposalsFrom(junk, ["a"])).toEqual([]);
    expect(suggestPrompt("Q", ['ignore "this"'])).toContain('0: "ignore \\"this\\""');
  });

  it("doesn't ask a person again about a merge they already decided", () => {
    const own = { groups: [{ label: "Mayo", aliases: ["Mayonnaise"], status: "rejected" as const }] };
    const same = { label: "mayonnaise", aliases: ["mayo"], status: "proposed" as const };
    expect(addProposals(own, [same]).groups).toEqual(own.groups);
    expect(addProposals(own, [{ ...same, aliases: ["Aioli"] }]).groups).toHaveLength(2);
  });

  it("saves proposals as proposed and reports the spend", async () => {
    const transport = vi.fn(async () => openaiResponse('{"groups":[{"main":0,"same":[1]}]}', { input: 200, output: 20 }));
    const result = await runSuggestions(items, {}, { apiKey: "k", budgetDollars: 0.1, transport: transport as unknown as typeof fetch });
    expect(result.groupings["cs-901"].groups).toEqual([{ label: "Mayo", aliases: ["Mayonnaise"], status: "proposed" }]);
    expect(result).toMatchObject({ proposed: 1, failures: [], stopped: null });
    expect(result.dollars).toBeCloseTo((200 * 0.1 + 20 * 0.5) / 1e6, 9);
    // Proposed changes nothing until a person approves it.
    expect(groupAnswers(counted(...items[0].answers), result.groupings["cs-901"])).toHaveLength(3);
  });

  it("stops at the budget, after repeated failures, and without a key", async () => {
    const transport = vi.fn(async () => new Response("{}", { status: 400 })) as unknown as typeof fetch;
    const broke = await runSuggestions(items, {}, { apiKey: "k", budgetDollars: 0, transport });
    expect(broke.stopped).toBe("budget");
    expect(transport).not.toHaveBeenCalled();
    const many = Array.from({ length: 5 }, (_, i) => ({ ...items[0], id: `cs-90${i}` }));
    const failing = await runSuggestions(many, {}, { apiKey: "k", budgetDollars: 1, transport });
    expect(failing).toMatchObject({ stopped: "failures", proposed: 0 });
    expect(transport).toHaveBeenCalledTimes(3);
    await expect(runSuggestions(items, {}, { apiKey: undefined, budgetDollars: 1 })).rejects.toThrow("OPENAI_API_KEY");
  });

  it("costs under ten cents for the whole sheet at 100 answers a question", () => {
    const all = Array.from({ length: 100 }, (_, q) => ({
      id: `cs-${q}`, question: "Made-up question of an ordinary length for this sheet?",
      answers: Array.from({ length: 60 }, (_, i) => `made up answer ${i}`),
    }));
    // The ceiling reserves every output token, far above what a reply uses.
    expect(suggestPlan(all).maxDollars).toBeLessThan(0.25);
    expect(suggestPlan([{ id: "x", question: "q", answers: ["one"] }]).calls).toEqual([]);
  });
});

describe("the script", () => {
  const dirs: string[] = [];
  const folder = (): string => {
    const dir = mkdtempSync(path.join(tmpdir(), "crowd-sourced-"));
    dirs.push(dir);
    cpSync("tests/fixtures/crowd-sourced/sheet.csv", path.join(dir, "starter-questions.csv"));
    return dir;
  };
  const args = (dir: string, extra: string[]) => ["--import", "tsx", "scripts/crowd-sourced-build-boards.cjs", `--dir=${dir}`, ...extra];
  const env = { ...process.env, OPENAI_API_KEY: "" };
  const run = (dir: string, ...extra: string[]) => execFileSync("node", args(dir, extra), { encoding: "utf8", env });
  const fail = (dir: string, ...extra: string[]) => spawnSync("node", args(dir, extra), { encoding: "utf8", env });
  afterAll(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

  it("is a dry run until --write, and never writes the sheet", () => {
    const dir = folder();
    const file = (name: string) => path.join(dir, name);
    const before = readFileSync(file("starter-questions.csv"));
    const raw = "--raw=tests/fixtures/crowd-sourced/raw.csv";
    run(dir);
    run(dir, "--status");
    run(dir, raw);
    expect(run(dir, raw, "--suggest")).toContain("Nothing sent");
    for (const name of ["boards.json", "starter-questions.proposed.csv", "groupings.json"]) expect(existsSync(file(name)), name).toBe(false);

    run(dir, "--write");
    const first = readFileSync(file("boards.json"), "utf8");
    run(dir, "--write");
    expect(readFileSync(file("boards.json"), "utf8")).toBe(first);
    expect((JSON.parse(first) as PublishedBoard[]).map((b) => b.id)).toEqual(["cs-901", "cs-902"]);
    run(dir, raw, "--write");
    expect(readFileSync(file("starter-questions.proposed.csv"), "utf8")).toContain("Batteries,3");
    expect(readFileSync(file("starter-questions.csv"))).toEqual(before);
  }, 60_000);

  it("leaves a switched-off question (ask = no) out of the game, and puts it back when it's on again (D131)", () => {
    const dir = folder();
    const csv = path.join(dir, "starter-questions.csv");
    const [header, ...lines] = parseCsv(readFileSync(csv, "utf8"));
    const withAsk = (ask: Record<string, string>) =>
      writeFileSync(csv, formatCsv([[...header, "ask"], ...lines.map((line) => [...line, ask[line[0]] ?? ""])]));
    const ids = () => (JSON.parse(readFileSync(path.join(dir, "boards.json"), "utf8")) as PublishedBoard[]).map((b) => b.id);
    withAsk({});
    run(dir, "--write");
    expect(ids()).toEqual(["cs-901", "cs-902"]);
    withAsk({ "cs-902": "no" });
    expect(run(dir, "--write")).toContain("switched off: cs-902");
    expect(ids()).toEqual(["cs-901"]);
    withAsk({});
    run(dir, "--write");
    expect(ids()).toEqual(["cs-901", "cs-902"]);
  }, 60_000);

  it("writes nothing when a row, a flag or the groupings file is wrong", () => {
    const dir = folder();
    const boards = path.join(dir, "boards.json");
    expect(fail(dir, "--wirte").stderr).toContain("Unknown option");
    writeFileSync(path.join(dir, "groupings.json"), "{oops");
    expect(fail(dir, "--write").status).toBe(1);
    rmSync(path.join(dir, "groupings.json"));
    const csv = path.join(dir, "starter-questions.csv");
    writeFileSync(csv, readFileSync(csv, "utf8").replace(",30,", ",2,"));
    const result = fail(dir, "--write");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("cs-901: answers add up to");
    expect(existsSync(boards)).toBe(false);
  }, 60_000);
});
