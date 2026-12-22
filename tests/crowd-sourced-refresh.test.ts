import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublishedBoard } from "@/lib/crowdSourced/content/boards";
import { type RoundRule, canJoin, freshWordings, roundNow, withFound } from "@/lib/crowdSourced/content/refresh";
import type { GroupedSurvey } from "@/lib/crowdSourced/content/survey";
import { openaiResponse } from "./helpers/openaiReply";

// The daily round update (docs/crowd-sourced-plan.md D152): the real update, judge and SQL; the survey's reads and
// OpenAI are stand-ins. Every question and answer here is made up (D9).
const sql = createRequire(import.meta.url)("../scripts/test-crowd-sourced-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  call: (db: PGlite, name: string, args: Record<string, unknown>) => Promise<unknown>;
};
const world = vi.hoisted(() => ({
  db: null as unknown,
  calls: [] as string[],
  groups: {} as Record<string, unknown>,
  asked: [] as { id: string; question: string }[],
  replies: {} as Record<string, string>,
  judged: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      world.calls.push(name);
      const data = await sql.call(world.db as PGlite, name, JSON.parse(JSON.stringify(args)) as Record<string, unknown>);
      return { data, error: null };
    },
    from: () => ({
      select: (columns: string) => ({
        eq: async () => ({ data: (await (world.db as PGlite).query(`select ${columns} from crowd_sourced_boards where active order by id`)).rows, error: null }),
      }),
    }),
  },
}));
vi.mock("@/lib/crowdSourced/server/survey", () => ({
  readSurveyQuestions: async () => world.asked,
  readSurveyGroups: async (ids: string[]) => Object.fromEntries(ids.filter((id) => world.groups[id]).map((id) => [id, world.groups[id]])),
}));

import { REFRESH_LIMITS, refreshRounds, updateRounds } from "@/lib/crowdSourced/server/refresh";

const QUESTION = "Made-up: name something on a sandwich.";
const rule = (more: Partial<RoundRule> = {}): RoundRule => ({
  question: QUESTION, style: "standard", topic: "Food",
  groups: [{ label: "Cheese", aliases: ["cheddar"], status: "approved" }],
  rejected: ["hair"], reviewed: ["cheese", "cheddar", "egg", "ham", "hair", "salt"], ...more,
});
const START: GroupedSurvey = { flagged: 0, answers: [["Cheese", 5], ["cheddar", 1], ["Ham", 3], ["Egg", 2], ["Salt", 1], ["hair", 1]] };
const plus = (...more: [string, number][]): GroupedSurvey => ({ flagged: 0, answers: [...START.answers, ...more] });
const list = (g: GroupedSurvey): string[] => g.answers.flatMap(([text, n]) => Array<string>(n).fill(text));
const boardOf = (id: string, answers: GroupedSurvey, own = rule()): PublishedBoard => roundNow(id, own, {}, list(answers))!;
const people = (board: PublishedBoard | undefined): Record<string, number> =>
  Object.fromEntries((board?.answers ?? []).map((a) => [a.label, a.people]));

