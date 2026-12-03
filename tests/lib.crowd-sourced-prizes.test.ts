import { describe, expect, it } from "vitest";
import { NIGHT_PRIZE_MIN_PLAYERS_MESSAGE, decideNightPrize, type PrizeMember, type PrizeNight } from "@/lib/crowdSourcedPrizes";
import { REWARD_MIN_PLAYERS_MAX } from "@/lib/rankedPlaceRewards";

// Who a Crowd Sourced game night pays (docs/crowd-sourced-plan.md §9, Phase 14).

const member = (userId: string, joinedAtMs = 0, rest: Partial<PrizeMember> = {}): PrizeMember => ({
  userId, team: userId[0], answered: 3, live: true, joinedAtMs, ...rest,
});
const A = [member("a1", 1), member("a2", 2), member("a3", 3)];
const B = [member("b1", 1), member("b2", 2)];
const ALL = [...A, ...B];
const night = (winners: string[], rest: Partial<PrizeNight> = {}): PrizeNight => ({
  reason: "played", winners, standings: [{ team: "a", finished: 3 }, { team: "b", finished: 3 }], players: 5, ...rest,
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

  it("doesn't pay a latecomer, a silent seat or someone who walked out, but lets a player leave once their games are done", () => {
    const rows = [
      member("a1", 1, { answered: 1 }),
      member("a2", 2, { answered: 2 }),
      member("a3", 3, { answered: 2, live: false }),
      member("a4", 4, { answered: 3, live: false }),
      member("a5", 0, { answered: 0 }),
    ];
    expect(decideNightPrize(night(["a"]), rows, terms)).toMatchObject({ winners: ["a4", "a2"] });
    expect(decideNightPrize(night(["a"]), [member("a1", 1, { answered: 1 }), ...B], terms)).toEqual({ kind: "paid", winners: [], unpaid: [] });
  });

  it("honours the minimum with the night's own count of people who answered, not the rows (CR2.2, F18, F22)", () => {
    expect(decideNightPrize(night(["a"], { players: 6 }), ALL, { ...terms, minPlayers: 7 })).toEqual({ kind: "below_minimum", players: 6 });
    expect(decideNightPrize(night(["a"], { players: 6 }), ALL, { ...terms, minPlayers: 6 })).toMatchObject({ kind: "paid" });
    // A loser who deleted their account has no row, and still counts; ten seats with two who answered don't make ten.
    expect(decideNightPrize(night(["a"], { players: 2 }), [...ALL, ...Array.from({ length: 8 }, (_, i) => member(`b${i + 3}`, 9, { answered: 0 }))], { ...terms, minPlayers: 10 }))
      .toEqual({ kind: "below_minimum", players: 2 });
    for (const players of [Number.NaN, undefined]) {
      expect(decideNightPrize(night(["a"], { players } as never), ALL, { ...terms, minPlayers: 2 }), String(players)).toMatchObject({ kind: "below_minimum" });
    }
    expect(decideNightPrize(night(["a"], { players: 0 }), ALL, terms), "no minimum: no count needed").toMatchObject({ kind: "paid" });
  });

  it("most games answered first, then the earliest seat: sitting down early elsewhere reserves nothing (CR2.2, F21)", () => {
    const rows = [member("a9", 0, { answered: 2 }), member("a1", 1), member("a3", 3), member("b1", 1), member("b2", 2, { answered: 2 })];
    expect(decideNightPrize(night(["a"]), rows, { ...terms, maxWinners: 2 })).toEqual({ kind: "paid", winners: ["a1", "a3"], unpaid: ["a9"] });
    expect(decideNightPrize(night(["a", "b"]), rows, { ...terms, maxWinners: 3 }), "tied teams still take turns").toMatchObject({ winners: ["a1", "b1", "a3"], unpaid: ["b2", "a9"] });
  });

  it("the night Prize's minimum message names the shared maximum", () => {
    expect(NIGHT_PRIZE_MIN_PLAYERS_MESSAGE).toBe(`Minimum players must be a whole number from 4 to ${REWARD_MIN_PLAYERS_MAX}.`);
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
