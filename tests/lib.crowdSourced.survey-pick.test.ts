import { describe, expect, it } from "vitest";
import { openTranches, pickSitting, trancheStates, weightOf, type SurveyCounts } from "@/lib/crowdSourced/survey/pick";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";

// docs/crowd-sourced-plan.md S1 step 6 (D96, D97, D100).
const make = (tranche: number, n: number, spicy: number): SurveyQuestion[] =>
  Array.from({ length: n }, (_, i) => ({ id: `cs-${tranche}${String(i).padStart(3, "0")}`, question: `q${i}`, style: i < spicy ? "spicy" : "standard", tranche }));
const T1 = make(1, 50, 15);
const T2 = make(2, 100, 10);
const T3 = make(3, 100, 10);
const ALL = [...T1, ...T2, ...T3];
const every = (list: SurveyQuestion[], people: number): Record<string, number> => Object.fromEntries(list.map((q) => [q.id, people]));
const pick = (counts: SurveyCounts = {}, done: Set<string> = new Set(), seed = 1, questions = ALL) => pickSitting({ questions, counts, done, seed });

describe("open tranches", () => {
  it("is the lowest not full, and the next one too from 90% of its answers", () => {
    expect(openTranches(ALL, {})).toEqual([1]);
    expect(openTranches(ALL, every(T1, 89))).toEqual([1]);
    // 90% exactly: every question at 90, or some full and some not.
    expect(openTranches(ALL, every(T1, 90))).toEqual([1, 2]);
    expect(openTranches(ALL, { ...every(T1.slice(0, 40), 100), ...every(T1.slice(40), 50) })).toEqual([1, 2]);
    expect(openTranches(ALL, { ...every(T1.slice(0, 40), 100), ...every(T1.slice(40), 49) })).toEqual([1]);
    // Over 100 counts as 100: one question far past the target can't open the next tranche.
    expect(openTranches(ALL, { [T1[0].id]: 5000 })).toEqual([1]);
    expect(openTranches(ALL, every(T1, 100))).toEqual([2]);
    expect(openTranches(ALL, { ...every([...T1, ...T2, ...T3], 100) })).toEqual([]);
  });

  it("counts a tranche's answers up to the target", () => {
    expect(trancheStates(T1, { ...every(T1, 100), [T1[0].id]: 250 })[0]).toMatchObject({ answers: 5000, full: true, fill: 1 });
  });
});

describe("a sitting", () => {
  it("is ten from the open tranche, at most three spicy, never spicy first", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const sitting = pick({}, new Set(), seed);
      expect(sitting).toHaveLength(RULES.sitting);
      expect(sitting.every((q) => q.tranche === 1)).toBe(true);
      expect(sitting.filter((q) => q.style === "spicy").length).toBeLessThanOrEqual(RULES.spicyMax);
      expect(sitting[0].style).toBe("standard");
      expect(new Set(sitting.map((q) => q.id)).size).toBe(sitting.length);
    }
  });

  it("is in a different order for each person", () => {
    const orders = new Set(Array.from({ length: 50 }, (_, i) => pick({}, new Set(), 1000 + i).map((q) => q.id).join()));
    expect(orders.size).toBe(50);
    // Seeded: the same seed, the same sitting.
    expect(pick({}, new Set(), 7)).toEqual(pick({}, new Set(), 7));
  });

  it("leaves out what the person did and what has 100 people", () => {
    const done = new Set(T1.slice(0, 20).map((q) => q.id));
    const counts = every(T1.slice(20, 30), 100);
    for (let seed = 1; seed <= 50; seed += 1) {
      for (const q of pick(counts, done, seed)) {
        expect(done.has(q.id)).toBe(false);
        expect(counts[q.id]).toBeUndefined();
      }
    }
  });

  it("leans toward questions with fewer people", () => {
    const counts = { ...every(T1.slice(0, 25), 80), ...every(T1.slice(25), 10) };
    let fewer = 0;
    for (let seed = 1; seed <= 200; seed += 1) fewer += pick(counts, new Set(), seed).filter((q) => (counts[q.id] ?? 0) === 10).length;
    expect(fewer / (200 * RULES.sitting)).toBeGreaterThan(0.85);
    expect(weightOf(0)).toBeGreaterThan(weightOf(50));
    expect(weightOf(99)).toBeGreaterThan(0);
  });

  it("still gets ten for a person who has done all of tranche 1: the next one up's, after any open ones", () => {
    const done = new Set(T1.slice(0, 45).map((q) => q.id));
    // Five of tranche 1 left: those five first, then five of tranche 2.
    const sitting = pick({}, done, 3);
    expect(sitting.map((q) => q.tranche)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    expect(sitting.slice(0, 5).map((q) => q.id).sort()).toEqual(T1.slice(45).map((q) => q.id));
    const all = pick({}, new Set(T1.map((q) => q.id)), 3);
    expect(all).toHaveLength(10);
    expect(all.every((q) => q.tranche === 2)).toBe(true);
    // Done with 1 and 2 as well: tranche 3.
    expect(pick({}, new Set([...T1, ...T2].map((q) => q.id)), 3).every((q) => q.tranche === 3)).toBe(true);
  });

  it("puts the open tranche before any tranche above it", () => {
    const done = new Set(T1.slice(0, 44).map((q) => q.id));
    for (let seed = 1; seed <= 50; seed += 1) {
      const tranches = pick({}, done, seed).map((q) => q.tranche);
      expect(tranches.slice(1)).toEqual([...tranches.slice(1)].sort());
    }
  });

  it("with two tranches open, gives the lower one's stragglers at most five places, then the next one's", () => {
    const counts = { ...every(T1.slice(0, 45), 100), ...every(T1.slice(45), 60) };
    expect(openTranches(ALL, counts)).toEqual([1, 2]);
    for (let seed = 1; seed <= 50; seed += 1) {
      const sitting = pick(counts, new Set(), seed);
      expect(sitting).toHaveLength(10);
      expect(sitting.filter((q) => q.tranche === 1).length).toBe(5);
      expect(sitting.filter((q) => q.tranche === 3)).toEqual([]);
    }
  });

  it("asks a tranche's last questions even when they're all spicy", () => {
    const counts = Object.fromEntries(T1.map((q) => [q.id, q.style === "spicy" ? 95 : 100]));
    for (let seed = 1; seed <= 50; seed += 1) {
      const sitting = pick(counts, new Set(), seed);
      expect(sitting.filter((q) => q.tranche === 1)).toHaveLength(RULES.spicyMax);
      expect(sitting[0].style).toBe("standard");
    }
  });

  it("asks spicy questions first only when nothing else is left for this person", () => {
    const onlySpicy = ALL.filter((q) => q.style === "spicy");
    const sitting = pick({}, new Set(ALL.filter((q) => q.style === "standard").map((q) => q.id)), 5);
    expect(sitting).toHaveLength(10);
    expect(sitting.every((q) => onlySpicy.includes(q))).toBe(true);
  });

  it("is empty when every question has its people", () => {
    expect(pick(every(ALL, 100))).toEqual([]);
    expect(pick({}, new Set(ALL.map((q) => q.id)))).toEqual([]);
  });
});

