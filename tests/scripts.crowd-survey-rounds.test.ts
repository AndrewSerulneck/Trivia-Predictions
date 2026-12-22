import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { type PublishedBoard, SHEET_COLUMNS, buildBoards, readSheet } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { addSurvey, keepRounds, rawFromGroups, surveyCsv } from "@/lib/crowdSourced/content/survey";
import { answersPerDay } from "@/lib/crowdSourced/survey/progress";

// Survey answers → rounds (docs/crowd-sourced-plan.md §13, S4 steps 3 and 5). All content here is made up (D9).
const COLUMNS = [...SHEET_COLUMNS, "tranche", "ask"];
const sheetRow = (id: string, tranche: number, more: Record<string, string> = {}): string[] => {
  const row: Record<string, string> = {
    id, style: "standard", topic: "Food", question: `Made-up question ${id}?`, tranche: String(tranche), ...more,
  };
  return COLUMNS.map((c) => row[c] ?? "");
};
/** cs-901 has answers typed in the sheet; cs-902 has none; cs-903 is in a later tranche. */
const SHEET = formatCsv([
  COLUMNS,
  sheetRow("cs-901", 1, { total_people: "10", sources: "asked at a bar", answer_1: "Cheese", people_1: "4", answer_2: "Ham", people_2: "3" }),
  sheetRow("cs-902", 1),
  sheetRow("cs-903", 2),
]);

/** `people` of them: 40% Cheese, then Mayo, Egg, Salt and the rest Oil; one flagged. */
const grouped = (people: number) => {
  const cheese = Math.floor(people * 0.4);
  const rest = people - cheese - 3;
  return { flagged: 1, answers: [["cheese", cheese], ["Mayo", 1], ["Egg", 1], ["Salt", 1], ["Oil", rest - 1]] as [string, number][] };
};
const total = (list: readonly { people: number }[]): number => list.reduce((n, a) => n + a.people, 0);

describe("adding the survey to the sheet", () => {
  const rows = readSheet(SHEET).rows;
  const added = addSurvey(rows, rawFromGroups({ "cs-901": grouped(20), "cs-902": grouped(20) }));
  const { boards, reports } = buildBoards(added);
  const board = (id: string): PublishedBoard => boards.find((b) => b.id === id)!;

  it("adds both counts, merging the same answer, and conserves every person", () => {
    expect(board("cs-901").people).toBe(30);
    expect(board("cs-901").answers.find((a) => a.label.toLowerCase() === "cheese")!.people).toBe(4 + 8);
    expect(board("cs-901").sources).toBe("asked at a bar; survey page");
    expect(board("cs-902")).toMatchObject({ people: 20, sources: "survey page" });
    // Everyone who typed an answer is in one answer; the flagged person only in the total.
    expect(total(reports.find((r) => r.id === "cs-902")!.answers)).toBe(19);
    expect(total(reports.find((r) => r.id === "cs-901")!.answers)).toBe(4 + 3 + 19);
    expect(JSON.stringify(boards)).not.toContain('"?"');
  });

  it("leaves a row with no survey answers, and the rows it was given, alone", () => {
    expect(added.find((r) => r.id === "cs-903")).toEqual(rows.find((r) => r.id === "cs-903"));
    expect(rows.find((r) => r.id === "cs-901")).toMatchObject({ total: 10, sources: "asked at a bar" });
  });

  it("paces on the days there have been, at most the last week", () => {
    const day = 24 * 60 * 60 * 1000;
    expect(answersPerDay({ recent: 70, firstAtMs: 0, nowMs: 30 * day })).toBe(10);
    expect(answersPerDay({ recent: 70, firstAtMs: 0, nowMs: 2 * day })).toBe(35);
    expect(answersPerDay({ recent: 70, firstAtMs: 0, nowMs: day / 24 })).toBe(70);
    expect(answersPerDay({ recent: 0, firstAtMs: null, nowMs: day })).toBe(0);
  });
});

