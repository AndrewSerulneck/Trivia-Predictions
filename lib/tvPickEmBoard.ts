// What the TV's Pick 'Em and All-Time Leaderboard slides say (docs/fire-tv-app-plan.md Phase 10; the Pick 'Em screen:
// docs/tv-pickem-channel-plan.md Phase 5).
//
// Pure: no reads, no clock of its own. The components in components/venue-screen/ draw these views. Scores and pick
// numbers the feed doesn't know are null in the data and show as "–" or nothing here, never as 0 (Standing rule:
// missing data is unknown, not zero). Times are the TV's own clock, the same as the Next Live Trivia line.

import type { GameScanGame } from "@/lib/gameScan";
import type { TvAllTimeEntry, TvPickEmPrize } from "@/lib/venueScreenCarouselShared";
import {
  TV_PICKEM_BOARD_SIZE,
  type TvPickEmGame,
  type TvPickEmLeader,
  type TvSportsGameStatus,
} from "@/lib/tvSportsRelevance";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_SECONDS = 60 * 60;
/** The countdown turns its stronger colour from here. */
const LOCK_HOT_SECONDS = 10 * 60;
/** A team label longer than this is a full name (no short code): too long to put in the countdown line. */
const LOCK_CODE_MAX = 5;
/** From this many picks on one game the sides show as percentages (P2). */
export const TV_PICK_PERCENT_FROM = 10;
/** A player's name is cut past this, so "and 3 more" stays on its line (P18). */
const NAME_MAX = 11;
/** Past this a "who picked" line drops "picked KC": it sits under that team already. */
const WHO_MAX = 34;
/** What a right pick pays (`PICKEM_POINTS_PER_CORRECT_PICK`, a server-only module; a test keeps them equal). */
export const TV_PICK_POINTS = 10;
/** How long a score flash stays available to the slide after the poll that saw the score change. */
export const TV_SCORE_FLASH_KEEP_MS = 90_000;

/** The games on the board: the first four of the ranked list (the ticker carries the rest). */
export const boardGamesOf = (games: readonly TvPickEmGame[]): TvPickEmGame[] =>
  games.slice(0, TV_PICKEM_BOARD_SIZE);

/** Nunito Black's letter widths in em, measured in the browser. Anything not listed counts as wide. */
const TEAM_GLYPH_EM: Record<string, number> = {
  A: 0.763, B: 0.702, C: 0.688, D: 0.786, E: 0.614, F: 0.579, G: 0.748, H: 0.786, I: 0.312, J: 0.39, K: 0.712,
  L: 0.585, M: 0.884, N: 0.758, O: 0.807, P: 0.676, Q: 0.807, R: 0.706, S: 0.651, T: 0.644, U: 0.748, V: 0.742,
  W: 1.128, X: 0.698, Y: 0.645, Z: 0.625, "&": 0.766, "'": 0.269, "-": 0.446, ".": 0.272, " ": 0.286, "+": 0.6,
  "−": 0.6, "½": 0.987,
};

const textEm = (text: string): number =>
  [...text].reduce((sum, char) => sum + (TEAM_GLYPH_EM[char.toUpperCase()] ?? (/\d/.test(char) ? 0.6 : 0.9)), 0);

export const TV_SPREAD_SIZE = 34;
export const TV_SPREAD_GAP = 10;
/** Below this, a code beside its spread is too small to read across a bar: the spread goes under it. */
const TEAM_INLINE_MIN_SIZE = 56;

/**
 * The size a team code is set at so it stays inside `width` (design px), never above `size`; `stack` puts the spread on
 * its own line. `tracking` is the letter spacing in em.
 */
export const fitTeamCode = (
  label: string,
  spread: string | null,
  size: number,
  width: number,
  tracking = 0.02,
): { size: number; stack: boolean } => {
  const labelEm = textEm(label) + tracking * label.length;
  const fit = (room: number) => Math.min(size, Math.floor(room / labelEm));
  if (!spread) return { size: fit(width), stack: false };
  const inline = fit(width - TV_SPREAD_GAP - textEm(spread) * TV_SPREAD_SIZE);
  return inline >= Math.min(size, TEAM_INLINE_MIN_SIZE) ? { size: inline, stack: false } : { size: fit(width), stack: true };
};

