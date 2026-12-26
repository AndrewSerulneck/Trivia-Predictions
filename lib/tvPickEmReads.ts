import "server-only";

// What the venue TV's Pick 'Em screen reads besides games and picks (docs/tv-pickem-channel-plan.md Phase 3): the NFL
// weeks near now, the bar's scoring and pick windows, its Pick 'Em prizes with who has won, and its spreads.
//
// Read only: nothing here closes a prize period, asks a provider for a line, saves one, or freezes one.
// Kept per server instance: the weeks 10 minutes (the same for every bar), the rest 60 s per bar, so the TV's state
// requests add at most about six small reads a minute per bar, however many TVs it has. Requests that arrive together
// share one read. A failed read is null (unknown) and is asked again next time. The last weeks and settings are used
// meanwhile; a prize or a spread is not, because an old one could be wrong.

import { listActivePickEmGamePrizes, listPrizeCycleWins, type PrizeCycleWin } from "@/lib/challengeCampaigns";
import { listNFLWeeksNear, readNFLPickEmGameLines, type NFLWeek } from "@/lib/nflPickEm";
import { pickEmFeedGameKey } from "@/lib/pickem";
import { COLLEGE_FOOTBALL_SPORT_KEY } from "@/lib/pickemCollegeFootball";
import { lineShownForGame, readVenueFrozenLines } from "@/lib/pickemFrozenLines";
import { readPickEmGameLines } from "@/lib/pickemGameLines";
import { NFL_SPORT_KEY } from "@/lib/pickemSports";
import type { TvPrizeCampaign } from "@/lib/tvPickEmPrize";
import { localPartsOf } from "@/lib/tvSportsRelevance";
import { getVenueGameSettings, type VenueGameSettings } from "@/lib/venueGameSettings";

export const TV_PICKEM_WEEKS_CACHE_MS = 10 * 60_000;
export const TV_PICKEM_VENUE_CACHE_MS = 60_000;
/** More bars than one instance serves; past it the oldest go. */
const MAX_KEPT = 500;

type Kept<T> = { atMs: number; read: Promise<T>; value?: { of: T } };

/** Keep each key's answer for `ttlMs`. Null when the read fails, or the last good answer with `lastGood`. */
const createKeptRead = <T>(label: string, ttlMs: number, options: { lastGood: boolean }) => {
  const kept = new Map<string, Kept<T>>();
  const get = async (key: string, nowMs: number, load: () => Promise<T>): Promise<T | null> => {
    const current = kept.get(key);
    const previous = current?.value;
    let entry = current && Math.abs(nowMs - current.atMs) < ttlMs ? current : null;
    if (!entry) {
      const fresh: Kept<T> = { atMs: nowMs, read: load(), value: previous };
      kept.delete(key);
      kept.set(key, fresh);
      if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value as string);
      entry = fresh;
    }
    try {
      const value = await entry.read;
      entry.value = { of: value };
      return value;
    } catch (error) {
      // Asked again next time: only a good answer is kept.
      if (entry.atMs !== Number.NEGATIVE_INFINITY) console.warn(`[tv-pickem] ${label}-read-failed`, error);
      entry.atMs = Number.NEGATIVE_INFINITY;
      return options.lastGood && entry.value ? entry.value.of : null;
    }
  };
  return { get, clear: () => kept.clear() };
};

type PrizeReads = { campaigns: TvPrizeCampaign[]; wins: PrizeCycleWin[] };

/** Spreads by the shared copy's game key, and the college games whose line isn't out (the app refuses those picks). */
export type TvSpreads = { homeSpreads: Map<string, number>; collegeLineKeys: Set<string> };

const weeksRead = createKeptRead<NFLWeek[]>("weeks", TV_PICKEM_WEEKS_CACHE_MS, { lastGood: true });
const settingsRead = createKeptRead<VenueGameSettings>("settings", TV_PICKEM_VENUE_CACHE_MS, { lastGood: true });
const prizesRead = createKeptRead<PrizeReads>("prizes", TV_PICKEM_VENUE_CACHE_MS, { lastGood: false });
const spreadsRead = createKeptRead<TvSpreads>("spreads", TV_PICKEM_VENUE_CACHE_MS, { lastGood: false });

/** For tests. */
export const clearTvPickEmReads = (): void => {
  for (const read of [weeksRead, settingsRead, prizesRead, spreadsRead]) read.clear();
};

export const readTvNflWeeks = (nowMs: number): Promise<NFLWeek[] | null> =>
  weeksRead.get("all", nowMs, () => listNFLWeeksNear(nowMs));

export const readTvPickEmSettings = (venueId: string, nowMs: number): Promise<VenueGameSettings | null> =>
  settingsRead.get(venueId, nowMs, () => getVenueGameSettings(venueId));

