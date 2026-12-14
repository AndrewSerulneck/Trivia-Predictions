import { beforeEach, describe, expect, it, vi } from "vitest";

// docs/tv-remote-control-plan.md Phase 8 (D22–D25): a phone's scan writes the venues players can see within 100 m onto
// the TV's pairing row; the TV's status read carries them. Runs against a small in-memory stand-in for `venues` and
// `tv_device_pairings` that applies every filter the module sends (so a missing `hidden` filter or a wrong box fails).

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  tables: { venues: [] as Record<string, unknown>[], tv_device_pairings: [] as Record<string, unknown>[] },
  log: [] as string[],
  /** Runs just before the next pairing update, to stage a race. */
  beforeUpdate: null as null | (() => void),
}));

vi.mock("@/lib/supabaseAdmin", () => {
  const from = (table: "venues" | "tv_device_pairings") => {
    let op: "select" | "update" | "delete" = "select";
    let payload: Record<string, unknown> | null = null;
    let limit = Infinity;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    const run = () => {
      db.log.push(`${table}:${op}`);
      if (op === "update" && db.beforeUpdate) {
        const stage = db.beforeUpdate;
        db.beforeUpdate = null;
        stage();
      }
      const hit = db.tables[table].filter((row) => filters.every((f) => f(row))).slice(0, limit);
      if (op === "update") {
        for (const row of hit) Object.assign(row, payload);
        return { data: hit.map((row) => ({ id: row.id })), error: null };
      }
      if (op === "delete") {
        db.tables[table] = db.tables[table].filter((row) => !hit.includes(row));
        return { data: hit, error: null };
      }
      return { data: hit.map((row) => ({ ...row })), error: null };
    };
    const num = (value: unknown) => Number(value);
    const query = {
      select: () => query,
      update: (value: Record<string, unknown>) => ((op = "update"), (payload = value), query),
      delete: () => ((op = "delete"), query),
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
      is: (column: string, value: unknown) => (filters.push((row) => (row[column] ?? null) === value), query),
      gt: (column: string, value: string) => (filters.push((row) => String(row[column]) > value), query),
      lt: (column: string, value: string) => (filters.push((row) => String(row[column]) < value), query),
      gte: (column: string, value: number) => (filters.push((row) => row[column] != null && num(row[column]) >= value), query),
      lte: (column: string, value: number) => (filters.push((row) => row[column] != null && num(row[column]) <= value), query),
      or: (expression: string) => {
        if (expression !== "hidden.is.null,hidden.eq.false") throw new Error(`unsupported or(): ${expression}`);
        filters.push((row) => (row.hidden ?? null) === null || row.hidden === false);
        return query;
      },
      order: () => query,
      limit: (value: number) => ((limit = value), query),
      maybeSingle: async () => {
        const result = run();
        const list = (result.data ?? []) as Record<string, unknown>[];
        return { data: list[0] ?? null, error: result.error };
      },
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(run()).then(resolve, reject),
    };
    return query;
  };
  return { supabaseAdmin: { from } };
});

const { parseScanLocation, recordTvPairingNearby, TV_NEARBY_SCANS_MAX } = await import("@/lib/tvNearby");
const { readTvPairingStatus, hashPollSecret } = await import("@/lib/tvConnect");

const T0 = Date.parse("2026-12-14T20:00:00.000Z");
const HERE = { latitude: 40.7128, longitude: -74.006 };
/** Metres per degree of latitude as `calculateDistanceMeters` measures it (6,371 km Earth). */
const M_PER_DEG = (6_371_000 * Math.PI) / 180;
const north = (metres: number) => HERE.latitude + metres / M_PER_DEG;
const east = (metres: number) => HERE.longitude + metres / (M_PER_DEG * Math.cos((HERE.latitude * Math.PI) / 180));

const SECRET = "s".repeat(43);

/** Shaped like `createAdminVenue`'s insert (lib/admin.ts): hidden false, pin set, no self-serve stamp (D24). */
const venue = (id: string, metresNorth: number, extra: Row = {}): Row => ({
  id,
  name: `Venue ${id}`,
  display_name: null,
  latitude: north(metresNorth),
  longitude: HERE.longitude,
  hidden: false,
  screen_enabled: true,
  self_serve_created_at: null,
  ...extra,
});

