// The idle carousel's data shape (docs/fire-tv-app-plan.md D20, Phase 9) and its `?mode=` fixtures. Pure, so the
// TV components, Try demo and the debug modes can all use it; the reads live in lib/venueScreenCarousel.ts.

import type { GameScanGame } from "@/lib/gameScan";
import type { TvPickEmGame, TvPickEmLeader } from "@/lib/tvSportsRelevance";

export type TvAllTimeEntry = { rank: number; username: string; points: number };

export type TvPrize = {
  id: string;
  /** "Free Appetizer", "$25 Gift Card" (on screen these are always called Prizes). */
  prize: string;
  /** The partner's name for the prize challenge. */
  name: string;
  /** Points a player needs, for a points-target prize; null otherwise. */
  pointsRequired: number | null;
};

/** The prize on the Pick 'Em screen: "Free Appetizer", and how to win it ("Most picks right this week"). */
export type TvPickEmPrize = { headline: string; how: string };

export type TvPickEmData = {
  games: TvPickEmGame[];
  leaders: TvPickEmLeader[] | null;
  // docs/tv-pickem-channel-plan.md Phase 3. Optional: an answer from before it, and the older fixtures, don't have them.
  /** A prize a player can still win on these games; null when there is none, or it is unknown. */
  prize?: TvPickEmPrize | null;
  /** The game the "scan to pick" code opens: the prize's if it has a game to pick, else the first game to pick's. */
  pickGame?: GameScanGame | null;
  /** With nothing to pick: when the next picks open, if known. Null while something can be picked. */
  opensAt?: string | null;
  /** The NFL week on the board ("Week 17"), for the title; null when there is none. */
  nflWeek?: string | null;
};

/** Try demo's made-up bar: its screens never put this id in a QR (there is no such bar to open). */
export const TV_DEMO_VENUE_ID = "demo";

export type VenueScreenCarouselData = {
  /**
   * Today's games, ranked (D18), at most TV_SPORTS_MAX_GAMES. The board is the first TV_PICKEM_BOARD_SIZE; the
   * ticker is `tvTickerGames(games, boardOnScreen)`. `leaders` is today's Pick 'Em top 5 here (null: nobody has a
   * settled pick yet, or unknown). Null when there are no games today, or they are unknown: slide 2 is skipped.
   */
  pickEm: TvPickEmData | null;
  /** Top 10 by all-time points; null when fewer than 3 players have points, or unknown (D11): slide 3 skipped. */
  allTimeLeaderboard: TvAllTimeEntry[] | null;
  /** Active prizes, at most 3; null when unknown. Empty or null: slide 4 skipped. */
  prizes: TvPrize[] | null;
  /**
   * Players here can start a Crowd Sourced game (docs/crowd-sourced-tv-display-plan.md D11): the "Play Crowd Sourced"
   * slide. Set by the display read, never by the carousel's own reads; absent or false: skipped.
   */
  crowdSourced?: boolean;
};

export const EMPTY_CAROUSEL: VenueScreenCarouselData = { pickEm: null, allTimeLeaderboard: null, prizes: null };

const MINUTE_MS = 60_000;

type GameSeed = [
  league: string,
  away: [name: string, abbr: string],
  home: [name: string, abbr: string],
  startOffsetMin: number,
  status: TvPickEmGame["status"],
  scores: [away: number, home: number] | null,
  period: string | null,
  picks: number,
  homePct: number | null,
];

const game = (nowMs: number, index: number, seed: GameSeed): TvPickEmGame => {
  const [league, away, home, startOffsetMin, status, scores, period, picks, homePct] = seed;
  return {
    key: `debug-${index}`,
    league,
    awayTeam: away[0],
    awayAbbr: away[1],
    homeTeam: home[0],
    homeAbbr: home[1],
    startsAt: new Date(nowMs + startOffsetMin * MINUTE_MS).toISOString(),
    status,
    awayScore: scores ? scores[0] : null,
    homeScore: scores ? scores[1] : null,
    periodLabel: period,
    picks,
    homePickPct: homePct,
  };
};

const SUNDAY: GameSeed[] = [
  ["NFL", ["Kansas City Chiefs", "KC"], ["Seattle Seahawks", "SEA"], -95, "live", [21, 17], "Q3 4:12", 41, 39],
  ["NFL", ["Detroit Lions", "DET"], ["Green Bay Packers", "GB"], -80, "live", [14, 14], "Half", 29, 29],
  ["NFL", ["Buffalo Bills", "BUF"], ["Miami Dolphins", "MIA"], -70, "live", [10, 13], "Q2 0:48", 27, 52],
  ["NFL", ["Dallas Cowboys", "DAL"], ["Philadelphia Eagles", "PHI"], -200, "final", [20, 27], "Final", 33, 65],
  ["NFL", ["San Francisco 49ers", "SF"], ["Los Angeles Rams", "LAR"], 230, "scheduled", null, null, 18, 44],
  ["NFL", ["Baltimore Ravens", "BAL"], ["Cincinnati Bengals", "CIN"], 230, "scheduled", null, null, 9, 56],
  ["NBA", ["Los Angeles Lakers", "LAL"], ["Boston Celtics", "BOS"], -40, "live", [54, 61], "Q3", 6, 50],
  ["NHL", ["New York Rangers", "NYR"], ["Toronto Maple Leafs", "TOR"], -30, "live", [2, 1], "P2", 2, 0],
];

