import "server-only";

// Which games on the venue TV the app would take a pick on right now, and until when (docs/tv-pickem-channel-plan.md
// P11). Pure: no reads, no clock of its own. It mirrors the refusals of `submitNFLPickEmPick` (lib/nflPickEm.ts) and
// `submitPickEmPick` (lib/pickem.ts) through their own helpers, so the TV never invites a pick the app would refuse:
//   - the game has started;
//   - NFL: the game isn't in an open regular-season week (`nfl_pickem_weeks` has no playoff rows);
//   - every other sport: it isn't today at the bar, unless the sport has a pick window (then the window decides);
//   - the bar's pick window is shut for this game;
//   - college football with spreads: the game has no line yet.
// What we couldn't read is never an invitation: no week list → no NFL picks; no settings → no picks.

import type { GameScanGame } from "@/lib/gameScan";
import { isNFLWeekOpenForPicks, isPreseasonPreviewWeek, nflWeekSpanMs, type NFLWeek } from "@/lib/nflPickEm";
import { pickWindowInstanceAt, pickWindowStatusForGame, type PickEmPickWindows } from "@/lib/pickemPickWindow";
import { NFL_SPORT_KEY, pickEmSportOfLeague } from "@/lib/pickemSports";
import { localPartsOf, type TvPickState, type TvSportsGameInput } from "@/lib/tvSportsRelevance";

export type TvPickRules = {
  nowMs: number;
  timeZone: string;
  /** The venue's next local midnight. */
  todayEndMs: number;
  /** `listNFLWeeksNear`; null = the read failed. */
  nflWeeks: readonly NFLWeek[] | null;
  /** The bar's pick windows ({} = none); null = its settings couldn't be read. */
  pickWindows: PickEmPickWindows | null;
  /** Games the app won't take yet because their spread isn't out (`gamesWithoutLine`). */
  noLineKeys?: ReadonlySet<string>;
};

type NearWeeks = readonly NFLWeek[];

/** Open for picks, or the one week the app opens early before the season (`isPreseasonPreviewWeek`). */
const isWeekPickable = (week: NFLWeek, weeks: NearWeeks, nowMs: number): boolean => {
  const now = new Date(nowMs);
  return isNFLWeekOpenForPicks(week, { now }) || isPreseasonPreviewWeek(week, [...weeks], { now });
};

/** The stored week a kickoff belongs to, or null (a playoff or preseason game has none). */
export const nflWeekOfKickoff = (weeks: NearWeeks, startMs: number): NFLWeek | null =>
  weeks.find((week) => {
    const span = nflWeekSpanMs(week);
    return startMs >= span.startMs && startMs < span.endMsExclusive;
  }) ?? null;

/** Where the open NFL week ends, so the TV shows its coming games (P9); null = none is open, or the read failed. */
export const openNflWeekEndMs = (weeks: NearWeeks | null, nowMs: number): number | null => {
  const ends = (weeks ?? [])
    .filter((week) => isWeekPickable(week, weeks ?? [], nowMs))
    .map((week) => nflWeekSpanMs(week).endMsExclusive)
    .filter((endMs) => endMs > nowMs);
  return ends.length > 0 ? Math.max(...ends) : null;
};

type Decision = TvPickState & {
  /** When a game that can't be picked yet opens; null when it is open, never opens, or we don't know. */
  opensAtMs: number | null;
};

const CLOSED: Decision = { pickable: false, locksAt: null, opensAtMs: null };
/** The pick window has shut: the one refusal the TV says out loud ("Picks closed"). */
const SHUT: Decision = { ...CLOSED, closed: true };