const pairing = (extra: Row = {}): Row => ({
  id: "row-1",
  pair_code: "7K3M9Q",
  poll_secret_hash: hashPollSecret(SECRET),
  venue_id: null,
  claimed_at: null,
  expires_at: new Date(T0 + 5 * 60_000).toISOString(),
  nearby: null,
  nearby_at: null,
  nearby_scans: 0,
  ...extra,
});

const stored = () => db.tables.tv_device_pairings[0];

beforeEach(() => {
  db.tables.venues = [];
  db.tables.tv_device_pairings = [pairing()];
  db.log = [];
  db.beforeUpdate = null;
});

describe("which venues a scan lists", () => {
  it("90 m is listed, 110 m is not; a pin due east counts the same", async () => {
    db.tables.venues = [venue("near", 90), venue("far", 110), venue("inBoxOnly", 105), venue("east", 0, { latitude: HERE.latitude, longitude: east(95) })];
    const result = await recordTvPairingNearby("7K3M9Q", HERE, T0);
    expect(result).toEqual({ ok: true, count: 2 });
    expect(stored().nearby).toEqual([
      { id: "near", name: "Venue near" },
      { id: "east", name: "Venue east" },
    ]);
    expect(stored().nearby_at).toBe(new Date(T0).toISOString());
  });

  it("99.9 m due north is inside the box and listed", async () => {
    db.tables.venues = [venue("edge", 99.9)];
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toEqual({ ok: true, count: 1 });
  });

  it("lists a venue just added with Add Venue, with no billing row (D24)", async () => {
    db.tables.venues = [venue("prospect", 20)];
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toEqual({ ok: true, count: 1 });
    expect(stored().nearby).toEqual([{ id: "prospect", name: "Venue prospect" }]);
  });

  it("never lists a hidden venue; hidden null counts as visible", async () => {
    db.tables.venues = [venue("hidden", 10, { hidden: true }), venue("legacy", 30, { hidden: null })];
    await recordTvPairingNearby("7K3M9Q", HERE, T0);
    expect(stored().nearby).toEqual([{ id: "legacy", name: "Venue legacy" }]);
  });

  // Phase 9.1: a display that is switched off 404s, so the TV must never be offered it.
  it("never lists a venue whose display is off; screen_enabled null counts as on", async () => {
    db.tables.venues = [venue("off", 50, { screen_enabled: false }), venue("unset", 60, { screen_enabled: null })];
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toEqual({ ok: true, count: 1 });
    expect(stored().nearby).toEqual([{ id: "unset", name: "Venue unset" }]);
  });

  it("skips a venue with no pin and the (0, 0) placeholder rooms", async () => {
    db.tables.venues = [
      venue("nopin", 0, { latitude: null, longitude: null }),
      venue("room", 0, { latitude: 0, longitude: 0 }),
    ];
    const atZero = await recordTvPairingNearby("7K3M9Q", { latitude: 0, longitude: 0 }, T0);
    expect(atZero).toEqual({ ok: true, count: 0 });
    expect(stored().nearby).toEqual([]);
  });

  it("names a venue as its display does: display_name, else name", async () => {
    db.tables.venues = [venue("a", 10, { display_name: "  Murphy's  " }), venue("b", 20, { display_name: " " })];
    await recordTvPairingNearby("7K3M9Q", HERE, T0);
    expect(stored().nearby).toEqual([
      { id: "a", name: "Murphy's" },
      { id: "b", name: "Venue b" },
    ]);
  });

  it("nearest first, at most 10", async () => {
    db.tables.venues = Array.from({ length: 12 }, (_, i) => venue(`v${i}`, 90 - i * 7));
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toEqual({ ok: true, count: 10 });
    expect((stored().nearby as Row[]).map((v) => v.id)).toEqual(["v11", "v10", "v9", "v8", "v7", "v6", "v5", "v4", "v3", "v2"]);
  });

  it("no location → an empty list and no venue read", async () => {
    db.tables.venues = [venue("near", 10)];
    expect(await recordTvPairingNearby("7K3M9Q", null, T0)).toEqual({ ok: true, count: 0 });
    expect(stored().nearby).toEqual([]);
    expect(db.log).not.toContain("venues:select");
  });
});