const teamLabel = (abbr: string | null, name: string): string => (abbr?.trim() ? abbr.trim() : name);

const scoreText = (score: number | null): string => (score === null ? "–" : String(score));

export type TvTileSide = {
  label: string;
  /** "–" when unknown. */
  score: string;
  /** Ahead on a known score; both sides false when level or unknown. */
  lead: boolean;
  /** Share of this venue's picks on this side, 0–100; null without picks. */
  pickPct: number | null;
};

export type TvTileView = {
  key: string;
  league: string;
  status: TvSportsGameStatus;
  /** "Q3 4:12", "Half", "Final"; null while scheduled (the slide shows the start time). */
  statusText: string | null;
  startsAt: string;
  away: TvTileSide;
  home: TvTileSide;
};

export const tileViewOf = (game: TvPickEmGame): TvTileView => {
  const known =
    game.status !== "scheduled" && game.awayScore !== null && game.homeScore !== null;
  const awayLead = known && (game.awayScore as number) > (game.homeScore as number);
  const homeLead = known && (game.homeScore as number) > (game.awayScore as number);
  const homePct = game.homePickPct === null ? null : Math.max(0, Math.min(100, Math.round(game.homePickPct)));
  return {
    key: game.key,
    league: game.league,
    status: game.status,
    statusText:
      game.status === "live" ? game.periodLabel?.trim() || "Live" : game.status === "final" ? "Final" : null,
    startsAt: game.startsAt,
    away: {
      label: teamLabel(game.awayAbbr, game.awayTeam),
      score: scoreText(game.awayScore),
      lead: awayLead,
      pickPct: homePct === null ? null : 100 - homePct,
    },
    home: {
      label: teamLabel(game.homeAbbr, game.homeTeam),
      score: scoreText(game.homeScore),
      lead: homeLead,
      pickPct: homePct,
    },
  };
};

