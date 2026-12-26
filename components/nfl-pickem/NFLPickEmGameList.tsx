"use client";

import { haptic } from "@/lib/haptics";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { GameAppBar } from "@/components/venue/AppBar";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { getUserId, getVenueId } from "@/lib/storage";
import { formatCalendarDate } from "@/lib/formatCalendarDate";
import { WeekSelector } from "@/components/nfl-pickem/WeekSelector";
import { NFLGameCard, type NFLGame } from "@/components/nfl-pickem/NFLGameCard";
import { WeeklySummary } from "@/components/nfl-pickem/WeeklySummary";
import { NFLPickEmLeaderboard } from "@/components/nfl-pickem/NFLPickEmLeaderboard";
import { NFLPickEmRewardBanner } from "@/components/nfl-pickem/NFLPickEmRewardBanner";
import { NFLTiebreakerCard } from "@/components/nfl-pickem/NFLTiebreakerCard";
import { PickEmAppOffer } from "@/components/native/AppStorePromotion";

type NFLPickEmScoringMode = "standard" | "spread";

// Types matching API
type NFLWeekOption = {
  id: string;
  weekNumber: number;
  label: string;
  weekStartDate: string;
  weekEndDate: string;
  status: string;
  isLocked: boolean;
  isCurrent: boolean;
  gamesCount: number;
  /** True only for the single preseason preview week — see lib/nflPickEm.ts. */
  isUpcomingPreview: boolean;
};

// Mirrors PICKEM_REWARD_POINTS in lib/nflPickEm.ts (and the header copy below).
// That module is server-only, so the value is restated rather than imported.
const NFL_PICK_REWARD_POINTS = 10;

type UserSummary = {
  picksCount: number;
  correctPicks: number;
  incorrectPicks: number;
  totalPoints: number;
  isComplete: boolean;
};

// Distinguishes the two degraded states the games route can report — see
// app/api/nfl-pickem/games/route.ts. "unresolved" takes priority: with no
// confirmed mode we can't even say whether spreads are applicable, so it is
// never collapsed into (or shown alongside) "unavailable".
type SpreadsBannerState = "unresolved" | "unavailable" | null;

// Exported as a pure function per round 3 Phase 7's precedent — this project
// has no DOM-rendering test harness (vitest.config.ts is environment: "node",
// no .test.tsx files), so the banner condition is unit-tested here instead of
// rendered in a browser.
export function getSpreadsBannerState(params: {
  scoringModeUnresolved: boolean | undefined;
  spreadsUnavailable: boolean | undefined;
}): SpreadsBannerState {
  if (params.scoringModeUnresolved) return "unresolved";
  if (params.spreadsUnavailable) return "unavailable";
  return null;
}

// Picking stays enabled in both states (round 4 Phase 3, item 3): blocking
// picks on a transient odds-feed blip or an unresolved settings read costs the
// player their entry for the week, which is worse than an informed blind pick.
const SPREADS_BANNER_COPY: Record<Exclude<SpreadsBannerState, null>, string> = {
  unavailable:
    "Spreads are temporarily unavailable — your picks will still be scored against the spread.",
  unresolved:
    "We couldn't confirm this venue's scoring rules — spreads are hidden until we do, but your picks are still being saved.",
};