describe("which codes take a scan", () => {
  it("refuses an unknown, expired or claimed code, before any venue read", async () => {
    db.tables.venues = [venue("near", 10)];
    expect(await recordTvPairingNearby("ZZZZZZ", HERE, T0)).toMatchObject({ ok: false, code: "expired" });
    db.tables.tv_device_pairings = [pairing({ expires_at: new Date(T0).toISOString() })];
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toMatchObject({ ok: false, code: "expired" });
    db.tables.tv_device_pairings = [pairing({ venue_id: "v1", claimed_at: new Date(T0).toISOString() })];
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toMatchObject({ ok: false, code: "expired" });
    expect(db.log).not.toContain("venues:select");
  });

  it("refuses a malformed code without a read", async () => {
    expect(await recordTvPairingNearby("abc", HERE, T0)).toMatchObject({ ok: false, code: "invalid" });
    expect(await recordTvPairingNearby(42, HERE, T0)).toMatchObject({ ok: false, code: "invalid" });
    expect(db.log).toEqual([]);
  });

  it(`takes ${TV_NEARBY_SCANS_MAX} scans per code, then refuses`, async () => {
    for (let i = 0; i < TV_NEARBY_SCANS_MAX; i += 1) {
      expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toMatchObject({ ok: true });
    }
    expect(stored().nearby_scans).toBe(TV_NEARBY_SCANS_MAX);
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toMatchObject({ ok: false, code: "too_many" });
  });

  it("a later scan overwrites the list", async () => {
    db.tables.venues = [venue("a", 10)];
    await recordTvPairingNearby("7K3M9Q", HERE, T0);
    db.tables.venues = [venue("b", 10)];
    await recordTvPairingNearby("7K3M9Q", HERE, T0 + 1_000);
    expect(stored().nearby).toEqual([{ id: "b", name: "Venue b" }]);
    expect(stored().nearby_at).toBe(new Date(T0 + 1_000).toISOString());
  });

  it("two racing scans can't both take the last slot", async () => {
    db.tables.tv_device_pairings = [pairing({ nearby_scans: TV_NEARBY_SCANS_MAX - 1 })];
    // Another scan lands between this one's read and its write.
    db.beforeUpdate = () => Object.assign(stored(), { nearby_scans: TV_NEARBY_SCANS_MAX });
    expect(await recordTvPairingNearby("7K3M9Q", HERE, T0)).toMatchObject({ ok: false, code: "too_many" });
    expect(stored().nearby_scans).toBe(TV_NEARBY_SCANS_MAX);
  });
});

describe("parseScanLocation", () => {
  it("takes finite, in-range numbers; both missing means no location; anything else is invalid", () => {
    expect(parseScanLocation(40.7, -74)).toEqual({ latitude: 40.7, longitude: -74 });
    expect(parseScanLocation(undefined, undefined)).toBeNull();
    expect(parseScanLocation(null, null)).toBeNull();
    for (const [lat, lng] of [
      [40.7, undefined],
      ["40.7", "-74"],
      [Number.NaN, 1],
      [91, 0],
      [0, -181],
      [Infinity, 0],
    ] as const) {
      expect(parseScanLocation(lat, lng)).toBe("invalid");
    }
  });
});

describe("the TV's status read", () => {
  it("carries the latest scan while waiting, as venue ids and names only", async () => {
    expect(await readTvPairingStatus(SECRET, T0)).toEqual({
      ok: true,
      state: "waiting",
      expiresAt: stored().expires_at,
      nearby: null,
    });
    db.tables.venues = [venue("a", 10, { display_name: "Murphy's" })];
    await recordTvPairingNearby("7K3M9Q", HERE, T0);
    expect(await readTvPairingStatus(SECRET, T0 + 1_000)).toEqual({
      ok: true,
      state: "waiting",
      expiresAt: stored().expires_at,
      nearby: { at: new Date(T0).toISOString(), venues: [{ venueId: "a", name: "Murphy's" }] },
    });
    // Still one read of the pairing row per poll.
    expect(db.log.filter((entry) => entry === "tv_device_pairings:select").length).toBe(3);
  });

  it("an empty scan reaches the TV as an empty list", async () => {
    await recordTvPairingNearby("7K3M9Q", null, T0);
    expect(await readTvPairingStatus(SECRET, T0)).toMatchObject({ nearby: { at: new Date(T0).toISOString(), venues: [] } });
  });
});
