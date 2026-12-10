import { describe, expect, it } from "vitest";
import type { NightGame, NightGameResult, NightTeam } from "@/lib/crowdSourced/nights/shapes";
import { standings } from "@/lib/crowdSourced/nights/standings";
import { NIGHT_PRIZE_MIN_PLAYERS_MESSAGE, decideNightPrize, type PrizeMember, type PrizeNight } from "@/lib/crowdSourcedPrizes";
import { REWARD_MIN_PLAYERS_MAX } from "@/lib/rankedPlaceRewards";

// Who a Crowd Sourced game night pays (docs/crowd-sourced-plan.md §9, Phase 14).

const member = (userId: string, joinedAtMs = 0, rest: Partial<PrizeMember> = {}): PrizeMember => ({
  userId, team: userId[0], answered: 3, live: true, joinedAtMs, ...rest,
});
const A = [member("a1", 1), member("a2", 2), member("a3", 3)];
const B = [member("b1", 1), member("b2", 2)];
const ALL = [...A, ...B];
type Row = PrizeNight["standings"][number];
const row = (team: string, place: number, more: Partial<Row> = {}): Row => ({ team, place, games: 3, finished: 3, walkedOut: 0, ...more });
/** Teams a and b: `winners` first (level), the other second. Nobody won: nobody played. */
const night = (winners: string[], rest: Partial<PrizeNight> = {}): PrizeNight => ({
  reason: "played",
  standings: ["a", "b"].map((team) => (winners.length ? row(team, winners.includes(team) ? 1 : 2) : row(team, 1, { games: 0, finished: 0 }))),
  players: 5,
  ...rest,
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

  it("pays the best-placed team that finished two of its three games and walked out of none (CR2.5, D88)", () => {
    const night2 = (a: Partial<Row>, b: Partial<Row> = {}) => night(["a"], { standings: [row("a", 1, a), row("b", 2, b)] });
    expect(decideNightPrize(night2({ finished: 2 }), ALL, terms), "its opponents left: paid").toMatchObject({ winners: ["a1", "a2", "a3"] });
    expect(decideNightPrize(night2({ finished: 2, walkedOut: 1 }), ALL, terms), "it left one: the next team").toMatchObject({ winners: ["b1", "b2"] });
    expect(decideNightPrize(night2({ finished: 1 }), ALL, terms), "one finished isn't enough").toMatchObject({ winners: ["b1", "b2"] });
    expect(decideNightPrize(night2({ games: 2, finished: 2 }), ALL, terms), "it came late").toMatchObject({ winners: ["b1", "b2"] });
    expect(decideNightPrize(night2({ finished: 2, walkedOut: 1 }, { finished: 1 }), ALL, terms), "nobody qualifies").toEqual({ kind: "no_contest" });
    expect(decideNightPrize(night(["a"], { standings: [{ team: "a", place: 1, games: 3, finished: 2 }] }), ALL, terms), "a night stored before CR2.5: none walked out")
      .toMatchObject({ winners: ["a1", "a2", "a3"] });
    expect(decideNightPrize(night(["a"], { standings: [] }), ALL, terms)).toEqual({ kind: "no_contest" });
  });

  it("level teams that qualify are paid together, whichever place they share", () => {
    const standings = [row("c", 1, { walkedOut: 1, finished: 2 }), row("a", 2), row("b", 2)];
    expect(decideNightPrize(night([], { standings }), ALL, terms)).toEqual({ kind: "paid", winners: ["a1", "b1", "a2", "b2", "a3"], unpaid: [] });
    expect(decideNightPrize(night([], { standings: [row("a", 1), row("b", 1, { walkedOut: 1, finished: 2 })] }), ALL, terms), "one of a tie left a game")
      .toMatchObject({ winners: ["a1", "a2", "a3"] });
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
    const given = night(["b", "a"]);
    const table = Object.freeze([...given.standings].reverse());
    const before = JSON.stringify([rows, table]);
    decideNightPrize({ ...given, standings: table }, rows, terms);
    expect(JSON.stringify([rows, table])).toBe(before);
  });
});