/** The bar's Pick 'Em prizes and their wins. No winners' names: only which week or period is won. */
export const readTvPickEmPrizes = (venueId: string, nowMs: number): Promise<PrizeReads | null> =>
  prizesRead.get(venueId, nowMs, async () => {
    const campaigns = await listActivePickEmGamePrizes(venueId);
    return { campaigns, wins: await listPrizeCycleWins(campaigns.map((campaign) => campaign.id)) };
  });

type SpreadLine = { homeSpread: number; awaySpread: number };

/** One football's lines at this bar: its frozen line where it has a pick window (what its players see), else the shared one. */
const shownLines = async (params: {
  venueId: string;
  frozenSportKey: string | null;
  readShared: () => Promise<Map<string, SpreadLine>>;
  fromIso: string;
  toIso: string;
}): Promise<Map<string, SpreadLine>> => {
  const { venueId, frozenSportKey, fromIso, toIso } = params;
  const [shared, frozen] = await Promise.all([
    params.readShared(),
    frozenSportKey
      ? readVenueFrozenLines({ venueId, sportKey: frozenSportKey, fromIso, toIso })
      : Promise.resolve(new Map<string, SpreadLine>()),
  ]);
  const lines = new Map<string, SpreadLine>();
  for (const gameId of new Set([...shared.keys(), ...frozen.keys()])) {
    const line = lineShownForGame({ pick: null, frozen: frozen.get(gameId), global: shared.get(gameId) });
    if (line) lines.set(gameId, line);
  }
  return lines;
};

/** The spreads this bar plays with, for games starting in [fromMs, toMs]. A bar with no spreads costs no read. */
export const readTvSpreads = (params: {
  venueId: string;
  settings: VenueGameSettings;
  fromMs: number;
  toMs: number;
  nowMs: number;
}): Promise<TvSpreads | null> => {
  const { venueId, settings, nowMs } = params;
  const nflOn = settings.nflPickEmScoringMode === "spread";
  const collegeOn = settings.cfbPickEmScoringMode === "spread";
  // The settings are part of the key: a partner who turns spreads off must not see them a minute longer than the setting.
  const key = `${venueId}|${nflOn}|${collegeOn}`;
  return spreadsRead.get(key, nowMs, async () => {
    const fromIso = new Date(params.fromMs).toISOString();
    const toIso = new Date(params.toMs).toISOString();
    const none = new Map<string, SpreadLine>();
    const [nfl, college] = await Promise.all([
      nflOn
        ? shownLines({
            venueId,
            fromIso,
            toIso,
            frozenSportKey: settings.pickWindows.nfl ? NFL_SPORT_KEY : null,
            readShared: async () =>
              new Map((await readNFLPickEmGameLines(fromIso, toIso)).map((line) => [line.gameId, line])),
          })
        : none,
      collegeOn
        ? shownLines({
            venueId,
            fromIso,
            toIso,
            frozenSportKey: settings.pickWindows.ncaaf ? COLLEGE_FOOTBALL_SPORT_KEY : null,
            readShared: () => readPickEmGameLines(COLLEGE_FOOTBALL_SPORT_KEY, fromIso, toIso),
          })
        : none,
    ]);
    const homeSpreads = new Map<string, number>();
    const collegeLineKeys = new Set<string>();
    for (const [gameId, line] of nfl) {
      const gameKey = pickEmFeedGameKey(NFL_SPORT_KEY, gameId);
      if (gameKey && Number.isFinite(line.homeSpread)) homeSpreads.set(gameKey, line.homeSpread);
    }
    for (const [gameId, line] of college) {
      const gameKey = pickEmFeedGameKey(COLLEGE_FOOTBALL_SPORT_KEY, gameId);
      if (!gameKey || !Number.isFinite(line.homeSpread)) continue;
      homeSpreads.set(gameKey, line.homeSpread);
      collegeLineKeys.add(gameKey);
    }
    return { homeSpreads, collegeLineKeys };
  });
};

/**
 * College games the app won't take yet, at a bar that plays them with spreads: all of them when the spreads can't be
 * read; else one with no line while another game that day (the bar's time) has one. A day with no line at all means
 * nobody has opened its games yet (that is what fetches them), not that none is out.
 */
export const collegeGamesWithoutLine = (
  games: ReadonlyArray<{ key: string; sportKey: string; startsAt: string }>,
  settings: VenueGameSettings | null,
  spreads: TvSpreads | null,
  timeZone: string,
): Set<string> => {
  if (settings?.cfbPickEmScoringMode !== "spread") return new Set();
  const college = games.filter((game) => game.sportKey === COLLEGE_FOOTBALL_SPORT_KEY);
  if (!spreads) return new Set(college.map((game) => game.key));
  const dayOf = (game: { startsAt: string }) => localPartsOf(Date.parse(game.startsAt), timeZone).dayKey;
  const daysWithLines = new Set(college.filter((game) => spreads.collegeLineKeys.has(game.key)).map(dayOf));
  return new Set(
    college
      .filter((game) => !spreads.collegeLineKeys.has(game.key) && daysWithLines.has(dayOf(game)))
      .map((game) => game.key),
  );
};