describe("20,000 answers", () => {
  // People come one after another; some do a second sitting and some skip. The counts they're picked from are up to 25
  // people old, as a server instance's minute-long cache would make them.
  const simulate = () => {
    const counts: Record<string, number> = {};
    let seen: Record<string, number> = {};
    let answers = 0;
    let firstT3At = -1;
    let t1FullAt = -1;
    let t2Before90 = 0;
    let spreadAtHalf = -1;
    for (let person = 0; answers < 20_000; person += 1) {
      if (person % 25 === 0) seen = { ...counts };
      const done = new Set<string>();
      for (let sitting = 0; sitting < (person % 3 === 0 ? 2 : 1); sitting += 1) {
        const t1Before = trancheStates(T1, counts)[0].fill;
        const t1Left = T1.filter((q) => !done.has(q.id) && (seen[q.id] ?? 0) < RULES.peopleTarget).length;
        const picked = pickSitting({ questions: ALL, counts: seen, done, seed: person * 7 + sitting });
        if (t1Before < RULES.openNextAt && t1Left >= RULES.sitting && picked.some((q) => q.tranche === 2)) t2Before90 += 1;
        for (const q of picked) {
          done.add(q.id);
          if (q.tranche === 3 && firstT3At < 0) firstT3At = answers;
          if ((person * 31 + Number(q.id.slice(3))) % 10 === 0) continue; // skipped
          counts[q.id] = (counts[q.id] ?? 0) + 1;
          answers += 1;
          const t1 = trancheStates(T1, counts)[0];
          if (t1.full && t1FullAt < 0) t1FullAt = answers;
          if (spreadAtHalf < 0 && t1.fill >= 0.5) {
            const people = T1.map((x) => counts[x.id] ?? 0);
            spreadAtHalf = Math.max(...people) - Math.min(...people);
          }
        }
      }
    }
    return { counts, firstT3At, t1FullAt, t2Before90, spreadAtHalf };
  };

  it("fills tranche 1 evenly and first, opens tranche 2 at 90%, and asks tranche 3 only after", () => {
    const run = simulate();
    // Tranche 1 needs 5,000; a stale cache overshoots a little.
    expect(run.t1FullAt).toBeGreaterThan(0);
    expect(run.t1FullAt).toBeLessThan(6_000);
    expect(run.firstT3At).toBeGreaterThan(run.t1FullAt);
    // Nobody who still had ten of tranche 1 to answer got tranche 2 before it was 90% full.
    expect(run.t2Before90).toBe(0);
    // Half way, the most- and least-answered questions are close.
    expect(run.spreadAtHalf).toBeLessThanOrEqual(25);
    expect(trancheStates(T2, run.counts)[0].full).toBe(true);
  });
});