// CR2's probes R, S and T (F20), on the night's own standings: one walkout, one late team or one dropped game used to leave
// nobody at the bar with the Prize.
describe("what a team must have played (CR2.5, F20)", () => {
  const team = (id: string, name: number, target = 3): NightTeam => ({ id, name, target, byes: 0, outRound: 0 });
  const game = (id: string, round: number, a: string, b: string, x: number, y: number, more: Partial<NightGameResult> = {}): NightGame =>
    ({ id, round, teams: [a, b], extraFor: null, result: { reason: "played", scores: [x, y], closing: [0, 0], stayed: null, ...more } });
  const pair = (t: string): PrizeMember[] => [1, 2].map((n) => member(`${t}${n}`, n, { team: t }));
  const decide = (games: NightGame[], teams: NightTeam[]) =>
    decideNightPrize({ reason: "played", standings: standings({ games, teams }), players: 8 }, teams.flatMap((t) => pair(t.id)), terms);
  const four = [team("a", 0), team("b", 1), team("c", 2), team("d", 3)];

  it("T: the winners' last opponents shut their phones in Closing Time: the winners are paid", () => {
    const g = [game("1", 1, "a", "b", 300, 200), game("2", 2, "a", "c", 300, 100), game("3", 3, "a", "d", 290, 100, { reason: "forfeit", stayed: "a" }),
      game("4", 3, "b", "c", 100, 90)];
    expect(decide(g, four)).toMatchObject({ kind: "paid", winners: ["a1", "a2"] });
  });

  it("R: a team lifted to first by its average after a walkout, with two finished, is paid; R2: with one finished, the next team is", () => {
    const r = [game("1", 1, "a", "b", 300, 200), game("2", 1, "c", "d", 320, 100), game("3", 2, "a", "c", 300, 320), game("4", 2, "b", "d", 200, 100),
      game("5", 3, "a", "d", 300, 100), game("6", 3, "c", "b", 40, 20, { reason: "forfeit", stayed: "c" })];
    expect(standings({ games: r, teams: four })[0]).toMatchObject({ team: "c", finished: 2 });
    expect(decide(r, four)).toMatchObject({ winners: ["c1", "c2"] });
    const r2 = r.map((g) => (g.id === "2" ? { ...g, result: { ...g.result!, reason: "forfeit" as const, stayed: "c" } } : g));
    expect(standings({ games: r2, teams: four })[0]).toMatchObject({ team: "c", finished: 1 });
    expect(decide(r2, four), "two forfeits aren't enough").toMatchObject({ winners: ["a1", "a2"] });
  });

  it("S: a team that came late can't collect, and doesn't block who can (S2)", () => {
    const s = [game("1", 1, "a", "b", 100, 90), game("2", 2, "a", "c", 100, 400), game("3", 3, "b", "c", 80, 400)];
    const late = [team("a", 0), team("b", 1), team("c", 2, 2)];
    expect(decide(s, late), "nobody has three games").toEqual({ kind: "no_contest" });
    expect(decide([...s, game("4", 3, "a", "b", 100, 50)], late)).toMatchObject({ winners: ["a1", "a2"] });
  });

  it("a team that walked out of its first game and won the other two isn't paid: the best team that stayed is", () => {
    const g = [game("1", 1, "a", "b", 10, 90, { reason: "forfeit", stayed: "b" }), game("2", 1, "c", "d", 300, 100), game("3", 2, "a", "c", 500, 200),
      game("4", 2, "b", "d", 200, 100), game("5", 3, "a", "d", 500, 100), game("6", 3, "b", "c", 100, 300)];
    expect(standings({ games: g, teams: four })[0]).toMatchObject({ team: "a", finished: 2, walkedOut: 1 });
    expect(decide(g, four)).toMatchObject({ winners: ["c1", "c2"] });
  });

  it("a game both teams left (the Wi-Fi) isn't a walkout", () => {
    const g = [game("1", 1, "a", "b", 300, 200), game("2", 2, "a", "b", 50, 40, { reason: "abandoned" }), game("3", 3, "a", "b", 300, 100)];
    expect(decide(g, [team("a", 0), team("b", 1)])).toMatchObject({ winners: ["a1", "a2"] });
  });
});
