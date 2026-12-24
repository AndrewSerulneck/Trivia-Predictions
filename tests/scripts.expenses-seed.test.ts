import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

type Row = Record<string, unknown>;
type Seed = { groups: Row[]; sources: Row[]; fixed_costs: Row[]; actuals?: Row[] };
type Client = { from: (table: string) => unknown };

const { checkSeed, parseArgs, run } = createRequire(import.meta.url)("../scripts/expenses-seed.cjs") as {
  checkSeed: (seed: Seed) => Seed;
  parseArgs: (argv: string[]) => { file: string; apply: boolean; update: boolean; reread: string[] };
  run: (client: Client, seed: Seed, args: { apply: boolean; update: boolean; reread?: string[] }, log: (line: string) => void) => Promise<void>;
};

const seed = (): Seed => ({
  groups: [{ id: "one", label: "One", sort: 1 }],
  sources: [
    { provider: "acme", label: "Acme", group_map: { alpha: "one" }, default_group: "one", tax_bps: 12.5, taxed_services: ["Seat"], tracked_from: "2030-11-01" },
  ],
  fixed_costs: [{ id: "id-1", series_id: "id-1", name: "Hosting", group_id: "one", amount_cents: 1000, cycle: "monthly", starts_on: "2030-11-01", ends_on: null }],
});

/** Two groups, and two months from before the service was read automatically. */
const history = (): Seed => ({
  ...seed(),
  groups: [{ id: "one", label: "One", sort: 1 }, { id: "two", label: "Two", sort: 2 }],
  actuals: ["2030-09-01", "2030-10-01"].flatMap((month) =>
    ["one", "two"].map((group_id) => ({ provider: "acme", month, group_id, amount_cents: 4321, is_final: true })),
  ),
});

const fakeDb = () => {
  const tables: Record<string, Map<unknown, Row>> = {};
  let writes = 0;
  const table = (name: string) => (tables[name] ??= new Map());
  const client: Client = {
    from: (name) => ({
      select: async () => ({ data: [...table(name).values()], error: null }),
      update: (values: Row) => {
        const tests: ((row: Row) => boolean)[] = [];
        const query = {
          eq: (column: string, value: unknown) => (tests.push((row) => row[column] === value), query),
          gte: (column: string, value: string) => (tests.push((row) => String(row[column]) >= value), query),
          then: (done: (result: { error: null }) => unknown) => {
            writes += 1;
            for (const row of table(name).values()) if (tests.every((test) => test(row))) Object.assign(row, values);
            return Promise.resolve({ error: null }).then(done);
          },
        };
        return query;
      },
      upsert: async (rows: Row[], options: { onConflict: string; ignoreDuplicates?: boolean }) => {
        writes += 1;
        for (const row of rows) {
          const key = options.onConflict.split(",").map((column) => row[column]).join(" ");
          if (options.ignoreDuplicates && table(name).has(key)) continue;
          table(name).set(key, { ...table(name).get(key), ...structuredClone(row) });
        }
        return { error: null };
      },
    }),
  };
  return { client, table, writes: () => writes };
};
const APPLY = { apply: true, update: false };

