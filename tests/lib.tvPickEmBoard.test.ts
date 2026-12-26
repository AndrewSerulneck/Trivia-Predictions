import { describe, expect, it, vi } from "vitest";
import {
  allTimeColumns,
  boardGamesOf,
  detectScoreFlashes,
  formatLeaderRecord,
  formatPoints,
  boardTileOf,
  pickedByLine,
  pickEmTitle,
  picksOpenText,
  prizeCardOf,
  scanGameOf,
  scoreSnapshotOf,
  tileShowsDay,
  TV_PICK_POINTS,
  tileViewOf,
} from "@/lib/tvPickEmBoard";
import type { TvPickEmGame } from "@/lib/tvSportsRelevance";
import { debugCarousel } from "@/lib/venueScreenCarouselShared";
import { PICKEM_POINTS_PER_CORRECT_PICK } from "@/lib/pickemPoints";

vi.mock("server-only", () => ({}));

const NOW = Date.parse("2026-11-24T02:00:00.000Z"); // Mon 9 PM ET, Tue 02:00Z

const game = (overrides: Partial<TvPickEmGame> = {}): TvPickEmGame => ({
  key: "g1",
  league: "NFL",
  homeTeam: "Seattle Seahawks",
  awayTeam: "Kansas City Chiefs",
  homeAbbr: "SEA",
  awayAbbr: "KC",
  startsAt: "2026-11-24T01:00:00.000Z",
  status: "live",
  homeScore: 17,
  awayScore: 21,
  periodLabel: "Q3 4:12",
  picks: 41,
  homePickPct: 39,
  ...overrides,
});

describe("tileViewOf", () => {
  it("shows a live game: abbreviations, scores, the leader and the pick split", () => {
    const view = tileViewOf(game());
    expect(view.statusText).toBe("Q3 4:12");
    expect(view.away).toEqual({ label: "KC", score: "21", lead: true, pickPct: 61 });
    expect(view.home).toEqual({ label: "SEA", score: "17", lead: false, pickPct: 39 });
  });

  it("never shows an unknown score as 0, and leads nobody on a level or unknown score", () => {
    const unknown = tileViewOf(game({ awayScore: null, homeScore: null, status: "scheduled", periodLabel: null }));
    expect(unknown.away.score).toBe("–");
    expect(unknown.home.score).toBe("–");
    expect(unknown.statusText).toBeNull();
    expect(unknown.away.lead || unknown.home.lead).toBe(false);
    const level = tileViewOf(game({ awayScore: 14, homeScore: 14 }));
    expect(level.away.lead || level.home.lead).toBe(false);
  });

  it("marks the winner of a final, and falls back to the team name without an abbreviation", () => {
    const view = tileViewOf(game({ status: "final", awayScore: 20, homeScore: 27, homeAbbr: null }));
    expect(view.statusText).toBe("Final");
    expect(view.home.lead).toBe(true);
    expect(view.home.label).toBe("Seattle Seahawks");
  });

  it("falls back to Live when a live game has no period label", () => {
    expect(tileViewOf(game({ periodLabel: null })).statusText).toBe("Live");
  });
});