export function NFLPickEmGameList({
  initialWeekId,
  onBack,
}: {
  initialWeekId?: string;
  /** Injected by GameLandingExperience — ends the analytics session and runs the venue return transition. */
  onBack?: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const router = useRouter();

  // Core state
  const [weeks, setWeeks] = useState<NFLWeekOption[]>([]);
  const [season, setSeason] = useState<number | null>(null);
  const [selectedWeekId, setSelectedWeekId] = useState<string>(initialWeekId || "");
  // The API's notion of "current" NFL week — distinct from selectedWeekId,
  // which the user can navigate away from via WeekSelector. Lets the
  // leaderboard tell a past, already-decided week apart from the live one.
  const [currentWeekId, setCurrentWeekId] = useState<string>("");
  // Bumped after a successful pick so the leaderboard refetches its own-row
  // stats without depending on picks/optimisticPicks state directly.
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);
  const [weekData, setWeekData] = useState<{
    week: {
      id: string;
      weekNumber: number;
      thursdayKickoff: string | null;
      status: string;
      isLocked: boolean;
    };
    scoringMode: NFLPickEmScoringMode;
    // Both undefined for standard-mode venues on a healthy read — see
    // app/api/nfl-pickem/games/route.ts for why these are kept distinct
    // rather than collapsed into one flag.
    scoringModeUnresolved: boolean | undefined;
    spreadsUnavailable: boolean | undefined;
    games: NFLGame[];
    userSummary?: UserSummary;
    /** The bar's NFL pick window (away-mode plan B2): one muted line under the weeks. */
    pickWindowLine?: string;
  } | null>(null);

  // UI state
  const [loadingWeeks, setLoadingWeeks] = useState(true);
  const [loadingGames, setLoadingGames] = useState(false);
  const pendingGamesRef = useRef(new Set<string>());
  const [pendingGames, setPendingGames] = useState<Set<string>>(new Set());
  const [saveMessage, setSaveMessage] = useState("");
  const [savedThisVisit, setSavedThisVisit] = useState(false);
  const [error, setError] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [venueId, setVenueId] = useState<string>("");

  // Optimistic state
  const [optimisticPicks, setOptimisticPicks] = useState<Record<string, string>>({});

  // Low-frequency clock so a game's lock state can flip to locked locally
  // once its kickoff passes, without waiting on a refetch of the
  // server-computed isLocked boolean.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(interval);
  }, []);

  // Refs for request deduplication
  const inFlightRequests = useRef<Record<string, AbortController>>({});

  // Mirrors of state read synchronously inside submitPick so the callback never
  // needs weekData/optimisticPicks in its dependency array (avoids stale closures
  // and callback churn on every pick).
  const optimisticPicksRef = useRef<Record<string, string>>({});
  const serverPicksRef = useRef<Record<string, string | undefined>>({});
  // Per-game request sequence number so an earlier, slower response can't
  // clobber a newer optimistic pick.
  const requestSeqRef = useRef<Record<string, number>>({});

  // Initialize user data
  useEffect(() => {
    setUserId(getUserId() || "");
    setVenueId(getVenueId() || "");
  }, []);

  // Keep the synchronous mirrors above in sync with the latest committed state
  useEffect(() => {
    const serverPicks: Record<string, string | undefined> = {};
    weekData?.games.forEach(game => {
      serverPicks[game.id] = game.userPickTeam;
    });
    serverPicksRef.current = serverPicks;
  }, [weekData]);

  // Load weeks list
  useEffect(() => {
    async function loadWeeks() {
      try {
        const response = await fetch("/api/nfl-pickem/weeks?includeComplete=true");
        const data = await response.json();

        if (!data.ok) throw new Error(data.error);

        setWeeks(data.weeks);
        setSeason(typeof data.season === "number" ? data.season : null);
        setCurrentWeekId(typeof data.currentWeekId === "string" ? data.currentWeekId : "");

        // Default to the API's currentWeekId. The initialWeekId prop (from
        // ?week=) wins if it names a week that's actually in the allowed
        // (past + current) list; otherwise fall back rather than erroring —
        // this is also what recovers a stale/pokeable future-week id.
        // Deliberately reads the *initial* week rather than the live
        // selectedWeekId: subscribing to the selection made this effect refetch
        // the whole week list every time the user changed weeks.
        const weekIsValid = data.weeks.some((w: NFLWeekOption) => w.id === initialWeekId);
        if (!initialWeekId || !weekIsValid) {
          const currentWeekId: string | null = data.currentWeekId;
          const target =
            data.weeks.find((w: NFLWeekOption) => w.id === currentWeekId) ||
            data.weeks[data.weeks.length - 1];
          if (target) setSelectedWeekId(target.id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load weeks");
      } finally {
        setLoadingWeeks(false);
      }
    }

    loadWeeks();
  }, [initialWeekId]);

  // Load games when week changes
  useEffect(() => {
    if (!selectedWeekId) return;

    // Cancel any in-flight requests
    Object.values(inFlightRequests.current).forEach(ctrl => ctrl.abort());
    inFlightRequests.current = {};

    async function loadGames() {
      setLoadingGames(true);
      setError("");

      const controller = new AbortController();
      inFlightRequests.current[selectedWeekId] = controller;

      try {
        const params = new URLSearchParams({ weekId: selectedWeekId });
        if (userId) params.set("userId", userId);
        if (venueId) params.set("venueId", venueId);

        const response = await fetch(`/api/nfl-pickem/games?${params}`, {
          signal: controller.signal,
        });

        const data = await response.json();
        if (!data.ok) throw new Error(data.error);

        // Only update if this request wasn't cancelled
        if (!controller.signal.aborted) {
          setWeekData({
            week: data.week,
            scoringMode: data.scoringMode === "spread" ? "spread" : "standard",
            scoringModeUnresolved: data.scoringModeUnresolved === true ? true : undefined,
            spreadsUnavailable: data.spreadsUnavailable === true ? true : undefined,
            games: data.games,
            userSummary: data.userSummary,
            pickWindowLine: typeof data.pickWindow?.line === "string" ? data.pickWindow.line : undefined,
          });

          // Clear optimistic picks for this week
          setOptimisticPicks({});
          optimisticPicksRef.current = {};
          requestSeqRef.current = {};
        }
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingGames(false);
        }
        delete inFlightRequests.current[selectedWeekId];
      }
    }

    loadGames();
  }, [selectedWeekId, userId, venueId]);

  // The ?week= sync belongs to the user action, not the fetch. Writing the URL
  // from inside loadGames made that effect depend on the navigation it had just
  // caused; a replace still pending when the user tapped the exit chevron then
  // fired after the push to /venue and yanked them back into the game.
  // window.location.search is read here (not useSearchParams) so nothing
  // subscribes to the URL and re-runs on it.
  const handleSelectWeek = useCallback((weekId: string) => {
    setSelectedWeekId(weekId);
    const params = new URLSearchParams(window.location.search);
    params.set("week", weekId);
    router.replace(`/nfl-pickem?${params.toString()}`, { scroll: false });
  }, [router]);

  // Submit pick handler. Reads pick/week state via refs (not closed-over state)
  // so this callback stays stable and never acts on a stale currentPick.
  const submitPick = useCallback(async (game: NFLGame, team: string) => {
    if (!userId || !venueId) {
      setError("Please join a venue to make picks");
      return;
    }

    if (game.isLocked || Date.parse(game.startsAt) <= Date.now()) {
      setError(game.pickWindowMessage ?? "Picks are locked for this game");
      return;
    }

    if (pendingGamesRef.current.has(game.id)) return;
    pendingGamesRef.current.add(game.id);
    setPendingGames(new Set(pendingGamesRef.current));
    setSaveMessage("");
    setError("");
    haptic("selection");
    const currentPick = optimisticPicksRef.current[game.id] ?? serverPicksRef.current[game.id];
    const isDeselect = currentPick === team;

    // Optimistic update — mutate the ref synchronously so a rapid second tap
    // (before this render commits) still reads the correct current pick.
    const nextPicks = { ...optimisticPicksRef.current };
    if (isDeselect) {
      delete nextPicks[game.id];
    } else {
      nextPicks[game.id] = team;
    }
    optimisticPicksRef.current = nextPicks;
    setOptimisticPicks(nextPicks);

    const seq = (requestSeqRef.current[game.id] ?? 0) + 1;
    requestSeqRef.current[game.id] = seq;

    try {
      const response = await fetch("/api/nfl-pickem/picks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isDeselect ? "clear" : undefined,
          userId,
          venueId,
          weekId: selectedWeekId,
          gameId: game.id,
          pickTeam: isDeselect ? undefined : team,
        }),
      });

      const data = await response.json();
      if (!data.ok) throw new Error(data.error);

      setSaveMessage("Pick saved");
      if (!isDeselect) setSavedThisVisit(true);
      setLeaderboardRefreshKey((value) => value + 1);
    } catch (err) {
      // A newer request for this game has since started — it owns the
      // optimistic state now, so this stale response must not roll it back.
      if (requestSeqRef.current[game.id] !== seq) return;

      const rolledBack = { ...optimisticPicksRef.current };
      if (currentPick) {
        rolledBack[game.id] = currentPick;
      } else {
        delete rolledBack[game.id];
      }
      optimisticPicksRef.current = rolledBack;
      setOptimisticPicks(rolledBack);
      setError(err instanceof Error ? err.message : "Failed to submit pick");
    } finally {
      pendingGamesRef.current.delete(game.id);
      setPendingGames(new Set(pendingGamesRef.current));
    }
  }, [userId, venueId, selectedWeekId]);

  // Memoized game list with optimistic updates
  const gamesWithOptimistic = useMemo(() => {
    if (!weekData) return [];
    return weekData.games.map(game => ({
      ...game,
      userPickTeam: optimisticPicks[game.id] !== undefined
        ? optimisticPicks[game.id]
        : game.userPickTeam,
      // Locked if the server says so, the bar's pick window is shut (B2), OR kickoff
      // has passed on the client's clock — display only; the server decides writes.
      isLocked: game.isLocked || Boolean(game.pickWindowMessage) || Date.parse(game.startsAt) <= now,
    }));
  }, [weekData, optimisticPicks, now]);

  // Weekly summary derived entirely from current pick state rather than the
  // server row, which is only refreshed by a full week reload. Blending a live
  // picksCount into stale correct/wrong counts let the accuracy bar disagree
  // with the tiles above it, and the stored is_complete goes stale the moment a
  // pick lands. The arithmetic mirrors recalculate_nfl_user_week: won =
  // correct, lost = wrong, 10 points per correct, complete = no pick still
  // pending (plus a has-picks guard, so an untouched week isn't "Complete").
  const displaySummary = useMemo(() => {
    if (!weekData?.userSummary) return undefined;

    let picksCount = 0;
    let correctPicks = 0;
    let incorrectPicks = 0;
    let pendingPicks = 0;

    for (const game of gamesWithOptimistic) {
      // A deselected pick keeps its stale userPickStatus, so gate on the team.
      if (!game.userPickTeam) continue;
      picksCount += 1;
      if (game.userPickStatus === "won") correctPicks += 1;
      else if (game.userPickStatus === "lost") incorrectPicks += 1;
      // Push and canceled are settled outcomes that score nothing — counting
      // either as pending would keep the week from ever reading complete.
      else if (game.userPickStatus !== "push" && game.userPickStatus !== "canceled") pendingPicks += 1;
    }

    return {
      ...weekData.userSummary,
      picksCount,
      correctPicks,
      incorrectPicks,
      totalPoints: correctPicks * NFL_PICK_REWARD_POINTS,
      isComplete: picksCount > 0 && pendingPicks === 0,
    };
  }, [weekData?.userSummary, gamesWithOptimistic]);

  const spreadsBannerState = useMemo(
    () =>
      getSpreadsBannerState({
        scoringModeUnresolved: weekData?.scoringModeUnresolved,
        spreadsUnavailable: weekData?.spreadsUnavailable,
      }),
    [weekData?.scoringModeUnresolved, weekData?.spreadsUnavailable]
  );

  // The preseason preview week (see buildNFLGameWeekOptions) — at most one
  // entry ever carries this flag, and only before any NFL week has started.
  const previewWeek = useMemo(() => weeks.find((week) => week.isUpcomingPreview), [weeks]);
  const previewWeekKickoffLabel = useMemo(() => {
    if (!previewWeek) return "";
    return formatCalendarDate(previewWeek.weekStartDate, { month: "long", day: "numeric" });
  }, [previewWeek]);

  // Day-sections, in chronological order — grouped by the server-computed
  // dayGroupKey/dayGroupLabel (lib/nflPickEm.ts), never re-sorted here.
  // gamesWithOptimistic is already server-sorted by kickoff, so reducing in
  // order and keying on first appearance preserves that order.
  const dayGroups = useMemo(() => {
    const order: string[] = [];
    const byKey = new Map<string, { key: string; label: string; isThursdayNight: boolean; games: typeof gamesWithOptimistic }>();

    for (const game of gamesWithOptimistic) {
      let group = byKey.get(game.dayGroupKey);
      if (!group) {
        group = {
          key: game.dayGroupKey,
          label: game.dayGroupLabel,
          isThursdayNight: game.isThursdayNightSection,
          games: [],
        };
        byKey.set(game.dayGroupKey, group);
        order.push(game.dayGroupKey);
      }
      group.games.push(game);
    }

    return order.map((key) => byKey.get(key)!);
  }, [gamesWithOptimistic]);

  // Render
  return (
    <div className="min-h-[100dvh] touch-pan-y bg-ht-canvas pb-[max(env(safe-area-inset-bottom),24px)]">
      <GameAppBar game="nfl-pickem" onExit={onBack} />

      <div className="space-y-4 px-3 pt-3">
        {/* Header */}
        <section className="rounded-2xl border border-ht-pickem-card-edge bg-ht-surface px-4 py-4 shadow-ht-panel">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🏈</span>
            <h1
              className="text-[22px] leading-none text-ht-pickem-accent"
              style={{ fontFamily: "var(--ht-font-display)" }}
            >
              NFL Pick &rsquo;Em
            </h1>
          </div>
          <p className="mt-2 text-footnote font-semibold leading-relaxed text-ht-fg-muted">
            {previewWeek && selectedWeekId === previewWeek.id
              ? `Pick winners for every NFL matchup. The season kicks off ${previewWeekKickoffLabel}. Correct picks are worth 10 points. Picks lock at kickoff.`
              : "Pick winners for every NFL matchup this week. Correct picks are worth 10 points. Picks lock at kickoff."}
          </p>
        </section>

        {/* Active reward awareness (Phase 8) — self-fetched, above the games list */}
        <NFLPickEmRewardBanner />

        {/* Week Selector */}
        {loadingWeeks ? (
          <div className="flex items-center justify-center py-8">
            <HightopLoader size="sm" variant="card" showLabel label="Loading weeks..." />
          </div>
        ) : weeks.length > 0 ? (
          <WeekSelector
            weeks={weeks}
            selectedWeekId={selectedWeekId}
            onSelect={handleSelectWeek}
          />
        ) : (
          <section className="rounded-2xl border border-amber-300/30 bg-ht-warn-wash-soft px-4 py-5 text-center">
            <h2 className="text-[15px] font-black text-ht-countdown-soft">NFL weeks are not available yet</h2>
            <p className="mt-2 text-caption font-semibold leading-relaxed text-ht-warn-note">
              Check back once the current week opens on Thursday.
            </p>
          </section>
        )}
        {weekData?.pickWindowLine ? (
          <p className="px-1 text-caption font-semibold text-ht-fg-muted" data-testid="nfl-pickem-pick-window">
            {weekData.pickWindowLine}
          </p>
        ) : null}

        {/* Weekly Summary */}
        {weekData && displaySummary && (
          <WeeklySummary
            summary={displaySummary}
            weekNumber={weekData.week.weekNumber}
            isComplete={displaySummary.isComplete}
          />
        )}

        {/* Error Display */}
        <AnimatePresence>
          <p role="status" className="sr-only">{saveMessage}</p>
          {error && (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              className="rounded-xl border border-rose-500/45 bg-ht-danger-wash px-4 py-3" transition={reducedMotion ? { duration: 0 } : undefined}
            >
              <p className="text-caption font-semibold text-ht-danger-fg" role="alert">{error}</p>
              <button
                onClick={() => setError("")}
                className="mt-1 text-caption text-ht-loss-fg underline"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Games Loading */}
        {loadingGames && !weekData && (
          <div className="flex items-center justify-center py-12">
            <HightopLoader size="md" variant="card" showLabel label="Loading games..." />
          </div>
        )}

        {/* Degraded scoring-mode/spread-line surface — week-wide, not per-card */}
        {weekData && spreadsBannerState && (
          <section className="rounded-xl border border-amber-500/40 bg-ht-warn-wash-soft px-4 py-3">
            <p className="text-caption font-semibold leading-relaxed text-ht-countdown">
              {SPREADS_BANNER_COPY[spreadsBannerState]}
            </p>
          </section>
        )}

        {/* Games List — one section per day, in chronological order */}
        {weekData && (
          <div className="space-y-4">
            {dayGroups.map((group) => (
              <section key={group.key}>
                <h2
                  className={`mb-2 flex items-center gap-2 text-caption font-black uppercase tracking-[0.16em] ${
                    group.isThursdayNight ? "text-ht-pickem-accent" : "text-ht-fg-muted"
                  }`}
                >
                  {group.isThursdayNight && <span>🏈</span>} {group.label}
                </h2>
                <div className="space-y-2.5">
                  {group.games.map(game => (
                    <NFLGameCard
                      saving={pendingGames.has(game.id)}
                      key={game.id}
                      game={game}
                      onPick={submitPick}
                      isLocked={game.isLocked}
                      scoringMode={weekData.scoringMode}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <PickEmAppOffer pickSaved={savedThisVisit || Boolean(weekData?.games.some((game) => game.userPickTeam))} />

        {/* Tiebreaker */}
        {weekData && venueId && selectedWeekId && (
          <NFLTiebreakerCard venueId={venueId} userId={userId} weekId={selectedWeekId} />
        )}

        {/* Leaderboard */}
        {venueId && selectedWeekId && (
          <NFLPickEmLeaderboard
            venueId={venueId}
            userId={userId}
            weekId={selectedWeekId}
            season={season}
            currentWeekId={currentWeekId}
            refreshKey={leaderboardRefreshKey}
          />
        )}
      </div>
    </div>
  );
}