describe("expenses seed", () => {
  it("saves nothing on a dry run", async () => {
    const db = fakeDb();
    await run(db.client, seed(), { apply: false, update: false }, () => undefined);
    expect(db.writes()).toBe(0);
  });

  it("changes nothing the second time", async () => {
    const db = fakeDb();
    await run(db.client, seed(), APPLY, () => undefined);
    expect(db.writes()).toBe(3);
    await run(db.client, seed(), { apply: true, update: true }, () => undefined);
    expect(db.writes()).toBe(3);
  });

  it("never overwrites a price edited on the page; updates a source only when told to", async () => {
    const db = fakeDb();
    await run(db.client, seed(), APPLY, () => undefined);
    const changed = seed();
    changed.fixed_costs[0]!.amount_cents = 9;
    changed.sources[0]!.label = "New";
    await run(db.client, changed, APPLY, () => undefined);
    expect(db.table("expense_sources").get("acme")?.label).toBe("Acme");
    await run(db.client, changed, { apply: true, update: true }, () => undefined);
    expect(db.table("expense_sources").get("acme")?.label).toBe("New");
    expect(db.table("expense_fixed_costs").get("id-1")?.amount_cents).toBe(1000);
  });

  describe("reading closed months again", () => {
    const UPDATE = { apply: true, update: true };
    /** October was entered by hand: it is before tracked_from. */
    const readDb = async () => {
      const db = fakeDb();
      await run(db.client, seed(), APPLY, () => undefined);
      db.table("expense_sources").get("acme")!.last_attempt_at = "2030-12-10";
      db.table("expense_sources").set("other", { ...seed().sources[0], provider: "other", last_attempt_at: "2030-12-10" });
      for (const [provider, month] of [["acme", "2030-10-01"], ["acme", "2030-11-01"], ["other", "2030-11-01"]] as const) {
        db.table("expense_actuals").set(`${provider} ${month}`, { provider, month, group_id: "one", amount_cents: 98765, is_final: true });
      }
      return db;
    };
    const state = (db: ReturnType<typeof fakeDb>) => ({
      final: [...db.table("expense_actuals").values()].map((row) => row.is_final),
      asked: ["acme", "other"].filter((provider) => db.table("expense_sources").get(provider)?.last_attempt_at === null),
    });
    const UNTOUCHED = { final: [true, true, true], asked: [] };
    const REOPENED = { final: [true, false, true], asked: ["acme"] };

    it.each([
      ["group_map", {}],
      ["default_group", "two"],
      ["tax_bps", 20],
      ["taxed_services", null],
    ])("opens that service's own months when %s changes, never one entered by hand", async (column, value) => {
      const db = await readDb();
      const changed = seed();
      changed.groups.push({ id: "two", label: "Two", sort: 2 });
      changed.sources[0]![column] = value;
      await run(db.client, changed, APPLY, () => undefined);
      expect(state(db)).toEqual(UNTOUCHED);
      await run(db.client, changed, UPDATE, () => undefined);
      expect(state(db)).toEqual(REOPENED);
    });

    it("leaves them closed when only the label changes", async () => {
      const db = await readDb();
      const changed = seed();
      changed.sources[0]!.label = "New";
      await run(db.client, changed, UPDATE, () => undefined);
      expect(state(db)).toEqual(UNTOUCHED);
    });

    it("opens them when told to, using the live first month, and only with --apply", async () => {
      const db = await readDb();
      const file = seed();
      file.sources[0]!.tracked_from = "2030-10-01";
      const lines: string[] = [];
      await run(db.client, file, { apply: false, update: false, reread: ["acme"] }, (line) => lines.push(line));
      expect(state(db)).toEqual(UNTOUCHED);
      expect(lines).toContain("acme: 1 closed month to read again");
      await run(db.client, file, { ...APPLY, reread: ["acme"] }, (line) => lines.push(line));
      expect(state(db)).toEqual(REOPENED);
      expect(lines.join("\n")).not.toContain("98765");
    });

    it("refuses an unknown service before saving anything", async () => {
      const db = fakeDb();
      await expect(run(db.client, seed(), { ...APPLY, reread: ["acmee"] }, () => undefined)).rejects.toThrow("Unknown service: acmee");
      expect(db.writes()).toBe(0);
      expect(parseArgs(["file", "--reread", "acme", "--apply"])).toMatchObject({ file: "file", apply: true, reread: ["acme"] });
      expect(() => parseArgs(["file", "--reread", "--apply"])).toThrow("--reread needs a service");
    });
  });

  describe("history entered by hand", () => {
    const load = async (db: ReturnType<typeof fakeDb>, file: Seed, args = APPLY) => {
      const lines: string[] = [];
      await run(db.client, file, args, (line) => lines.push(line));
      return lines;
    };
    const figures = (db: ReturnType<typeof fakeDb>) => [...db.table("expense_actuals").values()];

    it("adds every figure as final, once", async () => {
      const db = fakeDb();
      await load(db, history());
      expect(figures(db)).toHaveLength(4);
      expect(figures(db).every((row) => row.is_final === true && !Number.isNaN(Date.parse(String(row.fetched_at))))).toBe(true);
      const before = structuredClone(figures(db));
      const writes = db.writes();
      expect(await load(db, history(), { apply: true, update: true })).toContain("expense_actuals: 4 there, 0 to add, 0 different");
      expect(db.writes()).toBe(writes);
      expect(figures(db)).toEqual(before);
    });

    it("adds only what is missing and never changes a saved figure, even with --update", async () => {
      const db = fakeDb();
      const saved = { ...history().actuals![0]!, amount_cents: 98765, fetched_at: "2030-12-01T00:00:00.000Z" };
      db.table("expense_actuals").set("acme 2030-09-01 one", saved);
      const lines = await load(db, history(), { apply: true, update: true });
      expect(figures(db)).toHaveLength(4);
      expect(db.table("expense_actuals").get("acme 2030-09-01 one")).toEqual(saved);
      expect(lines).toContain("  acme 2030-09-01 one: amount_cents");
      expect(lines.join("\n")).not.toMatch(/98765|4321/);
    });

    it("saves nothing on a dry run", async () => {
      const db = fakeDb();
      expect(await load(db, history(), { apply: false, update: false })).toContain("expense_actuals: 0 there, 4 to add, 0 different");
      expect(db.writes()).toBe(0);
    });

    it("refuses a month the live service reads itself, before saving anything", async () => {
      const db = fakeDb();
      db.table("expense_sources").set("acme", { ...seed().sources[0], tracked_from: "2030-10-01" });
      await expect(load(db, history())).rejects.toThrow("acme 2030-10-01: read automatically");
      expect(db.writes()).toBe(0);
    });

    it.each<[string, (rows: Row[]) => unknown, string]>([
      ["a month left without one of its groups", (rows) => rows.pop(), "acme 2030-10-01: needs a row for every group"],
      ["the same figure twice", (rows) => rows.push(rows[0]!), "repeated provider, month, group_id"],
      ["a month read automatically", (rows) => rows.slice(2).forEach((row) => (row.month = "2030-11-01")), "read automatically"],
      ["a day that isn't the 1st", (rows) => (rows[0]!.month = "2030-09-02"), "not a month"],
      ["an open month", (rows) => (rows[0]!.is_final = false), "not final"],
      ["an unknown price", (rows) => (rows[0]!.amount_cents = null), "not whole cents"],
      ["dollars", (rows) => (rows[0]!.amount_cents = 43.21), "not whole cents"],
      ["an unknown service", (rows) => (rows[0]!.provider = "acmee"), "unknown service"],
      ["an unknown group", (rows) => (rows[0]!.group_id = "three"), "group"],
      ["a forgotten column", (rows) => delete rows[0]!.is_final, "wrong columns"],
    ])("refuses %s", (_what, change, message) => {
      const file = history();
      expect(() => checkSeed(file)).not.toThrow();
      change(file.actuals!);
      expect(() => checkSeed(file)).toThrow(message);
    });
  });

  it("prints no names or prices", async () => {
    const lines: string[] = [];
    const db = fakeDb();
    await run(db.client, seed(), APPLY, (line) => lines.push(line));
    const changed = seed();
    changed.fixed_costs[0]!.amount_cents = 98765;
    await run(db.client, changed, APPLY, (line) => lines.push(line));
    expect(lines.join("\n")).not.toMatch(/Hosting|1000|98765|alpha/);
    expect(lines.join("\n")).toContain("id-1: amount_cents");
  });

  it("refuses a forgotten column, a repeated id and an unknown group", () => {
    const noPrice = seed();
    delete noPrice.fixed_costs[0]!.amount_cents;
    expect(() => checkSeed(noPrice)).toThrow("wrong columns");
    const twice = seed();
    twice.fixed_costs.push(twice.fixed_costs[0]!);
    expect(() => checkSeed(twice)).toThrow("repeated id");
    const lost = seed();
    lost.sources[0]!.group_map = { alpha: "nowhere" };
    expect(() => checkSeed(lost)).toThrow("group");
    expect(() => parseArgs(["file", "--aply"])).toThrow("Unknown argument");
  });
});
