// docs/crowd-sourced-pace-and-clarity-plan.md CR1.3: the TV remembers that it is showing a game night in play, so a
// reload or a menu pick still asks the server to keep it over Live Trivia (D140).
import { describe, expect, it } from "vitest";
import { NIGHT_KEEP_MAX_MS, tvNightKeep, type NightKeepStorage } from "@/lib/tvNightKeep";

const mapStorage = (): NightKeepStorage & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
};

const broken: NightKeepStorage = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("quota");
  },
  removeItem: () => {
    throw new Error("denied");
  },
};

describe("tvNightKeep", () => {
  it("keeps a remembered night for its venue", () => {
    const storage = mapStorage();
    const keep = tvNightKeep(storage);
    expect(keep.shouldKeep("v1", 1_000)).toBe(false);
    keep.remember("v1", "n1", 1_000);
    expect(keep.shouldKeep("v1", 1_000 + 60_000)).toBe(true);
    expect([...storage.map.keys()]).toEqual(["hc:tv:night-on-screen:v1"]);
    expect(JSON.parse(storage.map.get("hc:tv:night-on-screen:v1") ?? "")).toEqual({ nightId: "n1", atMs: 1_000 });
  });

  it("survives a reload: a new reader over the same storage still keeps it", () => {
    const storage = mapStorage();
    tvNightKeep(storage).remember("v1", "n1", 0);
    expect(tvNightKeep(storage).shouldKeep("v1", 5_000)).toBe(true);
  });

  it("lets go after NIGHT_KEEP_MAX_MS, longer than any night", () => {
    expect(NIGHT_KEEP_MAX_MS).toBe(6 * 60 * 60_000);
    const storage = mapStorage();
    const keep = tvNightKeep(storage);
    keep.remember("v1", "n1", 0);
    expect(keep.shouldKeep("v1", NIGHT_KEEP_MAX_MS)).toBe(true);
    expect(keep.shouldKeep("v1", NIGHT_KEEP_MAX_MS + 1)).toBe(false);
    expect(storage.map.size).toBe(0);
  });

  it("each answer showing the night refreshes it", () => {
    const keep = tvNightKeep(mapStorage());
    keep.remember("v1", "n1", 0);
    keep.remember("v1", "n1", NIGHT_KEEP_MAX_MS);
    expect(keep.shouldKeep("v1", NIGHT_KEEP_MAX_MS + 60_000)).toBe(true);
  });

  it("forget clears it", () => {
    const keep = tvNightKeep(mapStorage());
    keep.remember("v1", "n1", 0);
    keep.forget("v1");
    expect(keep.shouldKeep("v1", 1)).toBe(false);
  });

  it("another venue's marker never counts", () => {
    const storage = mapStorage();
    const keep = tvNightKeep(storage);
    keep.remember("v2", "n9", 0);
    expect(keep.shouldKeep("v1", 1)).toBe(false);
    keep.forget("v1");
    expect(keep.shouldKeep("v2", 1)).toBe(true);
  });

  it("a garbled marker reads as false", () => {
    const storage = mapStorage();
    const keep = tvNightKeep(storage);
    for (const value of ["", "nope", "null", "{}", '{"nightId":"n1"}', '{"nightId":1,"atMs":0}', '{"nightId":"n1","atMs":"0"}']) {
      storage.map.set("hc:tv:night-on-screen:v1", value);
      expect(keep.shouldKeep("v1", 1), value).toBe(false);
    }
  });

  it("a storage that throws (private mode, quota) or is missing reads as false and never throws", () => {
    for (const storage of [broken, null]) {
      const keep = tvNightKeep(storage);
      expect(() => keep.remember("v1", "n1", 0)).not.toThrow();
      expect(keep.shouldKeep("v1", 1)).toBe(false);
      expect(() => keep.forget("v1")).not.toThrow();
    }
  });
});