describe("the script with --survey", () => {
  const dirs: string[] = [];
  const folder = (groups: Record<string, ReturnType<typeof grouped>>) => {
    const dir = mkdtempSync(path.join(tmpdir(), "crowd-survey-"));
    dirs.push(dir);
    writeFileSync(path.join(dir, "starter-questions.csv"), SHEET);
    writeFileSync(path.join(dir, "survey.csv"), surveyCsv(rawFromGroups(groups)));
    return dir;
  };
  const script = (dir: string, extra: string[]) => ["--import", "tsx", "scripts/crowd-sourced-build-boards.cjs", `--dir=${dir}`, ...extra];
  const env = { ...process.env, OPENAI_API_KEY: "" };
  const run = (dir: string, ...extra: string[]) => execFileSync("node", script(dir, extra), { encoding: "utf8", env });
  const fail = (dir: string, ...extra: string[]) => spawnSync("node", script(dir, extra), { encoding: "utf8", env });
  const survey = (dir: string) => `--survey=${path.join(dir, "survey.csv")}`;
  const published = (dir: string) => JSON.parse(readFileSync(path.join(dir, "boards.json"), "utf8")) as PublishedBoard[];
  afterAll(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

  it("publishes a full tranche only, the same every time, and never writes the sheet", () => {
    // Tranche 1 is full (both questions at 100); tranche 2 has a few answers, enough to look like a round.
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100), "cs-903": grouped(8) });
    const out = run(dir, survey(dir), "--write");
    expect(out).toContain("Survey: tranche 1, 200 answer(s) added.");
    expect(out).toContain("left out: tranche 2 (8% full)");
    const first = readFileSync(path.join(dir, "boards.json"), "utf8");
    expect(published(dir).map((b) => [b.id, b.people])).toEqual([["cs-901", 110], ["cs-902", 100]]);
    run(dir, survey(dir), "--write");
    expect(readFileSync(path.join(dir, "boards.json"), "utf8")).toBe(first);
    expect(readFileSync(path.join(dir, "starter-questions.csv"), "utf8")).toBe(SHEET);
    expect(existsSync(path.join(dir, "starter-questions.proposed.csv"))).toBe(false);
  }, 60_000);

  it("takes a tranche before it is full only when named", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(99), "cs-903": grouped(8) });
    expect(run(dir, survey(dir), "--status")).toContain("Survey: no full tranche, nothing added.");
    run(dir, survey(dir), "--tranches=2", "--write");
    // Only tranche 2's survey answers: cs-901's two typed answers don't make a round by themselves.
    expect(published(dir).map((b) => [b.id, b.people])).toEqual([["cs-903", 8]]);
    expect(fail(dir, survey(dir), "--tranches=7").stderr).toContain("No tranche 7");
    expect(fail(dir, "--tranches=1").stderr).toContain("--tranches is a list");
    expect(fail(dir, survey(dir), "--raw=x.csv").stderr).toContain("can't be used together");
    expect(run(dir, survey(dir), "--tranches=1", "--suggest")).toContain("Nothing sent");
  }, 60_000);

  it("won't throw away survey rounds because the export was left off", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100) });
    run(dir, survey(dir), "--write");
    const before = readFileSync(path.join(dir, "boards.json"), "utf8");
    const result = fail(dir, "--write");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("hold survey answers");
    expect(readFileSync(path.join(dir, "boards.json"), "utf8")).toBe(before);
    // A dry run still shows what would go.
    expect(run(dir)).toContain("removed: cs-901, cs-902");
  }, 60_000);

  it("keeps a tranche in the game after a drop takes a question below 100 (F30)", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100), "cs-903": grouped(8) });
    run(dir, survey(dir), "--write");
    // Andrew drops spammers: cs-902 falls to 98, so tranche 1 is no longer full.
    writeFileSync(path.join(dir, "survey.csv"), surveyCsv(rawFromGroups({ "cs-901": grouped(100), "cs-902": grouped(98), "cs-903": grouped(8) })));
    const out = run(dir, survey(dir), "--write");
    expect(out).toContain("tranche 1 kept: its rounds are in the game (cs-902 at 98)");
    expect(out).toContain("Survey: tranche 1, 198 answer(s) added.");
    expect(out).toContain("left out: tranche 2 (8% full)");
    expect(published(dir).map((b) => [b.id, b.people])).toEqual([["cs-901", 110], ["cs-902", 98]]);
  }, 60_000);

  it("never removes a survey round on --write without --allow-removed", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100), "cs-903": grouped(8) });
    run(dir, survey(dir), "--write");
    const before = readFileSync(path.join(dir, "boards.json"), "utf8");
    // Naming tranche 2 only would take tranche 1's rounds out.
    const result = fail(dir, survey(dir), "--tranches=2", "--write");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("2 survey round(s) would leave the game: cs-901, cs-902");
    expect(readFileSync(path.join(dir, "boards.json"), "utf8")).toBe(before);
    run(dir, survey(dir), "--tranches=2", "--write", "--allow-removed");
    expect(published(dir).map((b) => b.id)).toEqual(["cs-903"]);
    expect(fail(dir, "--allow-removed").stderr).toContain("--allow-removed goes with --survey");
  }, 60_000);

  it("keeps a round whose question was deleted in the admin, unchanged (D112, CR1.3)", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100) });
    run(dir, survey(dir), "--write");
    const round = published(dir).find((b) => b.id === "cs-902");
    // Deleted in the admin: its answers go with it, and survey-pull removes its row from the sheet.
    writeFileSync(path.join(dir, "starter-questions.csv"), formatCsv([COLUMNS, sheetRow("cs-901", 1, { total_people: "10", sources: "asked at a bar", answer_1: "Cheese", people_1: "4", answer_2: "Ham", people_2: "3" }), sheetRow("cs-903", 2)]));
    writeFileSync(path.join(dir, "survey.csv"), surveyCsv(rawFromGroups({ "cs-901": grouped(100) })));
    const out = run(dir, survey(dir), "--write");
    expect(out).toContain("kept (question deleted): cs-902");
    expect(out).not.toContain("removed: cs-902");
    expect(published(dir).map((b) => b.id)).toEqual(["cs-901", "cs-902"]);
    expect(published(dir).find((b) => b.id === "cs-902")).toEqual(round);
  }, 60_000);

  it("keeps a round whose question was switched off in the admin, unchanged (D131)", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100) });
    run(dir, survey(dir), "--write");
    const round = published(dir).find((b) => b.id === "cs-902");
    writeFileSync(path.join(dir, "starter-questions.csv"), SHEET.replace(/^(cs-902,.*)$/m, (line) => `${line}no`));
    const out = run(dir, survey(dir), "--write");
    expect(out).toContain("kept (question off): cs-902");
    expect(out).not.toContain("removed: cs-902");
    expect(published(dir).find((b) => b.id === "cs-902")).toEqual(round);
  }, 60_000);

  it("holds a round back, and takes one out of the game only with --allow-removed (D147)", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100) });
    run(dir, survey(dir), "--write");
    writeFileSync(path.join(dir, "groupings.json"), JSON.stringify({ "cs-902": { hold: true } }));
    expect(run(dir, survey(dir), "--status")).toContain("Held back: 1 (cs-902)");
    expect(fail(dir, survey(dir), "--write").stderr).toContain("1 survey round(s) would leave the game: cs-902");
    run(dir, survey(dir), "--write", "--allow-removed");
    expect(published(dir).map((b) => b.id)).toEqual(["cs-901"]);
  }, 60_000);

  it("lets a held round play once 3 answers were each given by 2 people, as the daily update does (D152)", () => {
    const agreed = { flagged: 0, answers: [["Cheese", 60], ["Mayo", 30], ["Egg", 9], ["Salt", 1]] as [string, number][] };
    const dir = folder({ "cs-901": grouped(100), "cs-902": agreed });
    writeFileSync(path.join(dir, "groupings.json"), JSON.stringify({ "cs-902": { hold: true } }));
    expect(run(dir, survey(dir), "--write")).toContain("no longer held (enough people agree): cs-902");
    expect(published(dir).map((b) => b.id)).toEqual(["cs-901", "cs-902"]);
  }, 60_000);

  it("writes what the daily update may do: rounds in the game and held ones, not one with counts typed in the sheet (D152)", () => {
    const dir = folder({ "cs-901": grouped(100), "cs-902": grouped(100), "cs-903": grouped(8) });
    const groups = [{ label: "Oil", aliases: ["olive oil"], status: "approved" }, { label: "Egg", aliases: ["Salt"], status: "proposed" }];
    writeFileSync(path.join(dir, "groupings.json"), JSON.stringify({ "cs-902": { hold: true, groups } }));
    const rules = () => JSON.parse(readFileSync(path.join(dir, "refresh.json"), "utf8")) as unknown;
    run(dir, survey(dir));
    expect(existsSync(path.join(dir, "refresh.json"))).toBe(false);
    run(dir, survey(dir), "--write");
    expect(rules()).toEqual({
      "cs-902": {
        question: "Made-up question cs-902?", style: "standard", topic: "Food",
        groups: [groups[0]], rejected: [], reviewed: ["cheese", "egg", "mayo", "oil", "salt"],
      },
    });
  }, 60_000);
});

describe("keepRounds", () => {
  const board = (id: string, sources: string): PublishedBoard => ({ ...buildBoards(addSurvey(readSheet(SHEET).rows, rawFromGroups({ "cs-901": grouped(20) }))).boards[0], id, sources });

  it("carries over survey rounds whose id is gone from the sheet, in id order, and nothing else", () => {
    const published = [board("cs-12", "survey page"), board("cs-901", "survey page"), board("cs-950", "asked at a bar"), board("cs-1000", "asked at a bar; survey page")];
    const built = [board("cs-901", "survey page")];
    const { boards, kept } = keepRounds(published, built, ["cs-901", "cs-902"]);
    // cs-950 isn't a survey round: the build's usual rules decide it.
    expect(kept).toEqual(["cs-12", "cs-1000"]);
    expect(boards.map((b) => b.id)).toEqual(["cs-12", "cs-901", "cs-1000"]);
    expect(boards[0]).toBe(published[0]);
  });

  it("doesn't keep a round whose row is still in the sheet", () => {
    const published = [board("cs-902", "survey page")];
    expect(keepRounds(published, [], ["cs-902"])).toEqual({ boards: [], kept: [] });
  });
});
