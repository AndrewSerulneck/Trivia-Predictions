import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

type Row = Record<string, unknown>;
type Seed = { groups: Row[]; sources: Row[]; fixed_costs: Row[] };
type Client = { from: (table: string) => unknown };

const { checkSeed, parseArgs, run } = createRequire(import.meta.url)("../scripts/expenses-seed.cjs") as {
  checkSeed: (seed: Seed) => Seed;
  parseArgs: (argv: string[]) => { file: string; apply: boolean; update: boolean };
  run: (client: Client, seed: Seed, args: { apply: boolean; update: boolean }, log: (line: string) => void) => Promise<void>;
};

const seed = (): Seed => ({
  groups: [{ id: "one", label: "One", sort: 1 }],
  sources: [
    { provider: "acme", label: "Acme", group_map: { alpha: "one" }, default_group: "one", tax_bps: 12.5, taxed_services: ["Seat"], tracked_from: "2030-11-01" },
  ],
  fixed_costs: [{ id: "id-1", series_id: "id-1", name: "Hosting", group_id: "one", amount_cents: 1000, cycle: "monthly", starts_on: "2030-11-01", ends_on: null }],
});

const KEYS: Record<string, string> = { expense_groups: "id", expense_sources: "provider", expense_fixed_costs: "id" };

const fakeDb = () => {
  const tables: Record<string, Map<unknown, Row>> = {};
  let writes = 0;
  const table = (name: string) => (tables[name] ??= new Map());
  const client: Client = {
    from: (name) => ({
      select: async () => ({ data: [...table(name).values()], error: null }),
      upsert: async (rows: Row[]) => {
        writes += 1;
        for (const row of rows) table(name).set(row[KEYS[name] ?? "id"], structuredClone(row));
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