const WEEKNIGHT: GameSeed[] = [
  ["NBA", ["Los Angeles Lakers", "LAL"], ["Boston Celtics", "BOS"], -60, "live", [88, 91], "Q3 5:31", 24, 42],
  ["NHL", ["New York Rangers", "NYR"], ["Toronto Maple Leafs", "TOR"], -50, "live", [2, 1], "P2 11:04", 18, 34],
  ["NBA", ["New York Knicks", "NYK"], ["Milwaukee Bucks", "MIL"], -10, "live", [31, 27], "Q1 2:10", 15, 48],
  ["NBA", ["Golden State Warriors", "GSW"], ["Denver Nuggets", "DEN"], 90, "scheduled", null, null, 12, 56],
  ["NBA", ["Phoenix Suns", "PHX"], ["Dallas Mavericks", "DAL"], 120, "scheduled", null, null, 0, null],
  ["NHL", ["Edmonton Oilers", "EDM"], ["Vegas Golden Knights", "VGK"], 150, "scheduled", null, null, 0, null],
  ["NBA", ["Miami Heat", "MIA"], ["Atlanta Hawks", "ATL"], -170, "final", [102, 98], "Final", 4, 25],
];

const LEADERS: Record<"sunday" | "weeknight", TvPickEmLeader[]> = {
  sunday: [
    { rank: 1, username: "Maya R.", wins: 9, losses: 3 },
    { rank: 2, username: "Dre T.", wins: 9, losses: 3 },
    { rank: 3, username: "Jess K.", wins: 8, losses: 4 },
    { rank: 4, username: "Luis P.", wins: 8, losses: 4 },
    { rank: 5, username: "Sam O.", wins: 7, losses: 5 },
  ],
  weeknight: [
    { rank: 1, username: "Dre T.", wins: 7, losses: 2 },
    { rank: 2, username: "Maya R.", wins: 6, losses: 3 },
    { rank: 3, username: "Luis P.", wins: 6, losses: 3 },
    { rank: 4, username: "Jess K.", wins: 5, losses: 4 },
    { rank: 5, username: "Sam O.", wins: 5, losses: 4 },
  ],
};

const ALL_TIME: TvAllTimeEntry[] = [
  ["Maya R.", 48210],
  ["Dre T.", 45975],
  ["Jess K.", 41300],
  ["Luis P.", 38640],
  ["Sam O.", 36015],
  ["Priya N.", 33480],
  ["Big Mike", 31220],
  ["Tasha W.", 29870],
  ["Ken H.", 27455],
  ["Rosie D.", 25190],
].map(([username, points], index) => ({ rank: index + 1, username: String(username), points: Number(points) }));

const PRIZES: TvPrize[] = [
  { id: "debug-prize-1", prize: "Free Appetizer", name: "Trivia regulars", pointsRequired: 500 },
  { id: "debug-prize-2", prize: "$10 Gift Card", name: "Pick 'Em weekly", pointsRequired: null },
  { id: "debug-prize-3", prize: "Free Pint", name: "Game night", pointsRequired: 300 },
];

/** The `?mode=carousel*` data. Times are relative to `nowMs`, so live / soon / final read right on any day. */
export const debugCarousel = (
  variant: "sunday" | "weeknight" | "empty",
  nowMs: number,
): VenueScreenCarouselData => {
  if (variant === "empty") return EMPTY_CAROUSEL;
  const seeds = variant === "sunday" ? SUNDAY : WEEKNIGHT;
  return {
    pickEm: { games: seeds.map((seed, index) => game(nowMs, index, seed)), leaders: LEADERS[variant] },
    allTimeLeaderboard: ALL_TIME,
    prizes: PRIZES,
  };
};

// ── The Pick 'Em screen's frames (docs/tv-pickem-channel-plan.md Phase 1), for its tests, `?mode=` and pictures ──────

export const TV_PICKEM_FRAMES = ["sunday", "midweek", "midgame", "finals", "empty", "spread", "closed"] as const;
export type TvPickEmFrame = (typeof TV_PICKEM_FRAMES)[number];

