import { describe, expect, it } from "vitest";
import { pairRound, type PairingTeam } from "@/lib/crowdSourced/nights/pairing";
import { seededRandom, seededShuffle } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";

// Who plays whom on a game night (docs/crowd-sourced-plan.md §9, Phase 13).
const team = (id: string, more: Partial<PairingTeam> = {}): PairingTeam => ({ id, owed: 3, byes: 0, satOut: false, total: 0, opponents: [], ...more });

interface Played { rounds: number; repeats: number; counted: Record<string, number>; extra: Record<string, number>; mostByesInARow: number; meetings: Map<string, number> }

/** A whole night nobody joins or leaves. */
const playOut = (n: number, seed: number): Played => {
  const random = seededRandom(seed);
  let teams = Array.from({ length: n }, (_, i) => team(`t${i + 1}`));
  const out: Played = { rounds: 0, repeats: 0, counted: {}, extra: {}, mostByesInARow: 0, meetings: new Map() };
  const waiting: Record<string, number> = {};
  for (let guard = 0; guard < 20; guard += 1) {
    const round = pairRound(seededShuffle(teams, random), Math.floor(random() * 2 ** 32));
    if (!round) break;
    out.rounds += 1;
    const busy = round.pairs.flatMap((p) => p.teams);
    expect(new Set([...busy, ...round.sitsOut]).size, "nobody twice in a round").toBe(busy.length + round.sitsOut.length);
    for (const t of teams.filter((x) => x.owed > 0)) expect([...busy, ...round.sitsOut], "everyone owed a game plays or waits").toContain(t.id);
    for (const id of round.sitsOut) {
      waiting[id] = (waiting[id] ?? 0) + 1;
      out.mostByesInARow = Math.max(out.mostByesInARow, waiting[id]);
    }
    for (const id of busy) waiting[id] = 0;
    for (const { teams: [a, b], extraFor } of round.pairs) {
      const key = [a, b].sort().join("-");
      const met = out.meetings.get(key) ?? 0;
      out.meetings.set(key, met + 1);
      if (met) out.repeats += 1;
      for (const id of [a, b]) {
        const tally = extraFor === id ? out.extra : out.counted;
        tally[id] = (tally[id] ?? 0) + 1;
      }
    }
    teams = teams.map((t) => {
      const pair = round.pairs.find((p) => p.teams.includes(t.id));
      if (!pair) return round.sitsOut.includes(t.id) ? { ...t, byes: t.byes + 1, satOut: true } : t;
      const [a, b] = pair.teams;
      return {
        ...t, satOut: false, opponents: [...t.opponents, a === t.id ? b : a], owed: pair.extraFor === t.id ? t.owed : t.owed - 1,
        total: t.total + Math.floor(random() * 300),
      };
    });
  }
  return out;
};

describe("a night's pairings", () => {
  const ROUNDS: Record<number, number> = { 2: 3, 3: 5, 5: 4, 7: 4, 9: 4, 11: 4 };
  for (let n = 2; n <= NIGHT.teamsMax; n += 1) {
    it(`${n} teams: everyone plays three games, and nobody meets twice unless there is no other way`, { timeout: 60_000 }, () => {
      const nights = Array.from({ length: n < 8 ? 100 : 25 }, (_, i) => playOut(n, n * 1000 + i));
      for (const night of nights) {
        expect(Object.values(night.counted)).toEqual(Array.from({ length: n }, () => 3));
        // An odd number of teams needs one team to play once more.
        expect(Object.values(night.extra).reduce((a, b) => a + b, 0)).toBe(n % 2);
        expect(night.rounds).toBe(ROUNDS[n] ?? 3);
        expect(night.mostByesInARow, "whoever sat out plays next").toBeLessThanOrEqual(1);
        // Two teams have only each other; three have five games and three ways to meet.
        expect(night.repeats).toBe(n === 2 ? 2 : n === 3 ? 2 : 0);
        expect(Math.max(...night.meetings.values())).toBe(n === 2 ? 3 : n === 3 ? 2 : 1);
      }
    });
  }

  it("come from the seed, not from the order the teams sat down in", () => {
    const teams = Array.from({ length: 8 }, (_, i) => team(`t${i + 1}`));
    const a = pairRound(teams, 42);
    expect(pairRound([...teams].reverse(), 42)).toEqual(a);
    const others = new Set(Array.from({ length: 40 }, (_, seed) => JSON.stringify(pairRound(teams, seed))));
    expect(others.size).toBeGreaterThan(30);
  });

  it("every team meets every other about equally often: nobody can count on an opponent", () => {
    const met: Record<string, number> = {};
    const teams = Array.from({ length: 6 }, (_, i) => team(`t${i + 1}`));
    for (let seed = 0; seed < 1500; seed += 1) {
      for (const p of pairRound(teams, seed)?.pairs ?? []) if (p.teams.includes("t1")) met[p.teams.find((x) => x !== "t1") ?? ""] = (met[p.teams.find((x) => x !== "t1") ?? ""] ?? 0) + 1;
    }
    expect(Object.keys(met)).toHaveLength(5);
    for (const times of Object.values(met)) expect(times / 1500).toBeGreaterThan(0.14);
  });

  it("each side as often as the other", () => {
    let regulars = 0;
    for (let seed = 0; seed < 1000; seed += 1) if (pairRound([team("t1"), team("t2")], seed)?.pairs[0].teams[0] === "t1") regulars += 1;
    expect(regulars).toBeGreaterThan(400);
    expect(regulars).toBeLessThan(600);
  });

  it("an extra game goes to whoever repeats least, then to the team in front", () => {
    const needs = team("t1", { owed: 1, opponents: ["t2", "t4"] });
    for (let seed = 0; seed < 20; seed += 1) {
      expect(pairRound([needs, team("t2", { owed: 0, total: 900 }), team("t3", { owed: 0, total: 10 })], seed)?.pairs[0]).toMatchObject({ extraFor: "t3" });
      expect(pairRound([needs, team("t3", { owed: 0, total: 10 }), team("t5", { owed: 0, total: 900 })], seed)?.pairs[0]).toMatchObject({ extraFor: "t5" });
    }
  });

  it("is null when there is nobody to play or nothing left", () => {
    expect(pairRound([], 1)).toBeNull();
    expect(pairRound([team("t1")], 1)).toBeNull();
    expect(pairRound([team("t1", { owed: 0 }), team("t2", { owed: 0 })], 1)).toBeNull();
  });

  it("a team that came late is owed less, and the night still fits", () => {
    const round = pairRound([team("t1", { owed: 1, opponents: ["t2", "t3"] }), team("t2", { owed: 1, opponents: ["t1", "t3"] }), team("t4", { owed: 1 })], 3);
    expect(round?.pairs).toHaveLength(1);
    expect(round?.sitsOut).toHaveLength(1);
  });
});