describe("board helpers", () => {
  it("the board is the first four ranked games", () => {
    const games = debugCarousel("sunday", NOW).pickEm?.games ?? [];
    expect(games.length).toBeGreaterThan(4);
    expect(boardGamesOf(games)).toEqual(games.slice(0, 4));
  });

  it("titles the screen by league and week, and plainly when leagues are mixed", () => {
    const nfl = [game(), game({ key: "g2" })];
    expect(pickEmTitle(nfl, "Week 17")).toBe("NFL Pick 'Em · Week 17");
    expect(pickEmTitle(nfl, null)).toBe("NFL Pick 'Em");
    expect(pickEmTitle([game({ league: "NBA" })], "Week 17")).toBe("NBA Pick 'Em");
    expect(pickEmTitle([game({ league: "NBA" }), game({ key: "g2", league: "NHL" })], null)).toBe("Pick 'Em");
  });

  it("formats records and points", () => {
    expect(formatLeaderRecord({ wins: 9, losses: 3 })).toBe("9–3");
    expect(formatPoints(48210)).toBe("48,210");
    expect(formatPoints(950)).toBe("950");
  });

  it("splits the all-time list into two columns of five, never more than ten", () => {
    const entries = Array.from({ length: 12 }, (_, i) => ({ rank: i + 1, username: `P${i + 1}`, points: 100 - i }));
    const { left, right } = allTimeColumns(entries);
    expect(left.map((e) => e.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(right.map((e) => e.rank)).toEqual([6, 7, 8, 9, 10]);
    expect(allTimeColumns(entries.slice(0, 3)).right).toEqual([]);
  });
});

describe("detectScoreFlashes", () => {
  const before = [game()];

  it("flashes nothing on the first look", () => {
    expect(detectScoreFlashes(null, before)).toEqual([]);
  });

  it("flashes the side that scored, with the points and the venue's pick share", () => {
    const [flash] = detectScoreFlashes(scoreSnapshotOf(before), [game({ awayScore: 28, homePicks: 16, awayPicks: 25 })]);
    expect(flash).toMatchObject({ gameKey: "g1", side: "away", ribbon: "KC +7", caption: "61% here picked KC" });
    expect(flash?.token).toBe("pickem-score:g1:28-17");
  });

  it("says who scored when the venue has no picks on the game", () => {
    const quiet = [game({ picks: 0, homePickPct: null })];
    const [flash] = detectScoreFlashes(scoreSnapshotOf(quiet), [game({ homeScore: 20, picks: 0, homePickPct: null })]);
    expect(flash?.caption).toBe("SEA scores");
  });

  it("does not flash an unchanged poll, a new game, an unknown earlier score, or a game off the board", () => {
    expect(detectScoreFlashes(scoreSnapshotOf(before), before)).toEqual([]);
    expect(detectScoreFlashes(scoreSnapshotOf([]), before)).toEqual([]);
    expect(detectScoreFlashes(scoreSnapshotOf([game({ awayScore: null, homeScore: null })]), before)).toEqual([]);
    const games = ["a", "b", "c", "d", "e"].map((key) => game({ key }));
    const bumped = games.map((g) => (g.key === "e" ? { ...g, awayScore: 99 } : g));
    expect(detectScoreFlashes(scoreSnapshotOf(games), bumped)).toEqual([]);
  });

  it("does not flash a score that went down (a correction)", () => {
    expect(detectScoreFlashes(scoreSnapshotOf(before), [game({ awayScore: 14 })])).toEqual([]);
  });
});

// docs/tv-pickem-channel-plan.md Phase 5: the Pick 'Em screen's words.
const open = (overrides: Partial<TvPickEmGame> = {}): TvPickEmGame =>
  game({
    status: "scheduled",
    startsAt: "2026-11-29T18:00:00.000Z",
    homeScore: null,
    awayScore: null,
    periodLabel: null,
    pickable: true,
    picks: 3,
    homePicks: 1,
    awayPicks: 2,
    homePickPct: 33,
    ...overrides,
  });

describe("before kickoff: picks, never a score (P1, P2)", () => {
  it("counts each side under 10 picks, the side with more marked", () => {
    const tile = boardTileOf(open());
    expect(tile.showsPicks).toBe(true);
    expect([tile.away.count, tile.home.count]).toEqual(["2", "1"]);
    expect([tile.away.counted, tile.away.more, tile.home.more]).toEqual([true, true, false]);
    expect(tile.note).toBeNull();
    expect(tile.ask).toBe(false);
  });

  it("shows percentages and the total from 10 picks", () => {
    const tile = boardTileOf(open({ picks: 14, homePicks: 5, awayPicks: 9, homePickPct: 36 }));
    expect([tile.away.count, tile.home.count, tile.away.counted]).toEqual(["64%", "36%", false]);
    expect(tile.note).toBe("14 picks");
    expect(boardTileOf(open({ picks: 9, homePicks: 4, awayPicks: 5 })).away.count).toBe("5");
  });

  it("asks only for a real 0 on a game still open", () => {
    const none = { picks: 0, homePicks: 0, awayPicks: 0, homePickPct: null };
    expect(boardTileOf(open(none))).toMatchObject({ ask: true, away: { count: null } });
    expect(boardTileOf(open({ ...none, pickable: false }))).toMatchObject({ ask: false });
    expect(boardTileOf(open({ picks: null, homePicks: null, awayPicks: null }))).toMatchObject({ ask: false, away: { count: null } });
    // An answer from before the field existed offers nothing.
    expect(boardTileOf(open({ ...none, pickable: undefined })).ask).toBe(false);
    // One side empty is still a real count.
    expect(boardTileOf(open({ picks: 2, homePicks: 0, awayPicks: 2 })).home.count).toBe("0");
  });

  it("says picks are closed only when the server says the window shut", () => {
    expect(boardTileOf(open({ pickable: false, picksClosed: true })).note).toBe("Picks closed");
    expect(boardTileOf(open({ pickable: false })).note).toBeNull();
  });

  it("writes each side's spread", () => {
    const tile = boardTileOf(open({ homeSpread: -3.5 }));
    expect([tile.away.spread, tile.home.spread]).toEqual(["+3.5", "\u22123.5"]);
    expect(boardTileOf(open({ homeSpread: 0 })).away.spread).toBe("Even");
    expect(boardTileOf(open()).home.spread).toBeNull();
  });

  it("names the day on a later game, and on all of them while nothing has started", () => {
    const later = open({ upcoming: true });
    const today = open({ key: "g2" });
    expect(tileShowsDay(today, [today, later])).toBe(true);
    expect(tileShowsDay(today, [today, game({ key: "live" })])).toBe(false);
    expect(tileShowsDay(later, [later, game({ key: "live" })])).toBe(true);
  });
});

describe("after kickoff: who picked whom", () => {
  it("names two and counts the rest, so 'and 3 more' survives long names (P18)", () => {
    expect(pickedByLine(["Maya"], 1, "KC", false)).toBe("Maya picked KC");
    expect(pickedByLine(["Maya", "Dre"], 2, "KC", false)).toBe("Maya and Dre picked KC");
    expect(pickedByLine(["Maya", "Dre"], 5, "KC", false)).toBe("Maya, Dre and 3 more picked KC");
    expect(pickedByLine(["Christopher_Montgomery", "BartholomewTheThird"], 5, "DAL", false)).toBe(
      "Christophe…, Bartholome… and 3 more",
    );
    expect(pickedByLine([], 2, "KC", false)).toBe("2 picked KC");
    expect(pickedByLine(undefined, 0, "KC", false)).toBeNull();
    expect(pickedByLine(undefined, null, "KC", false)).toBeNull();
  });

  it("says 'got it right' only on the side the app graded won, not on whoever scored more", () => {
    const final = game({ status: "final", awayScore: 28, homeScore: 27, homePicks: 1, awayPicks: 1, awayNames: ["Maya"], homeNames: ["Sam"] });
    // A spread: the away side won the game, the home side won the picks.
    const tile = boardTileOf({ ...final, rightSide: "home", homeSpread: 3.5 });
    expect(tile.home).toMatchObject({ who: "Sam got it right", right: true, lead: false });
    expect(tile.away).toMatchObject({ who: "Maya picked KC", right: false, lead: true });
    // Not graded yet: nobody is called right.
    expect(boardTileOf(final).away.who).toBe("Maya picked KC");
  });

  it("never shows names or who-lines before kickoff, even if they arrived", () => {
    expect(boardTileOf(open({ awayNames: ["Maya"] })).away.who).toBeNull();
  });
});

describe("the prize, the code and the wait", () => {
  it("shows the prize, else what a right pick pays", () => {
    expect(prizeCardOf({ headline: "Free Appetizer", how: "Most picks right this week" }).won).toBe(true);
    expect(prizeCardOf(null)).toEqual({ headline: "10 points", how: "for every right pick", won: false });
    expect(TV_PICK_POINTS).toBe(PICKEM_POINTS_PER_CORRECT_PICK);
  });

  it("opens the server's game, else the board's first", () => {
    expect(scanGameOf("pickem", [game()])).toBe("pickem");
    expect(scanGameOf(null, [game()])).toBe("nfl-pickem");
    expect(scanGameOf(undefined, [game({ league: "NBA" })])).toBe("pickem");
  });

  it("says when picks open: a time today, tomorrow, a day this week, else a date", () => {
    const now = new Date(2026, 10, 23, 12, 0).getTime(); // Monday noon, the TV's clock
    const at = (days: number, hour = 9) => new Date(2026, 10, 23 + days, hour, 0).toISOString();
    expect(picksOpenText(at(0, 18), now)).toBe("Picks open 6:00 PM");
    expect(picksOpenText(at(1), now)).toBe("Picks open tomorrow");
    expect(picksOpenText(at(2), now)).toBe("Picks open Wednesday");
    expect(picksOpenText(at(9), now)).toBe("Picks open Dec 2");
    expect(picksOpenText(at(-1), now)).toBeNull();
    expect(picksOpenText(null, now)).toBeNull();
  });
});

describe("the flash follows the same counting rule (P2)", () => {
  const under = game({ picks: 8, homePicks: 3, awayPicks: 5, homePickPct: 38 });
  it("counts players under 10 picks, and says only who scored when nobody picked them", () => {
    const [flash] = detectScoreFlashes(scoreSnapshotOf([under]), [{ ...under, awayScore: 28 }]);
    expect(flash?.caption).toBe("5 here picked KC");
    const nobody = { ...under, picks: 3, homePicks: 3, awayPicks: 0, homePickPct: 100 };
    const [quiet] = detectScoreFlashes(scoreSnapshotOf([nobody]), [{ ...nobody, awayScore: 28 }]);
    expect(quiet?.caption).toBe("KC scores");
  });
});
