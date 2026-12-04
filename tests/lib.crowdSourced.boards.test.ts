import { describe, expect, it } from "vitest";
import { seededRandom } from "@/lib/crowdSourced/random";
import { boardAnswers, boardPoints, isPlayableBoard } from "@/lib/crowdSourced/scoring";
import { selectBoards } from "@/lib/crowdSourced/selectBoards";
import type { Board } from "@/lib/crowdSourced/types";
import { makeBoard } from "@/tests/helpers/crowdSourcedSim";

const points = (people: number[], asked: number): number[] => Object.values(boardPoints(makeBoard("b", people, { people: asked })));

describe("points", () => {
  it("are each answer's rounded share of the crowd", () => {
    expect(points([18, 12, 9, 4], 63)).toEqual([29, 19, 14, 6]);
    expect(points([1, 1, 1, 1], 4)).toEqual([25, 25, 25, 25]);
  });
  it("never total more than 100, never drop below 1, and stay equal for equal counts", () => {
    expect(points([81, 119], 200)).toEqual([59, 40]);
    const random = seededRandom(3);
    for (let i = 0; i < 20_000; i += 1) {
      const people = Array.from({ length: 4 + Math.floor(random() * 4) }, () => 1 + Math.floor(random() ** 3 * 400));
      const asked = people.reduce((a, b) => a + b, 0) + (random() < 0.5 ? 0 : Math.floor(random() * 50));
      const board = makeBoard("b", people, { people: asked });
      const worth = boardPoints(board);
      const list = boardAnswers(board);
      expect(Object.values(worth).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
      list.forEach((a, n) => {
        expect(Number.isInteger(worth[a.id]) && worth[a.id] >= 1).toBe(true);
        if (n > 0 && a.people === list[n - 1].people) expect(worth[a.id]).toBe(worth[list[n - 1].id]);
        if (n > 0) expect(worth[a.id]).toBeLessThanOrEqual(worth[list[n - 1].id]);
      });
    }
  });
});

describe("playable boards", () => {
  it.each<[string, Board, boolean]>([
    ["four answers", makeBoard("b", [4, 3, 2, 1]), true],
    ["three answers", makeBoard("b", [4, 3, 2]), false],
    ["a fourth answer nobody gave", makeBoard("b", [4, 3, 2, 0]), false],
    ["four people asked, one answer each", makeBoard("b", [1, 1, 1, 1], { people: 4 }), true],
    ["more answers than people", makeBoard("b", [4, 3, 2, 1], { people: 9 }), false],
    ["part people", makeBoard("b", [4, 3, 2, 1.5]), false],
  ])("%s: %s", (_, board, ok) => expect(isPlayableBoard(board)).toBe(ok));

  it("plays the seven most popular", () => {
    const board = makeBoard("b", [1, 9, 2, 8, 3, 7, 4, 6]);
    expect(boardAnswers(board).map((a) => a.people)).toEqual([9, 8, 7, 6, 4, 3, 2]);
  });
});

describe("selectBoards", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const NOW = 1_000 * DAY;
  // Like the starter list: seven standard topics and seven spicy ones.
  const pool = (perTopic: number): Board[] =>
    Array.from({ length: 14 }, (_, t) =>
      Array.from({ length: perTopic }, (_x, i) =>
        makeBoard(`t${t}q${i}`, [4, 3, 2, 1], { topic: `t${t}`, style: t < 7 ? "standard" : "spicy" })),
    ).flat();
  const all = (s: ReturnType<typeof selectBoards>): Board[] => (s ? [...s.boards, ...s.closingBoards] : []);

  it("picks five boards, three Closing Time questions and a tiebreaker, one per topic, half spicy", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const s = selectBoards(pool(3), {}, seed, NOW);
      expect(s?.boards).toHaveLength(5);
      expect(s?.closingBoards).toHaveLength(4);
      expect(new Set(all(s).map((b) => b.topic)).size).toBe(9);
      expect(all(s).slice(0, 8).filter((b) => b.style === "spicy")).toHaveLength(4);
    }
  });
  it("is the same for the same seed, whatever order the pool comes in", () => {
    expect(selectBoards(pool(3), {}, 5, NOW)).toEqual(selectBoards([...pool(3)].reverse(), {}, 5, NOW));
    expect(selectBoards(pool(3), {}, 5, NOW)).not.toEqual(selectBoards(pool(3), {}, 6, NOW));
  });
  it("avoids what these players saw in the last 60 days", () => {
    const boards = pool(2);
    const seen = Object.fromEntries(boards.filter((b) => b.id.endsWith("q0")).map((b) => [b.id, NOW - 59 * DAY]));
    for (let seed = 1; seed <= 50; seed += 1) expect(all(selectBoards(boards, seen, seed, NOW)).every((b) => b.id.endsWith("q1"))).toBe(true);
    const old = Object.fromEntries(boards.filter((b) => b.id.endsWith("q0")).map((b) => [b.id, NOW - 61 * DAY]));
    expect(all(selectBoards(boards, old, 1, NOW)).some((b) => b.id.endsWith("q0"))).toBe(true);
  });
  it("then takes the least recently seen", () => {
    const boards = pool(2);
    const seen = Object.fromEntries(boards.map((b) => [b.id, b.id.endsWith("q0") ? NOW - 2 * DAY : NOW - DAY]));
    expect(all(selectBoards(boards, seen, 1, NOW)).every((b) => b.id.endsWith("q0"))).toBe(true);
  });
  it("repeats a topic only when there aren't enough", () => {
    const narrow = pool(3).filter((b) => ["t0", "t1", "t7", "t8"].includes(b.topic));
    expect(new Set(all(selectBoards(narrow, {}, 1, NOW)).map((b) => b.topic)).size).toBe(4);
    expect(new Set(all(selectBoards(narrow, {}, 1, NOW)).map((b) => b.id)).size).toBe(9);
  });
  it("plays eight boards without a tiebreaker, and refuses seven", () => {
    const eight = pool(1).slice(0, 8);
    expect(selectBoards(eight, {}, 1, NOW)?.closingBoards).toHaveLength(3);
    expect(selectBoards(eight.slice(1), {}, 1, NOW)).toBeNull();
  });
  it("skips boards that can't be played", () => {
    const boards = [...pool(1), makeBoard("bad", [4, 3, 2], { topic: "new" })];
    for (let seed = 1; seed <= 50; seed += 1) expect(all(selectBoards(boards, {}, seed, NOW)).some((b) => b.id === "bad")).toBe(false);
  });
});
