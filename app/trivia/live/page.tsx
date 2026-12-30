"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNativeBackHandler } from "@/components/navigation/nativeBackButton";
import { AnimatePresence, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { AnswerScreen } from "@/components/live-trivia/AnswerScreen";
import { FinalScreen } from "@/components/live-trivia/FinalScreen";
import { JoinScreen, RULE_LINES } from "@/components/live-trivia/JoinScreen";
import { LobbyScreen } from "@/components/live-trivia/LobbyScreen";
import { QuestionScreen } from "@/components/live-trivia/QuestionScreen";
import { RoundBreakScreen } from "@/components/live-trivia/RoundBreakScreen";
import { ClockNumber } from "@/components/live-trivia/Clock";
import { TopBar } from "@/components/live-trivia/TopBar";
import { useLeaving } from "@/components/live-trivia/useLeaving";
import type { FinalStandings, LiveState, PlayedStats, PopupAd } from "@/components/live-trivia/types";
import { selectLiveTriviaPhoneScreen, type LiveTriviaPhase } from "@/lib/liveTriviaPhoneScreen";
import { getUserId, getVenueId, getUsername } from "@/lib/storage";
import { useScheduleUpdatedFlash } from "@/lib/hooks/useScheduleUpdatedBroadcast";
import { navigateBackToVenue } from "@/lib/venueGameTransition";
import {
  resolveLiveTriviaVenueContext,
  type LiveTriviaVenueSource,
} from "@/lib/liveTriviaClientState";
import {
  FORFEIT_TITLE, LEAVE_WARNING, MAY_LEAVE, NOT_SENT, TIMES_UP, forfeitMessage, isForfeit, liveTriviaGame, rememberLiveTrivia, type LiveTriviaMemory, type QuestionStatus,
} from "@/lib/liveTriviaPresence";
import { LIVE_FORFEIT, LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { liveTriviaReaction, liveTriviaVerdict, type SubmissionResult } from "@/lib/liveTriviaVerdict";
import { useIsNativeApp } from "@/lib/useIsNativeApp";
import { ReadyPrompt } from "@/components/trivia/ReadyPrompt";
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
  const [rulesVisibleCount, setRulesVisibleCount] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const [popupAd, setPopupAd] = useState<PopupAd | null>(null);
  const [isEngineReady, setIsEngineReady] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [hasJoinedSession, setHasJoinedSession] = useState(false);
  const [participatingQuestionKeys, setParticipatingQuestionKeys] = useState<Record<string, true>>({});
  const joinedScheduleRef = useRef("");
  const intermissionAdKeyRef = useRef("");
  const intermissionAdTimerRef = useRef<number | null>(null);
  const lobbyAdKeyRef = useRef("");
  const activeKeyRef = useRef("");
  const submitRef = useRef<(submittedAnswer: string) => Promise<void>>(() => Promise.resolve());
  /** When the question stops taking answers, by the phone's clock. 0 when it takes none. */
  const [questionEndsAt, setQuestionEndsAt] = useState(0);
  const boosterArmedRef = useRef(false);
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

  const activeKey = useMemo(() => {
    if (!state?.isGameActive || !state.scheduleId || !state.currentRound || !state.currentQuestionIndex) return "";
    return `${state.scheduleId}:${state.currentRound}:${state.currentQuestionIndex}`;
  }, [state]);

  const screen = selectLiveTriviaPhoneScreen({
    hasJoined: hasOnboarded,
    hasPlayed: Object.keys(participatingQuestionKeys).length > 0,
    isGameActive: Boolean(state?.isGameActive),
    activePhase: state?.activePhase ?? null,
    isFinalResultsWindow: Boolean(state?.isFinalResultsWindow),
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

  const viewerId = (getUserId() ?? "").trim();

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

      // With the state, never before it: this time belongs to that question.
      setState(payload.state);
      setQuestionEndsAt(payload.state.isGameActive && payload.state.activePhase === "answering" ? askedAt + payload.state.secondsRemaining * 1000 : 0);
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

  // When the game is inactive (idle / upcoming), poll infrequently — the
  // countdown is kept smooth by a local ticker below, not by server fetches.
  // When a game is active, poll every 1 second for live game state.
  // Slow to 15s on the final results screen since state no longer changes.
  const isGameActive = Boolean(state?.isGameActive);
  const isFinalResultsWindow = Boolean(state?.isFinalResultsWindow);
  useEffect(() => {
    void fetchState();
    const intervalMs = !isGameActive || isFinalResultsWindow ? 15_000 : 1000;
    const timer = window.setInterval(() => void fetchState(), intervalMs);
    return () => window.clearInterval(timer);
  }, [fetchState, isGameActive, isFinalResultsWindow]);

  // An admin creating/editing/deleting a Live Trivia schedule broadcasts
  // "schedule_updated" on this venue's channel (see lib/liveShowdownAdmin.ts)
  // — refetch immediately instead of waiting out the 15s idle poll above.
  const scheduleJustUpdated = useScheduleUpdatedFlash(
    resolvedVenueId ? `live-trivia-session:${resolvedVenueId}` : null,
    fetchState,
  );

  // Local countdown state: derives secondsRemaining from the known
  // nextSchedule.startTime so the countdown stays smooth between server fetches.
  const [localSecondsRemaining, setLocalSecondsRemaining] = useState<number>(0);

  // Seed localSecondsRemaining from the server state whenever it arrives.
  useEffect(() => {
    if (!state) return;
    if (state.isGameActive) {
      // Active game: local countdown not used for pre-game display, no seeding needed.
      return;
    }
    const startTimeRaw = state.nextSchedule?.startTime ?? "";
    if (!startTimeRaw) {
      setLocalSecondsRemaining(state.secondsRemaining);
      return;
    }
    const startMs = Date.parse(startTimeRaw);
    if (!Number.isFinite(startMs)) {
      setLocalSecondsRemaining(state.secondsRemaining);
      return;
    }
    setLocalSecondsRemaining(Math.max(0, Math.ceil((startMs - Date.now()) / 1000)));
  }, [state]);

  // Tick the local countdown every second when no game is active so the
  // display stays smooth even with the 15-second server poll.
  useEffect(() => {
    if (isGameActive) return;
    const ticker = window.setInterval(() => {
      setLocalSecondsRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(ticker);
  }, [isGameActive]);

  // Reset the booster guard whenever the scheduled game changes so it can arm
  // again for the next game.
  useEffect(() => {
    boosterArmedRef.current = false;
  }, [state?.nextSchedule?.startTime]);

  // When the countdown reaches ~10 seconds, switch to aggressive 1-second fetches
  // so lobby players see the first question as soon as the engine fires. The booster
  // runs from T-10s through T+25s (35 iterations total) to cover server startup lag —
  // the original 10-iteration window expired before game start, leaving players on the
  // "Game Loading…" screen for up to 15 seconds while the idle 15s poll caught up.
  // Guard with a ref so this arms exactly once per scheduled game, not every
  // second — re-running every tick caused fetchState to re-seed localSecondsRemaining
  // mid-tick, producing the 5→4→5→4 countdown glitch.
  useEffect(() => {
    if (isGameActive) return;
    if (localSecondsRemaining > 10) return;
    if (!state?.nextSchedule) return;
    if (boosterArmedRef.current) return;
    boosterArmedRef.current = true;

    void fetchState();
    let elapsed = 0;
    const booster = window.setInterval(() => {
      elapsed += 1;
      if (elapsed >= 35) {
        window.clearInterval(booster);
        return;
      }
      void fetchState();
    }, 1000);
    return () => window.clearInterval(booster);
  }, [fetchState, isGameActive, localSecondsRemaining, state?.nextSchedule]);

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
    if (!hasOnboarded || !hasJoinedSession) return;
    if (!state?.isGameActive || state.activePhase !== "answering" || !activeKey) return;
    setParticipatingQuestionKeys((current) => {
      if (current[activeKey]) return current;
      return { ...current, [activeKey]: true };
    });
  }, [activeKey, hasJoinedSession, hasOnboarded, state]);

  useEffect(() => {
    if (!state?.isGameActive || !state.scheduleId) {
      joinedScheduleRef.current = "";
      setHasJoinedSession(false);
      setForfeitKey("");
      clearReport();
      intermissionAdKeyRef.current = "";
      lobbyAdKeyRef.current = "";
      if (intermissionAdTimerRef.current !== null) {
        window.clearTimeout(intermissionAdTimerRef.current);
        intermissionAdTimerRef.current = null;
      }
      return;
    }

    if (joinedScheduleRef.current && state.scheduleId && joinedScheduleRef.current !== state.scheduleId) {
      // A genuinely new game started — clear prior session so keys don't bleed across games.
      joinedScheduleRef.current = "";
      setHasJoinedSession(false);
      setParticipatingQuestionKeys({});
    }

    if (
      hasOnboarded &&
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
  }, [activeKey, clearReport, hasOnboarded, isEngineReady, state]);

  useEffect(() => {
    if (!state?.isGameActive || state.activePhase !== "mid_game_break" || !state.scheduleId || !state.currentRound) {
      if (intermissionAdTimerRef.current !== null) {
        window.clearTimeout(intermissionAdTimerRef.current);
        intermissionAdTimerRef.current = null;
      }
      return;
    }
    if (state.currentRound >= state.totalRounds) {
      return;
    }

    const currentRound = Number(state.currentRound);
    if (!Number.isFinite(currentRound) || currentRound < 1) {
      return;
    }
    const adEventKey = `${state.scheduleId}:${currentRound}`;
    if (intermissionAdKeyRef.current === adEventKey) {
      return;
    }

    const delaySeconds = Math.max(
      0,
      Math.min(300, Math.floor(Number(state.intermissionAdDelaySeconds ?? 10)))
    );

    intermissionAdKeyRef.current = adEventKey;
    intermissionAdTimerRef.current = window.setTimeout(() => {
      const variantRound = toLiveIntermissionVariant(currentRound);
      window.dispatchEvent(
        new CustomEvent("tp:trivia-round-banner", {
          detail: { pageKey: "live-trivia", roundNumber: variantRound },
        })
      );
      void loadPopupAd({ displayTrigger: "round-end", roundNumber: variantRound })
        .then((ad) => {
          if (ad) {
            setPopupAd(ad);
          }
        })
        .catch(() => undefined);
    }, delaySeconds * 1000);

    return () => {
      if (intermissionAdTimerRef.current !== null) {
        window.clearTimeout(intermissionAdTimerRef.current);
        intermissionAdTimerRef.current = null;
      }
    };
  }, [
    loadPopupAd,
    state?.activePhase,
    state?.currentRound,
    state?.intermissionAdDelaySeconds,
    state?.isGameActive,
    state?.scheduleId,
    state?.totalRounds,
  ]);

  useEffect(() => {
    if (!hasOnboarded || state?.isGameActive || !state?.nextSchedule?.id) {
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
  }, [hasOnboarded, loadPopupAd, state?.isGameActive, state?.nextSchedule]);

  useEffect(() => {
    if (!hasOnboarded) {
      setRulesVisibleCount(0);
      setParticipatingQuestionKeys({});
      const id = window.setInterval(() => {
        setRulesVisibleCount((current) => {
          if (current >= RULE_LINES.length) return current;
          return current + 1;
        });
      }, 900);
      return () => window.clearInterval(id);
    }
    setRulesVisibleCount(0);
    return undefined;
  }, [hasOnboarded]);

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
    [activeKey, resolvedVenueId, state, venuePresence]
  );

  useEffect(() => { activeKeyRef.current = activeKey; }, [activeKey]);
  useEffect(() => { submitRef.current = submit; }, [submit]);

  // Leaving before answering forfeits the question; after, nothing (docs/live-trivia-phone-hierarchy-plan.md, Phase 3 A).
  const game = liveTriviaGame(viewerId, state);
  const isPlaying = hasOnboarded && isEngineReady && hasJoinedSession;
  const questionStatus: QuestionStatus =
    // Back to the venue isn't leaving: they are still in the app.
    !isPlaying || isLeaving || !activeKey || state?.activePhase !== "answering" ? "none"
    : forfeitKey === activeKey ? "forfeited"
    : submittedKey === activeKey ? "answered"
    : sendingKey === activeKey ? "sending"
    : "open";
  useEffect(() => {
    if (isPlaying) rememberLiveTrivia(game);
  }, [game, isPlaying]);
  const firstAnswerKey = firstAnswer.game === game ? firstAnswer.key : "";
  useEffect(() => {
    if (firstAnswerKey) rememberLiveTrivia(game, { firstAnswer: firstAnswerKey });
  }, [firstAnswerKey, game]);

  const onForfeit = useCallback((key: string) => {
    if (activeKeyRef.current !== key) return;
    setForfeitKey(key);
    rememberLiveTrivia(liveTriviaGame((getUserId() ?? "").trim(), state), { last: { key, status: "forfeited", text: "" } });
    void submitRef.current(LIVE_FORFEIT);
  }, [state]);

  /** The page was closed or reloaded in a game: straight back in, with the last question as it was left. */
  const onReopen = useCallback(({ game: remembered, last, firstAnswer: key }: LiveTriviaMemory) => {
    joinedScheduleRef.current = state?.scheduleId ?? "";
    setHasOnboarded(true);
    setHasJoinedSession(true);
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
  const isRevealing = Boolean(hasOnboarded && activeKey && state?.activePhase === "rest_warning");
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
      triggerAnimation("LIVE_TRIVIA_ROUND_BREAK");
      if (state.upcomingRoundCategory) {
        const upcomingRound = (state.currentRound ?? 0) + 1;
        setTimeout(() => {
          triggerAnimation("LIVE_TRIVIA_NEXT_CATEGORY", {
            categoryName: state.upcomingRoundCategory ?? undefined,
            roundNumber: upcomingRound,
          });
        }, 1600);
      }
    }
  }, [state?.activePhase, state?.upcomingRoundCategory, state?.currentRound, triggerAnimation]);

  // Android's Back inside the app closes the sponsor popup, like its Close button.
  useNativeBackHandler("overlay", popupAd ? () => setPopupAd(null) : null);

  if (loading) {
    return (
      <main className={`${FRAME} p-4`}>
        {hasOnboarded ? "Loading Lobby..." : "Loading Live Trivia..."}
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
              {error || "Unable to load the Live Trivia lobby right now."}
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
  // Pre-game countdown uses the locally-ticked value so the display is smooth
  // even when the server is only polled every 15 seconds.
  const preGameSecondsRemaining = state.isGameActive ? state.secondsRemaining : localSecondsRemaining;
  const pregameJoinWindowActive =
    !state.isGameActive && Boolean(state.nextSchedule) && preGameSecondsRemaining > 0 && preGameSecondsRemaining <= 120;
  const canJoinLobby = state.isGameActive || Boolean(state.nextSchedule);
  const joinButtonShouldPulse = state.isGameActive || pregameJoinWindowActive;
  const locked = forfeitKey === activeKey || submittedKey === activeKey || !answering;
  const progressPct = answering ? Math.max(0, Math.min(100, (state.secondsRemaining / 60) * 100)) : 0;
  const showGameStartPrompt = Boolean(
    hasOnboarded &&
    !state.isGameActive &&
    state.nextSchedule &&
    preGameSecondsRemaining <= 10
  );
  const showRoundStartPrompt = Boolean(
    hasOnboarded &&
    state.isGameActive &&
    state.activePhase === "mid_game_break" &&
    state.upcomingRoundNumber &&
    state.secondsRemaining > 0 &&
    state.secondsRemaining <= 10
  );
  const showReadyPrompt = showGameStartPrompt;
  const isInQuestion = screen === "question" || screen === "answer";
  const barTitle = isInQuestion ? state.currentRoundCategory || "Live Trivia"
    : screen === "final" || (state.isGameActive && state.isFinalResultsWindow) ? "Final results"
    : screen === "break" && state.currentRound ? `Round ${state.currentRound} of ${state.totalRounds} done`
    : "Live Trivia";
  const isLocked = submittedKey === activeKey;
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
      {/* A question and its answer always fit. The others scroll. */}
      <div className={`mx-auto min-h-0 w-full max-w-md flex-1 ${isInQuestion ? "overflow-hidden" : "touch-pan-y space-y-4 overflow-y-auto px-4 pb-4"}`}>

        <AnimatePresence mode="wait">
        {screen === "join" ? (
          <JoinScreen
            state={state}
            secondsRemaining={preGameSecondsRemaining}
            canJoin={canJoinLobby}
            shouldPulse={joinButtonShouldPulse}
            rulesVisibleCount={rulesVisibleCount}
            scheduleJustUpdated={scheduleJustUpdated}
            onJoin={() => setHasOnboarded(true)}
          />
        ) : screen === "final" && postGameStats ? (
          <FinalScreen
            state={state}
            standings={postGameLeaderboard}
            stats={postGameStats}
            sharePayload={liveTriviaStorySharePayload}
            onExit={() => void goHome()}
          />
        ) : screen === "lobby" ? (
          <LobbyScreen state={state} secondsRemaining={preGameSecondsRemaining} scheduleJustUpdated={scheduleJustUpdated} />
        ) : screen === "question" ? (
          <QuestionScreen
            key={`question-${activeKey}`}
            state={state}
            progressPct={progressPct}
            compact={compact}
            answer={answer}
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
          <RoundBreakScreen key="intermission" state={state} viewerId={viewerId} />
        )}
        </AnimatePresence>

      </div>
      {error ? <p role="alert" className="shrink-0 px-[16px] pb-[10px] text-center text-[15px] font-bold leading-tight text-amber-300">{error}</p> : null}

      {hasOnboarded && Boolean(forfeitKey) && Boolean(activeKey) && forfeitKey === activeKey ? (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500 bg-rose-950 p-6 text-center">
            <p className="text-2xl font-black text-rose-200">{FORFEIT_TITLE}</p>
            <p className="mt-2 text-sm font-semibold text-rose-100">
              {forfeitMessage(isNativeApp)}
            </p>
          </div>
        </div>
      ) : null}

      <ReadyPrompt
        type="game_start"
        secondsRemaining={preGameSecondsRemaining}
        isVisible={showReadyPrompt}
      />

      <RoundStartCountdownOverlay
        categoryName={state.upcomingRoundCategory}
        roundNumber={state.upcomingRoundNumber}
        secondsRemaining={state.secondsRemaining}
        isVisible={showRoundStartPrompt}
      />

      {popupAd ? (
        <div className="fixed inset-0 z-[1250] flex items-center justify-center bg-black/80 p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-cyan-300/60 bg-slate-950 p-4 shadow-2xl">
            <p className="text-xs font-black uppercase tracking-[0.12em] text-cyan-200">Sponsor Spotlight</p>
            <button
              type="button"
              onClick={() => setPopupAd(null)}
              className="absolute right-8 top-6 rounded border border-slate-500 px-2 py-0.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              Close
            </button>
            <a href={popupAd.clickUrl} target="_blank" rel="noreferrer noopener" className="mt-3 block">
              <img
                src={popupAd.imageUrl}
                alt={popupAd.altText || popupAd.advertiserName}
                className="h-auto w-full rounded-xl border border-slate-700 object-contain"
              />
            </a>
            <p className="mt-2 text-center text-xs text-slate-300">{popupAd.advertiserName}</p>
          </div>
        </div>
      ) : null}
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