/** "8:20 PM" in the TV's own time. Empty when the time can't be read. */
export const formatGameTime = (startsAt: string): string => {
  const ms = Date.parse(startsAt);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

/* ------------------------------ the screen ------------------------------ */

/** "NFL Pick 'Em · Week 17"; one other league: "NBA Pick 'Em"; a mixed board: "Pick 'Em". */
export const pickEmTitle = (games: readonly TvPickEmGame[], nflWeek: string | null): string => {
  const leagues = [...new Set(boardGamesOf(games).map((game) => game.league))];
  if (leagues.length !== 1) return "Pick 'Em";
  const title = `${leagues[0]} Pick 'Em`;
  return leagues[0] === "NFL" && nflWeek ? `${title} · ${nflWeek}` : title;
};

/** -3.5 → "−3.5" (a real minus), 3.5 → "+3.5", 0 → "Even". */
const formatSpread = (spread: number): string =>
  spread === 0 ? "Even" : `${spread > 0 ? "+" : "\u2212"}${Math.abs(spread)}`;

const shortName = (name: string): string => (name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1).trimEnd()}…` : name);

/**
 * "Maya and Dre picked KC", "Maya, Dre and 3 more picked KC", or "… got it right" on a graded final's winning side.
 * Null with nobody, or an unknown count. A long line drops "picked KC".
 */
export const pickedByLine = (
  names: readonly string[] | undefined,
  count: number | null | undefined,
  team: string,
  right: boolean,
): string | null => {
  if (!count || count <= 0) return null;
  const shown = (names ?? []).slice(0, Math.min(2, count)).map(shortName);
  const verb = right ? "got it right" : `picked ${team}`;
  const rest = count - shown.length;
  if (shown.length === 0) return `${count} ${verb}`;
  const who = rest > 0 ? `${shown.join(", ")} and ${rest} more` : shown.join(" and ");
  const line = `${who} ${verb}`;
  return !right && line.length > WHO_MAX ? who : line;
};

export type TvBoardSide = TvTileSide & {
  /** "−3.5"; null where the bar doesn't play spreads on this game. */
  spread: string | null;
  /** Picks on this side: "2", or "64%" from TV_PICK_PERCENT_FROM picks on the game. Null with no picks or unknown. */
  count: string | null;
  /** The count is a number of players, so it says "picked". */
  counted: boolean;
  /** More picks than the other side. */
  more: boolean;
  /** Started games only: who picked this side. */
  who: string | null;
  /** Graded won: the line is "got it right". */
  right: boolean;
};

export type TvBoardTile = Omit<TvTileView, "away" | "home"> & {
  /** Not started: the big thing is who picked what, never a score (P1). */
  showsPicks: boolean;
  /** "14 picks" or "Picks closed". */
  note: string | null;
  /** Open and nobody has picked: "No picks yet. Be the first." A real 0 only, never unknown. */
  ask: boolean;
  away: TvBoardSide;
  home: TvBoardSide;
};

/** A pickable game's lock time; null when it isn't open or the time can't be read. */
const lockMsOf = (game: TvPickEmGame): number | null => {
  if (game.status !== "scheduled" || game.pickable !== true) return null;
  const ms = Date.parse(game.locksAt ?? "");
  return Number.isFinite(ms) ? ms : null;
};

/** `nowMs` closes a tile the moment its picks lock, before the next answer; leave it out before the clock is known. */
export const boardTileOf = (game: TvPickEmGame, nowMs?: number): TvBoardTile => {
  const view = tileViewOf(game);
  const lockMs = lockMsOf(game);
  const locked = nowMs !== undefined && lockMs !== null && lockMs <= nowMs;
  const showsPicks = view.status === "scheduled";
  const counts = { away: game.awayPicks ?? null, home: game.homePicks ?? null };
  const total = counts.away === null || counts.home === null ? null : counts.away + counts.home;
  const percent = total !== null && total >= TV_PICK_PERCENT_FROM;
  const homePercent = percent ? Math.round(((counts.home as number) / (total as number)) * 100) : 0;
  const spread = game.homeSpread ?? null;

  const sideOf = (side: "away" | "home"): TvBoardSide => {
    const mine = counts[side];
    const other = counts[side === "away" ? "home" : "away"];
    const counted = total !== null && total > 0;
    const right = game.rightSide === side;
    return {
      ...view[side],
      spread: spread === null ? null : formatSpread(side === "home" ? spread : -spread),
      count: !counted ? null : percent ? `${side === "home" ? homePercent : 100 - homePercent}%` : String(mine),
      counted: counted && !percent,
      more: counted && (mine as number) > (other as number),
      who: showsPicks
        ? null
        : pickedByLine(side === "away" ? game.awayNames : game.homeNames, mine, view[side].label, right),
      right,
    };
  };

  return {
    ...view,
    showsPicks,
    note: showsPicks && (game.picksClosed || locked) ? "Picks closed" : showsPicks && percent ? `${total} picks` : null,
    ask: showsPicks && !locked && game.pickable === true && total === 0,
    away: sideOf("away"),
    home: sideOf("home"),
  };
};

/**
 * Whether a game not yet started shows its day beside the time: a later day's game always, and every one while nothing
 * on the board has started (the mockups' "Sun 1:00 PM" mornings; "4:25 PM" beside games in play).
 */
export const tileShowsDay = (game: TvPickEmGame, board: readonly TvPickEmGame[]): boolean =>
  game.upcoming === true || board.every((entry) => entry.status === "scheduled");

/** "1:00 PM" or "Sun 1:00 PM" in the TV's own time. */
export const formatKickoff = (startsAt: string, withDay: boolean): string => {
  const time = formatGameTime(startsAt);
  if (!withDay || !time) return time;
  return `${new Date(startsAt).toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
};