describe("the round the answers make", () => {
  it("counts a new wording for the answer it means, and never shows one nobody has read", () => {
    const answers = list(plus(["chedar", 1], ["Pickles", 2]));
    expect(freshWordings(rule(), {}, answers)).toEqual(["Pickles", "chedar"]);
    const found = { matched: [{ text: "chedar", label: "Cheese" }], waiting: ["Pickles"] };
    const board = roundNow("cs-901", rule(), found, answers)!;
    expect(people(board)).toEqual({ Cheese: 7, Ham: 3, Egg: 2, Salt: 1 });
    expect(board.people).toBe(16);
    expect(JSON.stringify(board)).not.toMatch(/pickle|hair/i);
    expect(freshWordings(rule(), found, answers)).toEqual([]);
  });

  it("joins only with 3 answers that 2 people gave (D147)", () => {
    expect(canJoin(boardOf("cs-901", START))).toBe(true);
    expect(canJoin(boardOf("cs-901", { flagged: 0, answers: [["Cheese", 9], ["Ham", 4], ["Egg", 1], ["Salt", 1]] }))).toBe(false);
  });

  it("hands its matches to a person's list, once, without undoing theirs", () => {
    const own = { "cs-901": { groups: [{ label: "Cheese", aliases: ["cheddar"], status: "approved" as const }], hold: true } };
    const found = { "cs-901": { matched: [{ text: "chedar", label: "Cheese" }] }, "cs-902": { waiting: ["x"] } };
    const once = withFound(own, found);
    expect(once.added).toBe(1);
    expect(once.groupings["cs-901"]).toEqual({ hold: true, groups: [...own["cs-901"].groups, { label: "Cheese", aliases: ["chedar"], status: "approved" }] });
    expect(withFound(once.groupings, found)).toEqual({ groupings: once.groupings, added: 0 });
  });
});

