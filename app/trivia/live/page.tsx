"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNativeBackHandler } from "@/components/navigation/nativeBackButton";
import { AnimatePresence, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { AnswerScreen } from "@/components/live-trivia/AnswerScreen";
import { FinalScreen } from "@/components/live-trivia/FinalScreen";
import { BeforeGameScreen } from "@/components/live-trivia/BeforeGameScreen";
import { LateScreen } from "@/components/live-trivia/LateScreen";
import { QuestionScreen } from "@/components/live-trivia/QuestionScreen";
import { RoundBreakScreen } from "@/components/live-trivia/RoundBreakScreen";
import { BreakPopUp } from "@/components/live-trivia/BreakPopUp";
import { ClockNumber } from "@/components/live-trivia/Clock";
import { SponsorAd } from "@/components/live-trivia/SponsorAd";
import { TopBar } from "@/components/live-trivia/TopBar";
import { useLeaving } from "@/components/live-trivia/useLeaving";
import { useRoundBreak, useSecondsUntil } from "@/components/live-trivia/useRoundBreak";
import { breakEndsAt } from "@/lib/liveTriviaBreak";
import { allowScreenWakeLock, useScreenWakeLock } from "@/lib/useScreenWakeLock";
import type { FinalStandings, LiveState, PlayedStats, PopupAd } from "@/components/live-trivia/types";
import { arrivesLate, lateWords, liveTriviaDay, selectLiveTriviaPhoneScreen, type LiveTriviaPhase } from "@/lib/liveTriviaPhoneScreen";
import { getUserId, getVenueId, getUsername } from "@/lib/storage";
import { useScheduleUpdatedFlash } from "@/lib/hooks/useScheduleUpdatedBroadcast";
import { navigateBackToVenue } from "@/lib/venueGameTransition";
import {
  resolveLiveTriviaVenueContext,
  type LiveTriviaVenueSource,
} from "@/lib/liveTriviaClientState";
import {
  FORFEIT_TITLE, LEAVE_WARNING, MAY_LEAVE, NOT_SENT, TIMES_UP, forfeitMessage, isForfeit, liveTriviaGame, recallLiveTrivia, rememberLiveTrivia, type LiveTriviaMemory, type QuestionStatus,
} from "@/lib/liveTriviaPresence";
import { LIVE_FORFEIT, LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { liveTriviaReaction, liveTriviaVerdict, type SubmissionResult } from "@/lib/liveTriviaVerdict";
import { useIsNativeApp } from "@/lib/useIsNativeApp";
import { RoundStartCountdownOverlay } from "@/components/animations/RoundStartCountdownOverlay";
import { ReportSheet, useHeldReport } from "@/components/trivia/ReportQuestionSheet";
import { useAnimationTrigger } from "@/components/animations/AnimationTriggerProvider";
import { VenuePresenceBoundary, useVenuePresence } from "@/components/venue/VenuePresenceBoundary";
import { buildLiveTriviaStorySharePayload } from "@/lib/socialShare/storyPayloads";
import { useVisibleFrame, type FrameSize } from "@/lib/useVisibleFrame";

/** Exactly what the player can see: the keyboard shrinks it, and the page behind it is too short to scroll. */
const FRAME = "fixed inset-x-0 top-[var(--lt-top,0px)] flex h-[var(--lt-height,100dvh)] flex-col overflow-hidden bg-slate-950 text-white";
/** The keyboard is up, or the screen is as short as if it were (a phone on its side). */
const COMPACT_BELOW_PX = 430;
const isCompact = ({ height, keyboard }: FrameSize): boolean => keyboard || height < COMPACT_BELOW_PX;

const SHOULD_DEBUG_LIVE_TRIVIA = process.env.NODE_ENV !== "production";

function debugLiveTrivia(message: string, details: Record<string, unknown>) {
  if (!SHOULD_DEBUG_LIVE_TRIVIA) return;
  console.info(`[live-trivia][live-page] ${message}`, details);
}

/** One evening's game. A weekly game has the same schedule every time. */
const occasionOf = (scheduleId?: string, occurrenceDate?: string): string => `${scheduleId ?? ""}|${occurrenceDate ?? ""}`;
/** "" between questions. */
const questionKeyOf = (state: LiveState | null): string =>
  state?.isGameActive && state.scheduleId && state.currentRound && state.currentQuestionIndex ? `${state.scheduleId}:${state.currentRound}:${state.currentQuestionIndex}` : "";

/** From this long before a game to this long after its time, the phone asks every second: nobody should miss the first question. */
const STARTING_FROM_SECONDS = 10;
const STARTING_UNTIL_SECONDS = -25;
/** By the server's clock, for a phone whose own is wrong. */
const STARTING_SOON_SECONDS = 15;

/** Its message is for the player. Anything else that goes wrong is a lost connection. */
class SendError extends Error {}

function toLiveIntermissionVariant(roundNumber: number): number {
  const safeRound = Math.max(1, Math.floor(roundNumber));
  return ((safeRound - 1) % 12) + 1;
}

function LiveShowdownPageContent() {
  const searchParams = useSearchParams();
  const { triggerAnimation } = useAnimationTrigger();
  const [state, setState] = useState<LiveState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState("");
  const [submittedKey, setSubmittedKey] = useState("");
  const [forfeitKey, setForfeitKey] = useState("");
  // Retain the last known leaderboard so the post-game screen can show Final
  // Standings even after the engine stops returning leaderboard data.
  const [savedLeaderboard, setSavedLeaderboard] = useState<typeof state extends null ? never : NonNullable<typeof state>["leaderboard"]>(null);
  const [savedViewerRank, setSavedViewerRank] = useState<number | null>(null);
  const [savedViewerRoundByRound, setSavedViewerRoundByRound] = useState<typeof state extends null ? never : NonNullable<typeof state>["viewerRoundByRound"]>(null);
  const [submitMessage, setSubmitMessage] = useState("");
  // The open report sheet lives here, not in the question's panel, so the next question doesn't close it.
  const report = useHeldReport();
  const reportSheetOpen = Boolean(report.held) && !report.minimized;
  /** The question whose answer is on its way. */
  const [sendingKey, setSendingKey] = useState("");
  const [resultByKey, setResultByKey] = useState<Record<string, SubmissionResult>>({});
  const [isLeaving, setIsLeaving] = useState(false);
  const [popupAd, setPopupAd] = useState<PopupAd | null>(null);
  const [isEngineReady, setIsEngineReady] = useState(false);
  /** The game they tapped Join for (occasionOf). */
  const [joinedOccasion, setJoinedOccasion] = useState("");
  const joinedOccasionRef = useRef("");
  /** How they came into the game that is on: decided once, on the first word of it while they are looking. */
  const [arrival, setArrival] = useState({ occasion: "", waitsFor: "", waitEndsAt: 0 });
  const arrivedOccasionRef = useRef("");
  /** The game this player has taken part in (LiveTriviaMemory.hasTakenPart). */
  const tookPartRef = useRef("");
  const [hasJoinedSession, setHasJoinedSession] = useState(false);
  const [participatingQuestionKeys, setParticipatingQuestionKeys] = useState<Record<string, true>>({});
  const joinedScheduleRef = useRef("");
  const lobbyAdKeyRef = useRef("");
  const activeKeyRef = useRef("");
  const submitRef = useRef<(submittedAnswer: string) => Promise<void>>(() => Promise.resolve());
  /** When the question stops taking answers, by the phone's clock. 0 when it takes none. */
  const [questionEndsAt, setQuestionEndsAt] = useState(0);
  /** When the round break ends, by the phone's clock. */
  const [breakEnd, setBreakEnd] = useState(0);
  const [fetchFailureCategory, setFetchFailureCategory] = useState<
    "missing_venue" | "network" | "non_ok_payload" | "missing_fields" | "invalid_date" | null
  >(null);
  const venueIdFromUrl = String(searchParams?.get("venueId") ?? "").trim();
  const storedVenueId = String(getVenueId() ?? "").trim();
  const venueContext = resolveLiveTriviaVenueContext({
    routeVenueId: venueIdFromUrl,
    storedVenueId,
  });
  const resolvedVenueId = venueContext.venueId;
  const venuePresence = useVenuePresence();
  const isNativeApp = useIsNativeApp();
  const resolvedVenueSource: LiveTriviaVenueSource = venueContext.source;
  const answerInputRef = useRef<HTMLInputElement>(null);
  const compact = useVisibleFrame("lt", isCompact, false);
  /** The first question this player answered in this game. */
  const [firstAnswer, setFirstAnswer] = useState({ game: "", key: "" });

  const activeKey = useMemo(() => questionKeyOf(state), [state]);
  const viewerId = (getUserId() ?? "").trim();

  // The next game. By the phone's clock: the server's own count can be half a minute old (its answer is cached).
  const nextGame = state?.isGameActive ? null : state?.nextSchedule ?? null;
  const secondsToStart = useSecondsUntil(nextGame ? Date.parse(nextGame.startTime) : 0);
  const nextDay = nextGame ? liveTriviaDay(nextGame, secondsToStart) : null;
  const nextOccasion = nextGame ? occasionOf(nextGame.id, nextGame.occurrenceDate) : "";
  /** Kept on the phone too, so a reload before the game doesn't ask them to join again. */
  const nextMemoryKey = nextGame ? liveTriviaGame(viewerId, { isGameActive: true, scheduleId: nextGame.id, occurrenceDate: nextGame.occurrenceDate }) : "";
  const wasJoined = useMemo(() => recallLiveTrivia(nextMemoryKey) !== null, [nextMemoryKey]);

  const hasArrived = Boolean(state?.isGameActive) && arrival.occasion === occasionOf(state?.scheduleId, state?.occurrenceDate);
  const isWaiting = hasArrived && state?.activePhase === "answering" && arrival.waitsFor === activeKey;
  /** In the game that is on. */
  const isIn = hasArrived && !isWaiting;

  const screen = selectLiveTriviaPhoneScreen({
    hasPlayed: Object.keys(participatingQuestionKeys).length > 0,
    isGameActive: Boolean(state?.isGameActive),
    activePhase: state?.activePhase ?? null,
    isFinalResultsWindow: Boolean(state?.isFinalResultsWindow),
    arrival: isIn ? "in" : isWaiting ? "late" : "unknown",
    nextGame: !nextDay ? "none" : nextDay.isToday ? "today" : "later",
    hasJoined: Boolean(nextOccasion) && (joinedOccasion === nextOccasion || wasJoined),
  });
  const isPostGame = screen === "final";

  const postGameStats = useMemo((): PlayedStats | null => {
    const keys = Object.keys(participatingQuestionKeys);
    if (keys.length === 0) return null;
    let correct = 0;
    let streak = 0;
    let bestStreak = 0;
    const byRound: Record<number, { correct: number; total: number }> = {};
    for (const key of keys) {
      const parts = key.split(":");
      const round = Number(parts[parts.length - 2]);
      const result = resultByKey[key];
      const isCorrect = Boolean(result?.isCorrect);
      if (isCorrect) { correct++; streak++; bestStreak = Math.max(bestStreak, streak); }
      else { streak = 0; }
      if (Number.isFinite(round)) {
        byRound[round] = byRound[round] ?? { correct: 0, total: 0 };
        byRound[round].total++;
        if (isCorrect) byRound[round].correct++;
      }
    }
    return {
      total: keys.length,
      correct,
      correctRate: keys.length > 0 ? Math.round((correct / keys.length) * 100) : 0,
      bestStreak,
      byRound,
    };
  }, [participatingQuestionKeys, resultByKey]);

  // Post-game standings derived from the venue leaderboard + viewer recap.
  // Falls back to the last saved leaderboard when state no longer carries live data.
  const postGameLeaderboard = useMemo((): FinalStandings | null => {
    const board = (state?.leaderboard && state.leaderboard.length > 0 ? state.leaderboard : savedLeaderboard) ?? null;
    if (!board || board.length === 0) return null;

    const champion = board[0] ?? null;
    const podium = board.slice(0, 3);

    const rounds = (state?.viewerRoundByRound ?? savedViewerRoundByRound) ?? [];
    const totalCorrect = rounds.reduce((sum, round) => sum + round.correctCount, 0);
    const totalAnswered = rounds.reduce((sum, round) => sum + round.totalAnswered, 0);
    const correctRate = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

    // Rank gained = standings as of round 1 vs. final rank (positive = climbed).
    // Approximate: round-1 standing is computed among the returned (top) entries.
    let rankGained: number | null = null;
    const finalRank = (state?.viewerRank ?? savedViewerRank) ?? null;
    const viewerEntry = viewerId ? board.find((entry) => entry.userId === viewerId) : null;
    if (finalRank != null && viewerEntry) {
      const viewerRoundOne = viewerEntry.roundPoints[1] ?? 0;
      const aheadAtRoundOne = board.filter((entry) => (entry.roundPoints[1] ?? 0) > viewerRoundOne).length;
      rankGained = aheadAtRoundOne + 1 - finalRank;
    }

    // Viewer's total score: prefer leaderboard entry; fall back to summing round-by-round.
    const viewerScore =
      viewerEntry?.totalPoints ??
      rounds.reduce((sum, r) => sum + r.points, 0);

    const isChampion = Boolean(viewerId && champion?.userId === viewerId);

    return { champion, podium, totalCorrect, totalAnswered, correctRate, rankGained, viewerEntry, viewerScore, isChampion };
  }, [state?.leaderboard, state?.viewerRoundByRound, state?.viewerRank, viewerId, savedLeaderboard, savedViewerRank, savedViewerRoundByRound]);

  const liveTriviaStorySharePayload = useMemo(() => {
    if (!isPostGame || !postGameStats) return null;

    const username = (getUsername() ?? "").trim() || "Player";
    const venueName = state?.venueName ?? null;
    const finalRank = (state?.viewerRank ?? savedViewerRank) ?? null;
    const finalPoints = postGameLeaderboard?.viewerScore ?? postGameStats.correct * 10;
    const correctRate = postGameLeaderboard?.correctRate ?? postGameStats.correctRate;

    return buildLiveTriviaStorySharePayload({
      venueId: resolvedVenueId || "unknown-venue",
      venueName,
      userId: viewerId || "unknown-user",
      username,
      finalRank,
      finalPoints,
      correctRate,
      isChampion: postGameLeaderboard?.isChampion ?? false,
    });
  }, [
    isPostGame,
    postGameLeaderboard?.correctRate,
    postGameLeaderboard?.isChampion,
    postGameLeaderboard?.viewerScore,
    postGameStats,
    resolvedVenueId,
    savedViewerRank,
    state?.venueName,
    state?.viewerRank,
    viewerId,
  ]);

  useEffect(() => {
    setForfeitKey("");
    setSubmitMessage("");
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("live_showdown_forfeited");
      window.localStorage.removeItem("liveTriviaForfeit");
      window.localStorage.removeItem("tp_live_showdown_forfeit");
    }
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    debugLiveTrivia("resolved_venue_context", {
      resolvedVenueId: resolvedVenueId || null,
      source: resolvedVenueSource,
      routeVenueId: venueIdFromUrl || null,
      storedVenueId: storedVenueId || null,
    });
  }, [resolvedVenueId, resolvedVenueSource, storedVenueId, venueIdFromUrl]);

  const fetchState = useCallback(async () => {
    let failureReason: "missing_venue" | "network" | "non_ok_payload" | "missing_fields" | "invalid_date" | null = null;
    if (!resolvedVenueId) {
      setState(null);
      setLoading(false);
      failureReason = "missing_venue";
      setFetchFailureCategory(failureReason);
      setError("Venue session not found. Return to your venue page and rejoin Live Trivia.");
      debugLiveTrivia("state_fetch_skipped", {
        reason: failureReason,
        resolvedVenueId: null,
      });
      return;
    }

    try {
      const userId = String(getUserId() ?? "").trim();
      const params = new URLSearchParams();
      if (resolvedVenueId) params.set("venueId", resolvedVenueId);
      if (userId) params.set("userId", userId);
      const query = params.size > 0 ? `?${params.toString()}` : "";
      const askedAt = Date.now();
      const response = await fetch(`/api/trivia/live/state${query}`, { cache: "no-store" });
      const payload = (await response.json()) as { ok: boolean; state?: LiveState; error?: string };
      const heardAt = Date.now();
      if (!payload.ok) {
        failureReason = "non_ok_payload";
        setFetchFailureCategory(failureReason);
        debugLiveTrivia("state_fetch_failed", {
          reason: failureReason,
          resolvedVenueId,
          ok: payload.ok,
          error: payload.error ?? null,
        });
        throw new Error("Can't connect. Trying again.");
      }
      if (!payload.state) {
        failureReason = "missing_fields";
        setFetchFailureCategory(failureReason);
        debugLiveTrivia("state_fetch_failed", {
          reason: failureReason,
          resolvedVenueId,
          ok: payload.ok,
        });
        throw new Error("Live Trivia state response is missing required data.");
      }
      const nextStartTimeRaw = String(payload.state.nextSchedule?.startTime ?? "").trim();
      if (nextStartTimeRaw && !Number.isFinite(Date.parse(nextStartTimeRaw))) {
        failureReason = "invalid_date";
        setFetchFailureCategory(failureReason);
        debugLiveTrivia("state_fetch_failed", {
          reason: failureReason,
          resolvedVenueId,
          nextStartTime: nextStartTimeRaw,
        });
        throw new Error("Live Trivia schedule data is invalid. Please retry from your venue page.");
      }

      debugLiveTrivia("state_summary", {
        ok: payload.ok,
        resolvedVenueId,
        source: resolvedVenueSource,
        isGameActive: payload.state.isGameActive,
        hasNextSchedule: Boolean(payload.state.nextSchedule),
        nextStartTime: nextStartTimeRaw || null,
      });

      const occasion = occasionOf(payload.state.scheduleId, payload.state.occurrenceDate);
      // A page nobody is looking at doesn't arrive: a player who comes back to it an hour later does.
      if (payload.state.isGameActive && arrivedOccasionRef.current !== occasion && document.visibilityState !== "hidden") {
        arrivedOccasionRef.current = occasion;
        const { activePhase, secondsRemaining } = payload.state;
        const isInGame = joinedOccasionRef.current === occasion || recallLiveTrivia(liveTriviaGame(userId, payload.state)) !== null;
        const isLate = arrivesLate({ isInGame, activePhase, secondsRemaining });
        setArrival({ occasion, waitsFor: isLate ? questionKeyOf(payload.state) : "", waitEndsAt: askedAt + secondsRemaining * 1000 });
        // A page left open since the last game. Tonight's questions have the same keys as last night's.
        setParticipatingQuestionKeys({});
        setResultByKey({});
        setSubmittedKey("");
        setForfeitKey("");
        setSavedLeaderboard(null);
        setSavedViewerRank(null);
        setSavedViewerRoundByRound(null);
      }

      // With the state, never before it: this time belongs to that question.
      setState(payload.state);
      setQuestionEndsAt(payload.state.isGameActive && payload.state.activePhase === "answering" ? askedAt + payload.state.secondsRemaining * 1000 : 0);
      const { isGameActive: isOn, activePhase, secondsRemaining: seconds } = payload.state;
      setBreakEnd((known) => (isOn && activePhase === "mid_game_break" ? breakEndsAt(known, { askedAt, heardAt, seconds }) : 0));
      setFetchFailureCategory(null);
      const viewerResult = payload.state.viewerResult;
      if (
        viewerResult &&
        viewerResult.submittedAnswer &&
        viewerResult.scheduleId &&
        Number.isFinite(viewerResult.roundNumber) &&
        Number.isFinite(viewerResult.questionIndex)
      ) {
        const viewerKey = `${viewerResult.scheduleId}:${viewerResult.roundNumber}:${viewerResult.questionIndex}`;
        setResultByKey((current) => ({
          ...current,
          [viewerKey]: {
            isCorrect: Boolean(viewerResult.isCorrect),
            submittedAnswer: viewerResult.submittedAnswer,
            pointsAwarded: Number(viewerResult.pointsAwarded) || 0,
            pendingClosestGuess: Boolean(viewerResult.pendingClosestGuess),
            closestGuess: viewerResult.closestGuess,
          },
        }));
      }
      setIsEngineReady(true);
      setError("");
    } catch (e) {
      const reason = failureReason ?? "network";
      setFetchFailureCategory(reason);
      debugLiveTrivia("state_fetch_failed", {
        reason,
        resolvedVenueId: resolvedVenueId || null,
        error: e instanceof Error ? e.message : "unknown",
      });
      setError(reason === "missing_fields" || reason === "invalid_date" ? "Live Trivia isn't ready. Trying again." : "Can't connect. Trying again.");
    } finally {
      setLoading(false);
    }
  }, [resolvedVenueId, resolvedVenueSource]);

  const loadPopupAd = useCallback(async (options: { displayTrigger: "on-load" | "round-end"; roundNumber?: number }) => {
    const venueId = resolvedVenueId;
    const params = new URLSearchParams({
      slot: "popup-on-entry",
      pageKey: "live-trivia",
      adType: "popup",
      displayTrigger: options.displayTrigger,
    });
    if (venueId) {
      params.set("venueId", venueId);
    }
    if (Number.isFinite(options.roundNumber)) {
      params.set("roundNumber", String(Math.floor(Number(options.roundNumber))));
    }
    const response = await fetch(`/api/ads/slot?${params.toString()}`, { cache: "no-store" });
    const payload = (await response.json()) as {
      ok: boolean;
      ad?: PopupAd | null;
      error?: string;
    };
    if (!payload.ok) {
      throw new Error(payload.error ?? "Failed to load ad slot.");
    }
    return payload.ad ?? null;
  }, [resolvedVenueId]);

  // No game on: every 15 seconds, and the countdown runs on the phone. A game on, or about to be: every second.
  // Slow to 15s on the final results screen since state no longer changes.
  const isGameActive = Boolean(state?.isGameActive);
  const isFinalResultsWindow = Boolean(state?.isFinalResultsWindow);
  const isStarting =
    Boolean(nextGame) &&
    ((secondsToStart <= STARTING_FROM_SECONDS && secondsToStart > STARTING_UNTIL_SECONDS) || (state?.secondsRemaining ?? Infinity) <= STARTING_SOON_SECONDS);
  const isEverySecond = isStarting || (isGameActive && !isFinalResultsWindow);
  useEffect(() => {
    void fetchState();
    const intervalMs = isEverySecond ? 1000 : 15_000;
    const timer = window.setInterval(() => void fetchState(), intervalMs);
    return () => window.clearInterval(timer);
  }, [fetchState, isEverySecond]);

  // An admin creating/editing/deleting a Live Trivia schedule broadcasts
  // "schedule_updated" on this venue's channel (see lib/liveShowdownAdmin.ts)
  // — refetch immediately instead of waiting out the 15s idle poll above.
  const scheduleJustUpdated = useScheduleUpdatedFlash(
    resolvedVenueId ? `live-trivia-session:${resolvedVenueId}` : null,
    fetchState,
  );

  useEffect(() => {
    setAnswer("");
    setSubmitMessage("");
  }, [activeKey]);

  // Clear forfeit as soon as the answering phase ends (answer is revealed).
  // This unlocks the screen and dismisses the forfeit modal during rest_warning,
  // rather than making the user wait until the next question arrives.
  useEffect(() => {
    if (state?.isGameActive && state.activePhase !== "answering") {
      setForfeitKey("");
    }
  }, [state?.activePhase, state?.isGameActive]);

  // Persist leaderboard data so the post-game screen can display Final Standings
  // even after the engine stops returning live leaderboard state.
  useEffect(() => {
    if (state?.leaderboard && state.leaderboard.length > 0) {
      setSavedLeaderboard(state.leaderboard);
    }
    if (state?.viewerRank != null) setSavedViewerRank(state.viewerRank);
    if (state?.viewerRoundByRound && state.viewerRoundByRound.length > 0) {
      setSavedViewerRoundByRound(state.viewerRoundByRound);
    }
  }, [state?.leaderboard, state?.viewerRank, state?.viewerRoundByRound]);

  // The sponsor banner lies over the bottom of the screen: it gives way to the answer box, and comes back with the answer.
  const isQuestionUp = screen === "question";
  useEffect(() => {
    document.documentElement.toggleAttribute("data-live-question", isQuestionUp);
    return () => document.documentElement.removeAttribute("data-live-question");
  }, [isQuestionUp]);

  // A new question while the sheet is open: shrink it to the "Finish report" bar (the draft stays).
  const { held: heldReport, minimize: minimizeReport, clearAll: clearReport } = report;
  useEffect(() => {
    if (heldReport && activeKey && heldReport.key !== activeKey) minimizeReport();
  }, [activeKey, heldReport, minimizeReport]);

  // The sheet leaving the screen (closed, sent or shrunk) hands focus back to the answer box. A picture stays large.
  const hasPicture = Boolean(state?.activeQuestion?.imageUrl);
  const sheetWasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = sheetWasOpenRef.current;
    sheetWasOpenRef.current = reportSheetOpen;
    if (!wasOpen || reportSheetOpen || hasPicture) return;
    const frame = requestAnimationFrame(() => answerInputRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [hasPicture, reportSheetOpen]);

  useEffect(() => {
    if (!isIn || !hasJoinedSession) return;
    if (!state?.isGameActive || state.activePhase !== "answering" || !activeKey) return;
    setParticipatingQuestionKeys((current) => {
      if (current[activeKey]) return current;
      return { ...current, [activeKey]: true };
    });
  }, [activeKey, hasJoinedSession, isIn, state]);

  useEffect(() => {
    if (!state?.isGameActive || !state.scheduleId) {
      joinedScheduleRef.current = "";
      setHasJoinedSession(false);
      setForfeitKey("");
      clearReport();
      lobbyAdKeyRef.current = "";
      return;
    }

    if (joinedScheduleRef.current && state.scheduleId && joinedScheduleRef.current !== state.scheduleId) {
      // A genuinely new game started — clear prior session so keys don't bleed across games.
      joinedScheduleRef.current = "";
      setHasJoinedSession(false);
      setParticipatingQuestionKeys({});
    }

    if (
      isIn &&
      isEngineReady &&
      state.activePhase === "answering" &&
      activeKey &&
      document.visibilityState === "visible" &&
      document.hasFocus()
    ) {
      if (joinedScheduleRef.current !== state.scheduleId) {
        setParticipatingQuestionKeys({});
      }
      joinedScheduleRef.current = state.scheduleId;
      setHasJoinedSession(true);
    }
  }, [activeKey, clearReport, isEngineReady, isIn, state]);

  // The round break. "" in the final results: nothing comes after them.
  const breakId =
    state?.isGameActive && state.activePhase === "mid_game_break" && !state.isFinalResultsWindow && state.scheduleId && state.currentRound && state.currentRound < state.totalRounds
      ? [viewerId, state.scheduleId, state.occurrenceDate ?? "", state.currentRound].join("|")
      : "";
  const breakSeconds = useSecondsUntil(breakId ? breakEnd : 0);
  const breakIdRef = useRef("");
  useEffect(() => { breakIdRef.current = breakId; }, [breakId]);
  const currentRound = state?.currentRound ?? 0;
  const onAdDue = useCallback((id: string) => {
    const variantRound = toLiveIntermissionVariant(currentRound);
    window.dispatchEvent(new CustomEvent("tp:trivia-round-banner", { detail: { pageKey: "live-trivia", roundNumber: variantRound } }));
    void loadPopupAd({ displayTrigger: "round-end", roundNumber: variantRound })
      .then((ad) => {
        if (ad && breakIdRef.current === id) setPopupAd(ad);
      })
      .catch(() => undefined);
  }, [currentRound, loadPopupAd]);
  const { isPopUpOpen, closePopUp } = useRoundBreak({
    id: breakId,
    secondsLeft: breakSeconds,
    isInQuestion: screen === "question" || screen === "answer",
    isOnScreen: screen === "break",
    adDelaySeconds: Math.max(0, Math.min(300, Math.floor(Number(state?.intermissionAdDelaySeconds ?? 10)))),
    isAdOpen: Boolean(popupAd),
    onAdDue,
  });

  // An ad never covers a question, whether it was opened in the break or before the game.
  const isPlayingRound = Boolean(state?.isGameActive && (state.activePhase === "answering" || state.activePhase === "rest_warning"));
  useEffect(() => {
    if (isPlayingRound && popupAd) setPopupAd(null);
  }, [isPlayingRound, popupAd]);

  // A locked phone forfeits the question, and misses the end of the break.
  useScreenWakeLock(isGameActive && !isFinalResultsWindow);

  // For those who joined before the game. Someone who goes straight in never sees it.
  useEffect(() => {
    if (screen !== "joined" || !state?.nextSchedule?.id) {
      return;
    }
    if (state.nextSchedule.lobbyAdEnabled === false) {
      return;
    }

    const nextScheduleKey = state.nextSchedule.id;
    if (lobbyAdKeyRef.current === nextScheduleKey) {
      return;
    }

    lobbyAdKeyRef.current = nextScheduleKey;
    void loadPopupAd({ displayTrigger: "on-load" })
      .then((ad) => {
        if (ad) {
          setPopupAd(ad);
        }
      })
      .catch(() => undefined);
  }, [loadPopupAd, screen, state?.nextSchedule]);

  const game = liveTriviaGame(viewerId, state);
  /** A tap in the answer box, or a letter. The keyboard opening by itself isn't one (H12). */
  const onTakePart = useCallback(() => {
    if (!game || tookPartRef.current === game) return;
    tookPartRef.current = game;
    rememberLiveTrivia(game, { hasTakenPart: true });
  }, [game]);

  const submit = useCallback(
    async (submittedAnswer: string) => {
      if (venuePresence.isInteractionBlocked) return;
      if (!state?.isGameActive || !state.scheduleId || !state.currentRound || !state.currentQuestionIndex) return;
      const isForfeiting = isForfeit(submittedAnswer);
      const userId = (getUserId() ?? "").trim();
      const venueId = resolvedVenueId;
      if (!userId) {
        setSubmitMessage("Join a venue first.");
        return;
      }
      if (!venueId) {
        setSubmitMessage("Venue session not found. Rejoin your venue.");
        return;
      }

      const key = activeKey;
      const game = liveTriviaGame(userId, state);
      /** An answer that lands after the next question is up changes nothing there. */
      const isStillOn = () => activeKeyRef.current === key;
      setSubmitMessage("");
      if (!isForfeiting) {
        onTakePart();
        setSendingKey(key);
        rememberLiveTrivia(game, { last: { key, status: "sending", text: submittedAnswer } });
      }
      try {
        const response = await fetch("/api/trivia/live/submit-answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            venueId,
            scheduleId: state.scheduleId,
            roundNumber: state.currentRound,
            questionIndex: state.currentQuestionIndex,
            submittedAnswer,
          }),
        });
        const payload = (await response.json()) as {
          ok: boolean;
          code?: string;
          error?: string;
          userMessage?: string;
          result?: { isCorrect: boolean; submittedAnswer: string; pointsAwarded: number; pendingClosestGuess: boolean };
        };
        const presenceFailure = venuePresence.capturePresenceFailure(payload);
        if (presenceFailure) throw new SendError(presenceFailure.userMessage);
        if (!payload.ok || !payload.result) throw new SendError(payload.code === "question_ended" ? TIMES_UP : NOT_SENT);

        // The first answer counts, whatever was sent now: an answer that was thought lost, or one from before a reload.
        const { isCorrect, pointsAwarded, pendingClosestGuess } = payload.result;
        const saved = payload.result.submittedAnswer || submittedAnswer;
        const forfeited = isForfeit(saved);
        setResultByKey((current) => ({ ...current, [key]: { isCorrect, submittedAnswer: saved, pointsAwarded, pendingClosestGuess } }));
        if (!forfeited) setFirstAnswer((current) => (current.game === game ? current : { game, key }));
        if (!isStillOn()) return;
        rememberLiveTrivia(game, { last: { key, status: forfeited ? "forfeited" : "answered", text: forfeited ? "" : saved } });
        setForfeitKey(forfeited ? key : "");
        if (!forfeited) {
          setSubmittedKey(key);
          setAnswer(saved);
        }
      } catch (e) {
        // A forfeit that doesn't arrive leaves no answer, which is the same.
        if (isForfeiting || !isStillOn()) return;
        rememberLiveTrivia(game, { last: null });
        setSubmitMessage(e instanceof SendError ? e.message : NOT_SENT);
      } finally {
        if (!isForfeiting) setSendingKey((current) => (current === key ? "" : current));
      }
    },
    [activeKey, onTakePart, resolvedVenueId, state, venuePresence]
  );

  useEffect(() => { activeKeyRef.current = activeKey; }, [activeKey]);
  useEffect(() => { submitRef.current = submit; }, [submit]);

  // Leaving before answering forfeits the question; after, nothing (docs/live-trivia-phone-hierarchy-plan.md, Phase 3 A).
  const isPlaying = isIn && isEngineReady && hasJoinedSession;
  const questionStatus: QuestionStatus =
    // Back to the venue isn't leaving: they are still in the app.
    !isPlaying || isLeaving || !activeKey || state?.activePhase !== "answering" ? "none"
    : forfeitKey === activeKey ? "forfeited"
    : submittedKey === activeKey ? "answered"
    : sendingKey === activeKey ? "sending"
    : "open";
  const firstAnswerKey = firstAnswer.game === game ? firstAnswer.key : "";
  useEffect(() => {
    if (firstAnswerKey) rememberLiveTrivia(game, { firstAnswer: firstAnswerKey });
  }, [firstAnswerKey, game]);

  const onForfeit = useCallback((key: string) => {
    if (activeKeyRef.current !== key) return;
    const forfeitedGame = liveTriviaGame((getUserId() ?? "").trim(), state);
    setForfeitKey(key);
    rememberLiveTrivia(forfeitedGame, { last: { key, status: "forfeited", text: "" } });
    if (tookPartRef.current === forfeitedGame) {
      void submitRef.current(LIVE_FORFEIT);
      return;
    }
    // Only looking so far: the question is locked here, and the server isn't told (H12).
    setResultByKey((current) => ({ ...current, [key]: { isCorrect: false, submittedAnswer: LIVE_FORFEIT, pointsAwarded: 0, pendingClosestGuess: false } }));
  }, [state]);

  /** The page was closed or reloaded in a game, or they joined before it: straight in, with the last question as it was left. */
  const onReopen = useCallback(({ game: remembered, last, firstAnswer: key, hasTakenPart }: LiveTriviaMemory) => {
    // A phone that is locked when the game starts isn't playing yet.
    if (document.visibilityState !== "hidden") {
      joinedScheduleRef.current = state?.scheduleId ?? "";
      setHasJoinedSession(true);
    }
    if (hasTakenPart) tookPartRef.current = remembered;
    if (key) setFirstAnswer({ game: remembered, key });
    if (!last || last.key !== activeKeyRef.current || state?.activePhase !== "answering") return;
    if (last.status === "forfeited") {
      setForfeitKey(last.key);
      return;
    }
    setAnswer(last.text);
    // It may not have arrived. If it did, the server keeps the first and says so.
    if (last.status === "sending") void submitRef.current(last.text);
    else setSubmittedKey(last.key);
  }, [state?.activePhase, state?.scheduleId]);

  const onBack = useCallback(() => void fetchState(), [fetchState]);
  useLeaving({ game, questionKey: activeKey, status: questionStatus, endsAt: questionEndsAt, onForfeit, onBack, onReopen });
  // After useLeaving, which must find only what was remembered before this page was opened.
  useEffect(() => {
    if (isIn) rememberLiveTrivia(game);
  }, [game, isIn]);

  const goHome = useCallback(async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 280));
    const venueId = resolvedVenueId;
    const fallbackPath = venueId ? `/venue/${encodeURIComponent(venueId)}` : "/";
    await navigateBackToVenue({
      venuePath: fallbackPath,
      fallbackNavigate: () => {
        window.location.href = fallbackPath;
      },
    });
  }, [isLeaving, resolvedVenueId]);

  // Right, wrong or closest: once for each question, and only when it's settled.
  const isRevealing = Boolean(isIn && activeKey && state?.activePhase === "rest_warning");
  const revealed = isRevealing ? resultByKey[activeKey] : undefined;
  const streak = useMemo(() => {
    if (!isRevealing || !state?.scheduleId || !state.currentRound) return 0;
    let count = 0;
    for (let index = state.currentQuestionIndex ?? 0; index >= 1; index -= 1) {
      if (!resultByKey[`${state.scheduleId}:${state.currentRound}:${index}`]?.isCorrect) break;
      count += 1;
    }
    return count;
  }, [isRevealing, resultByKey, state?.currentQuestionIndex, state?.currentRound, state?.scheduleId]);
  const reaction = isRevealing ? liveTriviaReaction(liveTriviaVerdict(revealed), streak) : null;
  const reactedKeyRef = useRef("");
  useEffect(() => {
    if (!reaction || reactedKeyRef.current === activeKey) return;
    reactedKeyRef.current = activeKey;
    triggerAnimation(reaction, { pointsAwarded: revealed?.pointsAwarded });
  }, [activeKey, reaction, revealed?.pointsAwarded, triggerAnimation]);

  const championAnimationFired = useRef(false);

  useEffect(() => {
    if (isPostGame && postGameLeaderboard?.isChampion && !championAnimationFired.current) {
      championAnimationFired.current = true;
      triggerAnimation("LIVE_TRIVIA_CHAMPION");
    }
  }, [isPostGame, postGameLeaderboard?.isChampion, triggerAnimation]);

  const prevPhaseRef = useRef<LiveTriviaPhase | null>(null);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = state?.activePhase ?? null;
    if (prev && prev !== "mid_game_break" && state?.activePhase === "mid_game_break") {
      triggerAnimation("LIVE_TRIVIA_ROUND_BREAK", {
        roundNumber: state.currentRound ?? undefined,
        nextRoundNumber: state.upcomingRoundNumber ?? undefined,
        categoryName: state.upcomingRoundCategory ?? undefined,
      });
    }
  }, [state?.activePhase, state?.currentRound, state?.upcomingRoundCategory, state?.upcomingRoundNumber, triggerAnimation]);

  // Android's Back inside the app closes the sponsor popup, like its Close button.
  useNativeBackHandler("overlay", popupAd ? () => setPopupAd(null) : null);

  if (loading || screen === "loading") {
    return (
      <main className={`${FRAME} p-4`}>
        Loading Live Trivia...
      </main>
    );
  }

  if (!state) {
    const missingVenue = fetchFailureCategory === "missing_venue";
    return (
      <main className={`${FRAME} p-4`}>
        <div className="mx-auto flex h-full w-full max-w-md items-center justify-center">
          <section className="w-full rounded-2xl border border-rose-400/40 bg-slate-900 p-5 text-center">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-rose-300">Live Trivia Unavailable</p>
            <p className="mt-2 text-sm font-semibold text-slate-100">
              {error || "Unable to load Live Trivia right now."}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              {missingVenue
                ? "Rejoin your venue from the venue page, then open Live Trivia again."
                : "Try syncing again. If this keeps happening, go back to your venue page and retry."}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void fetchState();
                }}
                className="tp-clean-button rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-black uppercase tracking-[0.08em] text-cyan-200"
              >
                Retry Sync
              </button>
              <ExitBackButton onExit={() => void goHome()} label="Back to venue" />
            </div>
          </section>
        </div>
      </main>
    );
  }

  const answering = state.isGameActive && state.activePhase === "answering";
  const locked = forfeitKey === activeKey || submittedKey === activeKey || !answering;
  const progressPct = answering ? Math.max(0, Math.min(100, (state.secondsRemaining / 60) * 100)) : 0;
  // Everyone looking at the page goes in, joined or not.
  const showGameStartPrompt = Boolean(nextGame) && secondsToStart <= 10 && secondsToStart > -3;
  const showRoundStartPrompt = Boolean(
    breakId &&
    breakEnd &&
    breakSeconds <= 10 &&
    // "Go!" until the question arrives. If it doesn't, the screen under this says why.
    breakSeconds > -3
  );
  const isInQuestion = screen === "question" || screen === "answer";
  const barTitle = isInQuestion || screen === "late" ? state.currentRoundCategory || "Live Trivia"
    : screen === "final" || (state.isGameActive && state.isFinalResultsWindow) ? "Final results"
    : screen === "break" && state.currentRound ? `Round ${state.currentRound} of ${state.totalRounds} done`
    : "Live Trivia";
  const isLocked = submittedKey === activeKey;
  const playerName = (getUsername() ?? "").trim();
  const hint = isLocked ? (firstAnswerKey === activeKey ? MAY_LEAVE : "") : firstAnswerKey ? "" : LEAVE_WARNING;

  return (
    <motion.main
      initial={{ opacity: 1, scale: 1 }}
      animate={isLeaving ? { opacity: 0, scale: 0.85, y: -60 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`${FRAME} touch-none`}
    >
      <TopBar
        title={barTitle}
        onExit={() => void goHome()}
        disabled={isLeaving}
        right={
          screen === "question" && compact ? <ClockNumber seconds={state.secondsRemaining} className="text-[42px]" />
          : isInQuestion && state.currentQuestionIndex ? (
            <span className="shrink-0 whitespace-nowrap text-[16px] font-bold text-slate-400">{state.currentQuestionIndex} of {LIVE_TRIVIA_QUESTIONS_PER_ROUND}</span>
          ) : null
        }
      />
      {/* Every screen fits, and scrolls inside itself if it must. Only the final one is longer. */}
      <div className={`mx-auto min-h-0 w-full max-w-md flex-1 ${screen === "final" ? "touch-pan-y space-y-4 overflow-y-auto px-4 pb-4" : "overflow-hidden"}`}>

        <AnimatePresence mode="wait">
        {screen === "none" || screen === "later" || screen === "join" || screen === "joined" ? (
          <BeforeGameScreen
            key="before"
            moment={screen}
            day={nextDay?.line ?? ""}
            secondsLeft={secondsToStart}
            category={nextGame?.firstRoundCategory ?? ""}
            playerName={playerName}
            scheduleJustUpdated={scheduleJustUpdated}
            onJoin={() => {
              void allowScreenWakeLock();
              joinedOccasionRef.current = nextOccasion;
              setJoinedOccasion(nextOccasion);
              rememberLiveTrivia(nextMemoryKey);
            }}
          />
        ) : screen === "final" && postGameStats ? (
          <FinalScreen
            state={state}
            standings={postGameLeaderboard}
            stats={postGameStats}
            sharePayload={liveTriviaStorySharePayload}
            onExit={() => void goHome()}
          />
        ) : screen === "late" ? (
          <LateScreen
            key="late"
            endsAt={arrival.waitEndsAt}
            words={lateWords({ questionIndex: state.currentQuestionIndex ?? 0, roundNumber: state.currentRound ?? 0, totalRounds: state.totalRounds })}
          />
        ) : screen === "question" ? (
          <QuestionScreen
            key={`question-${activeKey}`}
            state={state}
            progressPct={progressPct}
            compact={compact}
            answer={answer}
            onTakePart={onTakePart}
            onAnswerChange={setAnswer}
            onSubmit={() => void submit(answer)}
            inputRef={answerInputRef}
            locked={locked}
            submitted={isLocked}
            isSubmitting={sendingKey === activeKey}
            hint={hint}
            message={submitMessage}
            report={report}
          />
        ) : screen === "answer" ? (
          <AnswerScreen
            key={`rest-${activeKey}`}
            state={state}
            activeKey={activeKey}
            result={activeKey ? resultByKey[activeKey] : undefined}
            isSending={sendingKey === activeKey}
            sawQuestion={Boolean(activeKey && participatingQuestionKeys[activeKey])}
            message={submitMessage}
            report={report}
          />
        ) : (
          <RoundBreakScreen
            key="intermission"
            state={state}
            viewerId={viewerId}
            viewerName={playerName}
            secondsLeft={breakSeconds}
            endsAt={breakEnd}
            popUp={<BreakPopUp isOpen={isPopUpOpen} onClose={closePopUp} />}
            ad={popupAd ? <SponsorAd ad={popupAd} isInBreak onClose={() => setPopupAd(null)} /> : null}
          />
        )}
        </AnimatePresence>

      </div>
      {error ? <p role="alert" className="shrink-0 px-[16px] pb-[10px] text-center text-[15px] font-bold leading-tight text-amber-300">{error}</p> : null}

      {Boolean(forfeitKey) && Boolean(activeKey) && forfeitKey === activeKey ? (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500 bg-rose-950 p-6 text-center">
            <p className="text-2xl font-black text-rose-200">{FORFEIT_TITLE}</p>
            <p className="mt-2 text-sm font-semibold text-rose-100">
              {forfeitMessage(isNativeApp)}
            </p>
          </div>
        </div>
      ) : null}

      <RoundStartCountdownOverlay
        categoryName={showGameStartPrompt ? nextGame?.firstRoundCategory : state.upcomingRoundCategory}
        roundNumber={showGameStartPrompt ? 1 : state.upcomingRoundNumber}
        secondsRemaining={showGameStartPrompt ? secondsToStart : breakSeconds}
        isVisible={showGameStartPrompt || showRoundStartPrompt}
      />

      {popupAd && screen !== "break" && !isPlayingRound ? <SponsorAd ad={popupAd} isInBreak={false} onClose={() => setPopupAd(null)} /> : null}
      {report.held && !report.minimized ? (
        <ReportSheet
          key={report.held.key}
          target={report.held.target}
          draft={report.draft}
          onDraftChange={report.setDraft}
          onSent={() => report.onSent(report.held?.key ?? "")}
          onClose={report.close}
          onDismiss={report.dismiss}
        />
      ) : null}
    </motion.main>
  );
}

export default function LiveShowdownPage() {
  return (
    <VenuePresenceBoundary>
      <LiveShowdownPageContent />
    </VenuePresenceBoundary>
  );
}
