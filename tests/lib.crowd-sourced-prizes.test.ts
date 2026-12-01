import { describe, expect, it } from "vitest";
import { decideNightPrize, type PrizeMember, type PrizeNight } from "@/lib/crowdSourcedPrizes";

// Who a Crowd Sourced game night pays (docs/crowd-sourced-plan.md §9, Phase 14).

const member = (userId: string, joinedAtMs = 0, rest: Partial<PrizeMember> = {}): PrizeMember => ({
  userId, team: userId[0], games: 3, live: true, joinedAtMs, ...rest,
});
const A = [member("a1", 1), member("a2", 2), member("a3", 3)];
const B = [member("b1", 1), member("b2", 2)];
const ALL = [...A, ...B];
const night = (winners: string[], rest: Partial<PrizeNight> = {}): PrizeNight => ({
  reason: "played", winners, standings: [{ team: "a", finished: 3 }, { team: "b", finished: 3 }], ...rest,
});
const terms = { maxWinners: 5, minPlayers: null };

describe("decideNightPrize", () => {
  it("pays everyone on the winning team, and nobody else", () => {
    expect(decideNightPrize(night(["a"]), ALL, terms)).toEqual({ kind: "paid", winners: ["a1", "a2", "a3"], unpaid: [] });
  });

  it("pays both teams of a tie, in turn", () => {
    expect(decideNightPrize(night(["b", "a"]), ALL, terms)).toEqual({ kind: "paid", winners: ["a1", "b1", "a2", "b2", "a3"], unpaid: [] });
  });

  it("never pays more than the partner's maximum, earliest seats first", () => {
    expect(decideNightPrize(night(["a"]), ALL, { ...terms, maxWinners: 2 })).toEqual({ kind: "paid", winners: ["a1", "a2"], unpaid: ["a3"] });
    expect(decideNightPrize(night(["a", "b"]), ALL, { ...terms, maxWinners: 3 })).toMatchObject({ winners: ["a1", "b1", "a2"], unpaid: ["b2", "a3"] });
    for (const maxWinners of [0, -1, Number.NaN, Infinity]) {
      expect(decideNightPrize(night(["a"]), ALL, { ...terms, maxWinners }), String(maxWinners)).toMatchObject({ winners: [] });
    }
  });

  it("is the same whatever order the rows come in, so paying again pays the same people", () => {
    const once = decideNightPrize(night(["a", "b"]), ALL, { ...terms, maxWinners: 3 });
    expect(decideNightPrize(night(["b", "a"]), [...ALL].reverse(), { ...terms, maxWinners: 3 })).toEqual(once);
  });

  it("pays nothing for a night that wasn't played, or that nobody won", () => {
    for (const reason of ["cancelled", "no_show", ""]) expect(decideNightPrize(night(["a"], { reason }), ALL, terms), reason).toEqual({ kind: "no_contest" });
    expect(decideNightPrize(night([]), ALL, terms)).toEqual({ kind: "no_contest" });
  });

  it("pays only a team with three games played to the end: forfeits hand nobody a Prize", () => {
    const standings = [{ team: "a", finished: 2 }, { team: "b", finished: 3 }];
    expect(decideNightPrize(night(["a"], { standings }), ALL, terms)).toEqual({ kind: "no_contest" });
    expect(decideNightPrize(night(["a", "b"], { standings }), ALL, terms)).toMatchObject({ winners: ["b1", "b2"] });
    expect(decideNightPrize(night(["a"], { standings: [] }), ALL, terms)).toEqual({ kind: "no_contest" });
  });

  it("doesn't pay a latecomer or someone who walked out, but lets a player leave once their games are done", () => {
    const rows = [
      member("a1", 1, { games: 1 }),
      member("a2", 2, { games: 2 }),
      member("a3", 3, { games: 2, live: false }),
      member("a4", 4, { games: 3, live: false }),
    ];
    expect(decideNightPrize(night(["a"]), rows, terms)).toMatchObject({ winners: ["a2", "a4"] });
    expect(decideNightPrize(night(["a"]), [member("a1", 1, { games: 1 }), ...B], terms)).toEqual({ kind: "paid", winners: [], unpaid: [] });
  });

  it("honours the minimum players, counting everyone who had a seat, each person once", () => {
    const rows = [...ALL, member("b3", 3, { games: 0 }), member("a1", 9, { team: "b" }), member("b4", 4, { games: 1, live: false })];
    expect(decideNightPrize(night(["a"]), rows, { ...terms, minPlayers: 7 })).toEqual({ kind: "below_minimum", players: 6 });
    expect(decideNightPrize(night(["a"]), rows, { ...terms, minPlayers: 6 })).toMatchObject({ kind: "paid" });
  });

  it("pays a person once, even if the rows have them on both winning teams", () => {
    const rows = [...ALL, member("a1", 9, { team: "b" })];
    expect(decideNightPrize(night(["a", "b"]), rows, { ...terms, maxWinners: 10 })).toMatchObject({ winners: ["a1", "b1", "a2", "b2", "a3"] });
  });

  it("changes nothing it was given", () => {
    const rows = Object.freeze([...ALL].reverse());
    const winners = Object.freeze(["b", "a"]) as string[];
    const before = JSON.stringify([rows, winners]);
    decideNightPrize(night(winners), rows, terms);
    expect(JSON.stringify([rows, winners])).toBe(before);
  });
});