describe("the daily update", () => {
  const db = () => world.db as PGlite;
  const live = async () => (await db().query<PublishedBoard & { active: boolean }>(`select id, question, people, answers, active from crowd_sourced_boards order by id`)).rows;
  const one = async (id: string) => (await live()).find((b) => b.id === id && b.active);
  const found = async (id: string) =>
    (await db().query<{ found: { matched?: unknown[]; waiting?: string[] } }>(`select found from crowd_sourced_round_rules where question_id = $1`, [id])).rows[0].found;
  const save = (rules: Record<string, RoundRule>) => sql.call(db(), "crowd_sourced_rules_save", { p_rules: rules });
  const OLD = { ...boardOf("cs-950", START), question: "An old round?" };

  beforeEach(async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
      const { input } = JSON.parse(String(init.body)) as { input: string };
      const data = JSON.parse(input.slice(input.lastIndexOf("DATA\n") + 5)) as { player: string; answers: { id: string; answer: string }[] };
      world.judged.push(data.player);
      const meant = world.replies[data.player];
      const answerId = data.answers.find((a) => a.answer === meant)?.id ?? "none";
      return openaiResponse(JSON.stringify({ answerId, unsafe: false }), { input: 400, output: 20 });
    });
    const pg = new PGlite();
    await sql.setup(pg);
    Object.assign(world, { db: pg, calls: [], groups: { "cs-901": START }, asked: ["cs-901", "cs-902"].map((id) => ({ id, question: QUESTION })), replies: {}, judged: [] });
    await sql.call(pg, "crowd_sourced_import_boards", { p_boards: [boardOf("cs-901", START), OLD] });
    await save({ "cs-901": rule() });
  });
  afterEach(async () => {
    await db().close();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("adds new answers, asks about a new wording once ever, and leaves every other round alone", async () => {
    world.groups["cs-901"] = plus(["ham", 2], ["swiss", 1], ["Pickles", 1]);
    world.replies = { swiss: "Cheese" };
    const before = await one("cs-950");
    expect(await updateRounds({ write: true })).toMatchObject({ changed: ["cs-901"], joined: [], matched: 1, waiting: 1, unjudged: 0 });
    expect(people(await one("cs-901"))).toEqual({ Cheese: 7, Ham: 5, Egg: 2, Salt: 1 });
    expect((await one("cs-901"))!.people).toBe(17);
    expect(await one("cs-950")).toEqual(before);
    expect(world.judged.sort()).toEqual(["Pickles", "swiss"]);
    expect(await found("cs-901")).toEqual({ matched: [{ text: "swiss", label: "Cheese" }], waiting: ["Pickles"] });

    world.calls = [];
    const again = await updateRounds({ write: true });
    expect(again).toMatchObject({ changed: [], matched: 0, waiting: 0, toReview: { "cs-901": [{ text: "Pickles", people: 1 }] } });
    expect(world.judged).toHaveLength(2);
    expect(world.calls).toEqual(["crowd_sourced_rules_read"]);
  });

  it("only looks without `write`: no AI, nothing saved", async () => {
    world.groups["cs-901"] = plus(["ham", 2], ["swiss", 1]);
    const before = await live();
    expect(await updateRounds({ write: false })).toMatchObject({ changed: ["cs-901"], unjudged: 1 });
    expect([await live(), await found("cs-901"), world.judged]).toEqual([before, {}, []]);
  });

  it("brings in a held round when enough people agree, and not before", async () => {
    await save({ "cs-901": rule(), "cs-902": rule() });
    world.groups["cs-902"] = { flagged: 0, answers: [["Cheese", 4], ["Ham", 3], ["Egg", 1], ["Salt", 1]] };
    expect(await updateRounds({ write: true })).toMatchObject({ joined: [] });
    expect(await one("cs-902")).toBeUndefined();
    world.groups["cs-902"] = { flagged: 0, answers: [["Cheese", 4], ["Ham", 3], ["Egg", 2], ["Salt", 1]] };
    expect(await updateRounds({ write: true })).toMatchObject({ joined: ["cs-902"] });
    expect(people(await one("cs-902"))).toEqual({ Cheese: 4, Ham: 3, Egg: 2, Salt: 1 });
  });

  it("never takes a round out: answers dropped, question reworded, switched off or with no answers left", async () => {
    const before = await one("cs-901");
    world.groups["cs-901"] = { flagged: 0, answers: [["Cheese", 2], ["Ham", 1]] };
    await updateRounds({ write: true });
    expect(await one("cs-901")).toEqual(before);
    world.groups["cs-901"] = plus(["ham", 9]);
    world.asked = [{ id: "cs-901", question: "Something else now?" }];
    expect(await updateRounds({ write: true })).toMatchObject({ changed: [], reworded: ["cs-901"] });
    world.asked = [];
    expect(await updateRounds({ write: true })).toMatchObject({ changed: [], reworded: [] });
    world.asked = [{ id: "cs-901", question: QUESTION }];
    world.groups = {};
    expect(await updateRounds({ write: true })).toMatchObject({ changed: [] });
    expect(await one("cs-901")).toEqual(before);
  });

  it("with the AI off, counts the person and asks another day", async () => {
    vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true");
    world.groups["cs-901"] = plus(["swiss", 1]);
    expect(await updateRounds({ write: true })).toMatchObject({ matched: 0, waiting: 0, unjudged: 1 });
    expect([people(await one("cs-901")).Cheese, (await one("cs-901"))!.people, await found("cs-901")]).toEqual([6, 14, {}]);
    vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "");
    world.replies = { swiss: "Cheese" };
    expect(await updateRounds({ write: true })).toMatchObject({ matched: 1 });
    expect(people(await one("cs-901")).Cheese).toBe(7);
  });

  it("judges a flood a part at a time", async () => {
    world.groups["cs-901"] = plus(...Array.from({ length: REFRESH_LIMITS.wordings + 30 }, (_, i): [string, number] => [`junk word ${i}x`, 1]));
    expect(await updateRounds({ write: true })).toMatchObject({ waiting: REFRESH_LIMITS.wordings, unjudged: 30 });
    expect(world.judged).toHaveLength(REFRESH_LIMITS.wordings);
    expect(JSON.stringify(await one("cs-901"))).not.toContain("junk");
  }, 30_000);

  it("never throws for the cron, and logs no answer", async () => {
    const [log, error] = [vi.spyOn(console, "log").mockImplementation(() => undefined), vi.spyOn(console, "error").mockImplementation(() => undefined)];
    world.groups["cs-901"] = plus(["swiss", 1]);
    await refreshRounds();
    expect(log.mock.calls.flat().join()).toBe("[CrowdSourced] rounds changed=1 joined=0 matched=0 waiting=1 unjudged=0 reworded=0");
    world.asked = null as never;
    await expect(refreshRounds()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith("[CrowdSourced] rounds-failed", expect.anything());
  });
});