type FrameSeed = {
  teams: GameSeed;
  /** Picks on each side (away, home). */
  picks: [away: number, home: number];
  names?: [away: string[], home: string[]];
  homeSpread?: number;
  upcoming?: boolean;
  /** Not started, and the bar's pick window has shut. */
  closed?: boolean;
  rightSide?: "home" | "away";
};

const HOUR_MIN = 60;
const DAY_MIN = 24 * HOUR_MIN;
const scheduled = (league: string, away: [string, string], home: [string, string], startOffsetMin: number): GameSeed => [
  league, away, home, startOffsetMin, "scheduled", null, null, 0, null,
];

const KC: [string, string] = ["Kansas City Chiefs", "KC"];
const SEA: [string, string] = ["Seattle Seahawks", "SEA"];
const DET: [string, string] = ["Detroit Lions", "DET"];
const GB: [string, string] = ["Green Bay Packers", "GB"];
const BUF: [string, string] = ["Buffalo Bills", "BUF"];
const MIA: [string, string] = ["Miami Dolphins", "MIA"];
const SF: [string, string] = ["San Francisco 49ers", "SF"];
const LAR: [string, string] = ["Los Angeles Rams", "LAR"];

const WEEKLY_PRIZE: TvPickEmPrize = { headline: "Free Appetizer", how: "Most picks right this week" };

type FrameShape = {
  games: FrameSeed[];
  leaders: TvPickEmLeader[] | null;
  prize: TvPickEmPrize | null;
  opensInMin?: number;
  nflWeek?: string;
};