/** With nothing to pick: "Picks open tomorrow" / "Picks open Tuesday" / "Picks open 6:00 PM". Null: unknown or past. */
export const picksOpenText = (opensAt: string | null | undefined, nowMs: number): string | null => {
  const opensMs = Date.parse(opensAt ?? "");
  if (!Number.isFinite(opensMs) || opensMs <= nowMs) return null;
  const opens = new Date(opensMs);
  // Calendar days apart, on the TV's clock (rounded: a day is 23 or 25 hours at a clock change).
  const days = Math.round((new Date(opensMs).setHours(0, 0, 0, 0) - new Date(nowMs).setHours(0, 0, 0, 0)) / DAY_MS);
  if (days <= 0) return `Picks open ${formatGameTime(opens.toISOString())}`;
  if (days === 1) return "Picks open tomorrow";
  if (days < 7) return `Picks open ${opens.toLocaleDateString("en-US", { weekday: "long" })}`;
  return `Picks open ${opens.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
};

export type TvPickLock = {
  /** "Picks lock in", "Picks lock" or "KC at SEA locks in". */
  lead: string;
  /** "12:40", "5h 20m" or "Thu 8:15 PM". */
  time: string;
  /** Under a day: "soon"; the last ten minutes: "hot". */
  tone: "plain" | "soon" | "hot";
};

/** The Pick 'Em a game is picked in. */
const scanGameForLeague = (league: string | undefined): GameScanGame => (league === "NFL" ? "nfl-pickem" : "pickem");

/** The games the code's Pick 'Em takes; the others on the board can't be picked there. */
const gamesOfScan = (games: readonly TvPickEmGame[], pickGame: GameScanGame): TvPickEmGame[] =>
  games.filter((game) => scanGameForLeague(game.league) === pickGame);

/**
 * The countdown under the code: the next lock among the board's open games the code opens. A lock that has passed
 * drops out at once. The game is named only in its last hour, and only when the games lock at different
 * times (the approved mockups). Null: nothing open, or no lock time.
 */
export const pickLockOf = (
  games: readonly TvPickEmGame[],
  pickGame: GameScanGame,
  nowMs: number,
): TvPickLock | null => {
  const open = gamesOfScan(boardGamesOf(games), pickGame).flatMap((game) => {
    const lockMs = lockMsOf(game);
    return lockMs !== null && lockMs > nowMs ? [{ game, lockMs }] : [];
  });
  if (open.length === 0) return null;

  // The first in board order among those locking soonest.
  const next = open.reduce((best, entry) => (entry.lockMs < best.lockMs ? entry : best));
  const seconds = Math.ceil((next.lockMs - nowMs) / 1000);

  if (seconds < HOUR_SECONDS) {
    const away = teamLabel(next.game.awayAbbr, next.game.awayTeam);
    const home = teamLabel(next.game.homeAbbr, next.game.homeTeam);
    const named =
      away.length <= LOCK_CODE_MAX &&
      home.length <= LOCK_CODE_MAX &&
      open.some((entry) => entry.lockMs !== next.lockMs);
    return {
      lead: named ? `${away} at ${home} locks in` : "Picks lock in",
      time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
      tone: seconds <= LOCK_HOT_SECONDS ? "hot" : "soon",
    };
  }
  if (next.lockMs - nowMs <= DAY_MS) {
    return {
      lead: "Picks lock in",
      time: `${Math.floor(seconds / HOUR_SECONDS)}h ${Math.floor((seconds % HOUR_SECONDS) / 60)}m`,
      tone: "soon",
    };
  }
  const lock = new Date(next.lockMs);
  const days = Math.round((new Date(next.lockMs).setHours(0, 0, 0, 0) - new Date(nowMs).setHours(0, 0, 0, 0)) / DAY_MS);
  // A week or more out, a weekday would read as this week's.
  const day = lock.toLocaleDateString("en-US", days < 7 ? { weekday: "short" } : { month: "short", day: "numeric" });
  return { lead: "Picks lock", time: `${day} ${formatGameTime(lock.toISOString())}`, tone: "plain" };
};

/** Whether the screen can still say "pick": false once every open game of the code's Pick 'Em has locked. */
export const picksStillOpen = (games: readonly TvPickEmGame[], pickGame: GameScanGame, nowMs: number): boolean => {
  const locks = gamesOfScan(games, pickGame).flatMap((game) => lockMsOf(game) ?? []);
  return locks.length === 0 || locks.some((lockMs) => lockMs > nowMs);
};

/** The game the code opens: the server's choice, else the first board game's (nothing to pick still opens Pick 'Em). */
export const scanGameOf = (
  pickGame: GameScanGame | null | undefined,
  games: readonly TvPickEmGame[],
): GameScanGame => pickGame ?? scanGameForLeague(games[0]?.league);

/** The prize card: the prize and how to win it, or what every right pick pays. */
export const prizeCardOf = (prize: TvPickEmPrize | null | undefined): TvPickEmPrize & { won: boolean } =>
  prize ? { ...prize, won: true } : { headline: `${TV_PICK_POINTS} points`, how: "for every right pick", won: false };

/** "9–3" (en dash). */
export const formatLeaderRecord = (leader: Pick<TvPickEmLeader, "wins" | "losses">): string =>
  `${leader.wins}–${leader.losses}`;

/** 48210 → "48,210". */
export const formatPoints = (points: number): string => Math.round(points).toLocaleString("en-US");

/** The all-time rows split for two columns of five (D11): ranks 1–5 left, 6–10 right. */
export const allTimeColumns = (
  entries: readonly TvAllTimeEntry[],
): { left: TvAllTimeEntry[]; right: TvAllTimeEntry[] } => {
  const top = entries.slice(0, 10);
  return { left: top.slice(0, 5), right: top.slice(5, 10) };
};

/* ------------------------------ score flash ------------------------------ */

export type TvScoreSnapshot = ReadonlyMap<string, { away: number | null; home: number | null }>;

export const scoreSnapshotOf = (games: readonly TvPickEmGame[]): TvScoreSnapshot =>
  new Map(games.map((game) => [game.key, { away: game.awayScore, home: game.homeScore }]));

export type TvScoreFlash = {
  /** Stable identity of this score change: the same change never plays twice (useFxMoment). */
  token: string;
  gameKey: string;
  side: "away" | "home";
  /** "KC +7" */
  ribbon: string;
  /** "71% here picked KC" (10 picks or more), "2 here picked KC", or "KC scores" when nobody here picked them. */
  caption: string;
};

/**
 * Every board game whose score went up since `previous` (both scores known then and now), in board order, one flash
 * per game. Empty on the first look (`previous` null): a TV that has just opened flashes nothing. Only games already
 * on the board can flash.
 */
export const detectScoreFlashes = (
  previous: TvScoreSnapshot | null,
  games: readonly TvPickEmGame[],
): TvScoreFlash[] => {
  if (!previous) return [];
  const flashes: TvScoreFlash[] = [];
  for (const game of boardGamesOf(games)) {
    if (game.status !== "live") continue;
    const before = previous.get(game.key);
    if (!before) continue;
    for (const side of ["away", "home"] as const) {
      const now = side === "away" ? game.awayScore : game.homeScore;
      const was = before[side];
      if (now === null || was === null || now <= was) continue;
      const view = tileViewOf(game);
      const label = view[side].label;
      const picked = boardTileOf(game)[side];
      // By number, not text: from 10 picks an unpicked side reads "0%".
      const pickers = (side === "away" ? game.awayPicks : game.homePicks) ?? 0;
      flashes.push({
        token: `pickem-score:${game.key}:${game.awayScore ?? "x"}-${game.homeScore ?? "x"}`,
        gameKey: game.key,
        side,
        ribbon: `${label} +${now - was}`,
        // Real counts, a percentage only from 10 picks (P2); unknown or nobody says only who scored.
        caption:
          pickers > 0 && picked.count && picked.count !== "0%"
            ? `${picked.count} here picked ${label}`
            : `${label} scores`,
      });
      break;
    }
  }
  return flashes;
};

/** At most this many score flashes wait their turn; the oldest are dropped past it (the board shows four games). */
export const TV_SCORE_FLASH_MAX_QUEUE = TV_PICKEM_BOARD_SIZE;

export type TvQueuedFlash = { flash: TvScoreFlash; at: number };

/** Adds new flashes behind the waiting ones; a token already waiting is not added twice. */
export const enqueueScoreFlashes = (
  queue: readonly TvQueuedFlash[],
  found: readonly TvScoreFlash[],
  nowMs: number,
): TvQueuedFlash[] => {
  const next = [...queue];
  for (const flash of found) {
    if (next.some((entry) => entry.flash.token === flash.token)) continue;
    next.push({ flash, at: nowMs });
  }
  return next.slice(-TV_SCORE_FLASH_MAX_QUEUE);
};