export const tvPickDecision = (
  game: Pick<TvSportsGameInput, "key" | "sportKey" | "startsAt" | "isFinal" | "feedState" | "isPostseason">,
  rules: TvPickRules,
): Decision => {
  const { nowMs, timeZone } = rules;
  const startMs = Date.parse(game.startsAt);
  const slug = pickEmSportOfLeague(game.sportKey)?.slug;
  if (!slug || !Number.isFinite(startMs) || startMs <= nowMs) return CLOSED;
  if (game.isFinal || game.feedState === "live" || game.feedState === "final") return CLOSED;
  if (!rules.pickWindows || rules.noLineKeys?.has(game.key)) return CLOSED;

  let opensAtMs = Number.NEGATIVE_INFINITY;
  let locksAtMs = startMs;
  const window = rules.pickWindows[slug];
  if (slug === "nfl") {
    const week = game.isPostseason === true || !rules.nflWeeks ? null : nflWeekOfKickoff(rules.nflWeeks, startMs);
    if (!week || !rules.nflWeeks) return CLOSED;
    if (!isWeekPickable(week, rules.nflWeeks, nowMs)) opensAtMs = nflWeekSpanMs(week).startMs;
  } else if (!window && localPartsOf(startMs, timeZone).dayKey !== localPartsOf(nowMs, timeZone).dayKey) {
    // Today only: a game after midnight opens at the bar's midnight.
    opensAtMs = rules.todayEndMs;
  }
  if (window) {
    const status = pickWindowStatusForGame({ window, kickoffMs: startMs, nowMs, timeZone });
    opensAtMs = Math.max(opensAtMs, status.opensAtMs);
    locksAtMs = Math.min(locksAtMs, status.closesAtMs);
  }
  if (locksAtMs <= nowMs) return SHUT;
  if (locksAtMs <= opensAtMs) return CLOSED;
  return opensAtMs > nowMs
    ? { pickable: false, locksAt: null, opensAtMs }
    : { pickable: true, locksAt: new Date(locksAtMs).toISOString(), opensAtMs: null };
};

/** When the next NFL week not open yet starts taking picks (its Tuesday, or the bar's window if later); null = unknown. */
export const nextNflWeekOpensMs = (rules: TvPickRules): number | null => {
  const window = rules.pickWindows?.nfl;
  if (!rules.nflWeeks || !rules.pickWindows) return null;
  for (const week of rules.nflWeeks) {
    if (week.gamesCount <= 0 || isWeekPickable(week, rules.nflWeeks, rules.nowMs)) continue;
    const opensMs = nflWeekSpanMs(week).startMs;
    if (!window) return opensMs;
    const kickoffMs = Date.parse(week.thursdayKickoff ?? "");
    if (!Number.isFinite(kickoffMs)) return null;
    const instance = pickWindowInstanceAt(window, kickoffMs, rules.timeZone);
    return instance.closesAtMs > opensMs ? Math.max(opensMs, instance.opensAtMs) : null;
  }
  return null;
};

/**
 * Every shown game's pick state, and, when none can be picked, when the next picks open (null = we don't know).
 */
export const tvPickStates = (
  games: readonly TvSportsGameInput[],
  rules: TvPickRules,
): { states: Map<string, TvPickState>; opensAt: string | null } => {
  const states = new Map<string, TvPickState>();
  const openings: number[] = [];
  let anyPickable = false;
  for (const game of games) {
    const { pickable, locksAt, closed, opensAtMs } = tvPickDecision(game, rules);
    states.set(game.key, { pickable, locksAt, ...(closed ? { closed } : {}) });
    if (pickable) anyPickable = true;
    if (opensAtMs !== null) openings.push(opensAtMs);
  }
  if (anyPickable) return { states, opensAt: null };
  const nextWeek = nextNflWeekOpensMs(rules);
  if (nextWeek !== null) openings.push(nextWeek);
  return { states, opensAt: openings.length > 0 ? new Date(Math.min(...openings)).toISOString() : null };
};

/** Is this league's Pick 'Em played in its own game (NFL Pick 'Em), or in regular Pick 'Em? */
export const tvPickGameOf = (sportKey: string): GameScanGame =>
  sportKey === NFL_SPORT_KEY ? "nfl-pickem" : "pickem";