const FRAMES: Record<TvPickEmFrame, FrameShape> = {
  // 1. Sunday morning: 0, 1, 2 and 14 picks.
  sunday: {
    games: [
      { teams: scheduled("NFL", DET, GB, 95), picks: [5, 9] },
      { teams: scheduled("NFL", KC, SEA, 95), picks: [2, 0] },
      { teams: scheduled("NFL", BUF, MIA, 95), picks: [0, 1] },
      { teams: scheduled("NFL", SF, LAR, 300), picks: [0, 0] },
    ],
    leaders: null,
    prize: WEEKLY_PRIZE,
  },
  // 2. Wednesday: only the week's coming NFL games.
  midweek: {
    games: [
      { teams: scheduled("NFL", KC, SEA, DAY_MIN + 90), picks: [2, 1], upcoming: true },
      { teams: scheduled("NFL", DET, GB, 4 * DAY_MIN), picks: [1, 0], upcoming: true },
      { teams: scheduled("NFL", BUF, MIA, 4 * DAY_MIN), picks: [0, 0], upcoming: true },
      { teams: scheduled("NFL", SF, LAR, 5 * DAY_MIN + 90), picks: [0, 0], upcoming: true },
    ],
    leaders: null,
    prize: WEEKLY_PRIZE,
  },
  // 3. Mid-game: two in play with scores and names, two still to pick, today's top list.
  midgame: {
    games: [
      {
        teams: ["NFL", KC, SEA, -95, "live", [21, 17], "Q3 4:12", 0, null],
        picks: [2, 1],
        names: [["Maya R.", "Dre T."], ["Jess K."]],
      },
      {
        teams: ["NFL", DET, GB, -80, "live", [14, 14], "Half", 0, null],
        picks: [5, 9],
        names: [["Luis P.", "Sam O."], ["Maya R.", "Big Mike"]],
      },
      { teams: scheduled("NFL", BUF, MIA, 130), picks: [1, 0] },
      { teams: scheduled("NFL", SF, LAR, 310), picks: [0, 0] },
    ],
    leaders: [
      { rank: 1, username: "Maya R.", wins: 4, losses: 1 },
      { rank: 2, username: "Dre T.", wins: 3, losses: 1 },
      { rank: 3, username: "Jess K.", wins: 3, losses: 2 },
    ],
    prize: WEEKLY_PRIZE,
  },
  // 3, later: two finals, graded.
  finals: {
    games: [
      {
        teams: ["NFL", KC, SEA, -200, "final", [28, 24], "Final", 0, null],
        picks: [2, 1],
        names: [["Maya R.", "Dre T."], ["Sam O."]],
        rightSide: "away",
      },
      {
        teams: ["NFL", BUF, MIA, -195, "final", [17, 23], "Final", 0, null],
        picks: [1, 2],
        names: [["Luis P."], ["Jess K.", "Big Mike"]],
        rightSide: "home",
      },
      { teams: scheduled("NFL", DET, GB, 10), picks: [2, 3] },
      { teams: scheduled("NFL", SF, LAR, 250), picks: [1, 0] },
    ],
    leaders: [
      { rank: 1, username: "Maya R.", wins: 3, losses: 0 },
      { rank: 2, username: "Dre T.", wins: 2, losses: 1 },
      { rank: 3, username: "Sam O.", wins: 2, losses: 1 },
    ],
    prize: WEEKLY_PRIZE,
  },
  // 4. The normal bar: no picks anywhere, no prize.
  empty: {
    games: [
      { teams: scheduled("NBA", ["New York Knicks", "NYK"], ["Milwaukee Bucks", "MIL"], 75), picks: [0, 0] },
      { teams: scheduled("NHL", ["New York Rangers", "NYR"], ["Toronto Maple Leafs", "TOR"], 75), picks: [0, 0] },
      { teams: scheduled("NBA", ["Golden State Warriors", "GSW"], ["Denver Nuggets", "DEN"], 225), picks: [0, 0] },
      { teams: scheduled("NHL", ["Edmonton Oilers", "EDM"], ["Vegas Golden Knights", "VGK"], 255), picks: [0, 0] },
    ],
    leaders: null,
    prize: null,
  },
  // 5. A spread bar with long names everywhere.
  spread: {
    games: [
      {
        teams: ["NFL", KC, SEA, -40, "live", [7, 3], "Q1 2:55", 0, null],
        picks: [5, 2],
        names: [["Christopher_Montgomery", "BartholomewTheThird"], ["Alexandrina-Wellington", "TheRealSlimShadyFan"]],
        homeSpread: 3.5,
      },
      { teams: scheduled("NFL", SF, LAR, 180), picks: [6, 5], homeSpread: -2.5 },
      { teams: scheduled("NFL", ["Washington Commanders", "WSH"], ["Tampa Bay Buccaneers", "TB"], 180), picks: [1, 1], homeSpread: 0 },
      {
        teams: scheduled("College Football", ["Middle Tennessee Blue Raiders", "MTSU"], ["Florida International Panthers", "FIU"], 200),
        picks: [0, 1],
        homeSpread: -13.5,
      },
    ],
    leaders: null,
    prize: {
      headline: "50% off Smokehouse Bacon Double Cheeseburger with Truffle Fries",
      how: "Get 10 picks right this week",
    },
  },
  // 6. Monday night: the last games are on, the next week's picks open Tuesday.
  closed: {
    games: [
      {
        teams: ["NFL", DET, GB, -70, "live", [10, 13], "Q2 0:48", 0, null],
        picks: [2, 4],
        names: [["Dre T.", "Sam O."], ["Maya R.", "Jess K."]],
      },
      {
        teams: ["NBA", ["Los Angeles Lakers", "LAL"], ["Boston Celtics", "BOS"], -50, "live", [54, 61], "Half", 0, null],
        picks: [0, 1],
        names: [[], ["Luis P."]],
      },
      { teams: ["NHL", ["New York Rangers", "NYR"], ["Toronto Maple Leafs", "TOR"], -170, "final", [2, 1], "Final", 0, null], picks: [0, 0], names: [[], []] },
      { teams: scheduled("NFL", SF, LAR, 90), picks: [2, 1], closed: true },
    ],
    leaders: [
      { rank: 1, username: "Maya R.", wins: 3, losses: 1 },
      { rank: 2, username: "Dre T.", wins: 2, losses: 2 },
    ],
    prize: null,
    opensInMin: DAY_MIN,
  },
};

/** One Phase 1 frame as the server would answer it. Times are relative to `nowMs`. */
export const debugPickEmFrame = (frame: TvPickEmFrame, nowMs: number): TvPickEmData => {
  const shape = FRAMES[frame];
  const games = shape.games.map(({ teams, picks: [away, home], names, homeSpread, upcoming, closed, rightSide }, index): TvPickEmGame => {
    const base = game(nowMs, index, teams);
    const pickable = base.status === "scheduled" && !closed;
    const picks = away + home;
    return {
      ...base,
      picks,
      homePickPct: picks > 0 ? Math.round((home / picks) * 100) : null,
      homePicks: home,
      awayPicks: away,
      ...(names ? { awayNames: names[0], homeNames: names[1] } : {}),
      pickable,
      locksAt: pickable ? base.startsAt : null,
      homeSpread: homeSpread ?? null,
      upcoming: upcoming ?? false,
      ...(closed ? { picksClosed: true } : {}),
      ...(rightSide ? { rightSide } : {}),
    };
  });
  const toPick = games.find((entry) => entry.pickable);
  return {
    games,
    leaders: shape.leaders,
    prize: shape.prize,
    pickGame: toPick ? (toPick.league === "NFL" ? "nfl-pickem" : "pickem") : null,
    opensAt: shape.opensInMin ? new Date(nowMs + shape.opensInMin * MINUTE_MS).toISOString() : null,
    nflWeek: games.some((entry) => entry.league === "NFL") ? "Week 17" : null,
  };
};
