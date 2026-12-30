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
import type { FinalStandings, LiveState, PlayedStats, PopupAd, SubmissionResult } from "@/components/live-trivia/types";
import { selectLiveTriviaPhoneScreen, type LiveTriviaPhase } from "@/lib/liveTriviaPhoneScreen";
import { getUserId, getVenueId, getUsername } from "@/lib/storage";
import { useScheduleUpdatedFlash } from "@/lib/hooks/useScheduleUpdatedBroadcast";
import { navigateBackToVenue } from "@/lib/venueGameTransition";
import {
  resolveLiveTriviaVenueContext,
  type LiveTriviaVenueSource,
} from "@/lib/liveTriviaClientState";
import {
  selectLiveShowdownComment,
  type LiveShowdownCommentTrigger,
} from "@/lib/liveShowdownComments";
import { ReadyPrompt } from "@/components/trivia/ReadyPrompt";
import { RoundStartCountdownOverlay } from "@/components/animations/RoundStartCountdownOverlay";
import { ReportSheet, useHeldReport } from "@/components/trivia/ReportQuestionSheet";
import { useAnimationTrigger } from "@/components/animations/AnimationTriggerProvider";
import { VenuePresenceBoundary, useVenuePresence } from "@/components/venue/VenuePresenceBoundary";
import { buildLiveTriviaStorySharePayload } from "@/lib/socialShare/storyPayloads";
import { useVisibleFrame, type FrameSize } from "@/lib/useVisibleFrame";

/** Exactly what the player can see: the keyboard shrinks it, and the page behind it is too short to scroll. */
const FRAME = "fixed inset-x-0 top-[var(--lt-top,0px)] flex h-[var(--lt-height,100dvh)] flex-col overflow-hidden bg-slate-950 text-white";
const isTyping = ({ keyboard }: FrameSize): boolean => keyboard;

const SHOULD_DEBUG_LIVE_TRIVIA = process.env.NODE_ENV !== "production";

function debugLiveTrivia(message: string, details: Record<string, unknown>) {
  if (!SHOULD_DEBUG_LIVE_TRIVIA) return;
  console.info(`[live-trivia][live-page] ${message}`, details);
}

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
  const reportSheetOpenRef = useRef(reportSheetOpen);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultByKey, setResultByKey] = useState<Record<string, SubmissionResult>>({});
  const [rulesVisibleCount, setRulesVisibleCount] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const [commentEventKey, setCommentEventKey] = useState("");
  const [commentText, setCommentText] = useState("");
  const [popupAd, setPopupAd] = useState<PopupAd | null>(null);
  const [isEngineReady, setIsEngineReady] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [hasJoinedSession, setHasJoinedSession] = useState(false);
  const [participatingQuestionKeys, setParticipatingQuestionKeys] = useState<Record<string, true>>({});
  const forfeitInFlight = useRef(false);
  const joinedScheduleRef = useRef("");
  const intermissionAdKeyRef = useRef("");
  const intermissionAdTimerRef = useRef<number | null>(null);
  const lobbyAdKeyRef = useRef("");
  // Refs used by the stable forfeit listener so it never re-mounts and never
  // clears the 2-second grace timer when the 1-second poll fires a re-render.
  const forfeitKeyRef = useRef("");
  const activeKeyRef = useRef("");
  const submitRef = useRef<(submittedAnswer: string, isForfeit?: boolean) => Promise<void>>(
    () => Promise.resolve()
  );
  const forfeitEligibleRef = useRef(false);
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
  const resolvedVenueSource: LiveTriviaVenueSource = venueContext.source;
  const answerInputRef = useRef<HTMLInputElement>(null);
  const typing = useVisibleFrame("lt", isTyping, false);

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
      const isCorrect = Boolean(result?.isCorrect) && !result?.forfeited;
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
    const venueName = state?.venueName ?? state?.scheduleTitle ?? null;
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
    state?.scheduleTitle,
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
        throw new Error(payload.error || "Failed to sync live state.");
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

      setState(payload.state);
      setFetchFailureCategory(null);
      const viewerResult = payload.state.viewerResult;
      if (
        viewerResult &&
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
            pendingClosestGuess: Boolean(viewerResult.pendingClosestGuess),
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
      setError(e instanceof Error ? e.message : "Failed to sync live state.");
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

  // Auto-focus the answer input whenever a new question becomes active.
  // If the input isn't rendered (non-answering phase), the ref is null and this is a no-op.
  // Not while a report sheet is open: the player may be typing in it.
  useEffect(() => {
    reportSheetOpenRef.current = reportSheetOpen;
  }, [reportSheetOpen]);
  useEffect(() => {
    if (!activeKey) return;
    const frame = requestAnimationFrame(() => {
      if (reportSheetOpenRef.current) return;
      answerInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [activeKey]);

  // The keyboard has taken its room: show the end of the question, the box and the button above it.
  useEffect(() => {
    if (typing) answerInputRef.current?.closest("section")?.scrollIntoView({ block: "end" });
  }, [typing]);

  // A new question while the sheet is open: shrink it to the "Finish report" bar (the draft stays).
  const { held: heldReport, minimize: minimizeReport, clearAll: clearReport } = report;
  useEffect(() => {
    if (heldReport && activeKey && heldReport.key !== activeKey) minimizeReport();
  }, [activeKey, heldReport, minimizeReport]);

  // The sheet leaving the screen (closed, sent or shrunk) hands focus back to the answer box.
  const sheetWasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = sheetWasOpenRef.current;
    sheetWasOpenRef.current = reportSheetOpen;
    if (!wasOpen || reportSheetOpen) return;
    const frame = requestAnimationFrame(() => answerInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [reportSheetOpen]);

  useEffect(() => {
    if (!state?.isGameActive || state.activePhase !== "answering" || !activeKey) return;
    setCommentEventKey("");
    setCommentText("");
  }, [activeKey, state?.activePhase, state?.isGameActive]);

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
    async (submittedAnswer: string, isForfeit = false) => {
      if (venuePresence.isInteractionBlocked) return;
      if (!state?.isGameActive || !state.scheduleId || !state.currentRound || !state.currentQuestionIndex) return;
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

      setIsSubmitting(true);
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
          result?: { isCorrect: boolean; alreadySubmitted?: boolean; pendingClosestGuess?: boolean };
        };
        const presenceFailure = venuePresence.capturePresenceFailure(payload);
        if (presenceFailure) throw new Error(presenceFailure.userMessage);
        if (!payload.ok || !payload.result) throw new Error(payload.error || "Submission failed.");

        const nextResult: SubmissionResult = {
          isCorrect: isForfeit ? false : Boolean(payload.result.isCorrect),
          forfeited: isForfeit,
          submittedAnswer,
          pendingClosestGuess: Boolean(payload.result.pendingClosestGuess),
        };
        setResultByKey((current) => ({ ...current, [activeKey]: nextResult }));

        if (isForfeit) {
          setSubmitMessage("Forfeited Question. No closing your browser or changing tabs during Live Trivia!");
        } else {
          setSubmittedKey(activeKey);
        }
      } catch (e) {
        setSubmitMessage(e instanceof Error ? e.message : "Submission failed.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [activeKey, resolvedVenueId, state, venuePresence]
  );

  // Keep refs in sync so the stable forfeit listener always reads the freshest
  // values without re-mounting (and cancelling the grace timer) on every 1-second poll.
  useEffect(() => { forfeitKeyRef.current = forfeitKey; }, [forfeitKey]);
  useEffect(() => { activeKeyRef.current = activeKey; }, [activeKey]);
  useEffect(() => { submitRef.current = submit; }, [submit]);
  useEffect(() => {
    forfeitEligibleRef.current =
      Boolean(state?.isGameActive) &&
      state?.activePhase === "answering" &&
      Boolean(activeKey) &&
      hasOnboarded &&
      isEngineReady &&
      hasJoinedSession &&
      screen !== "lobby" &&
      forfeitKey !== activeKey;
  }, [activeKey, forfeitKey, hasJoinedSession, hasOnboarded, isEngineReady, screen, state]);

  // Stable visibilitychange listener — registered once on mount, never torn down
  // by poll cycles. All live values are read from refs so the 2-second grace timer
  // survives re-renders triggered by the 1-second state poll.
  useEffect(() => {
    let forfeitTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerForfeit = () => {
      const key = activeKeyRef.current;
      if (forfeitInFlight.current || forfeitKeyRef.current === key || !key) return;
      forfeitInFlight.current = true;
      setForfeitKey(key);
      void submitRef.current("__FORFEIT__", true).finally(() => {
        forfeitInFlight.current = false;
      });
    };

    const scheduleForfeit = () => {
      if (forfeitTimer !== null || forfeitInFlight.current) return;
      // 5-second grace — gives time to return from notification banners or accidental swipes.
      forfeitTimer = setTimeout(() => {
        forfeitTimer = null;
        if (forfeitEligibleRef.current) triggerForfeit();
      }, 5000);
    };

    const cancelForfeit = () => {
      if (forfeitTimer !== null) {
        clearTimeout(forfeitTimer);
        forfeitTimer = null;
      }
    };

    const onVisibility = () => {
      if (!forfeitEligibleRef.current) {
        cancelForfeit();
        return;
      }
      if (document.visibilityState !== "visible") {
        scheduleForfeit();
      } else {
        cancelForfeit();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cancelForfeit();
    };
  }, []);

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

  const nextCommentEvent = useMemo((): { key: string; trigger: LiveShowdownCommentTrigger } | null => {
    if (!hasOnboarded) return null;
    if (!state) return null;

    if (!state.isGameActive) {
      return {
        key: `pregame:${state.nextSchedule?.id ?? "none"}`,
        trigger: "pregame_intro",
      };
    }

    if (state.activePhase === "answering" && state.currentQuestionIndex === 1 && state.scheduleId && state.currentRound) {
      return {
        key: `round_start:${state.scheduleId}:${state.currentRound}`,
        trigger: "round_start",
      };
    }

    if (state.activePhase === "rest_warning" && activeKey) {
      const result = resultByKey[activeKey];
      if (!result) {
        const wasParticipatingForThisQuestion = Boolean(participatingQuestionKeys[activeKey]);
        return {
          key: `answer_eval:${activeKey}:${wasParticipatingForThisQuestion ? "inactive" : "late_joiner"}`,
          trigger: wasParticipatingForThisQuestion ? "answer_unsubmitted_inactive" : "answer_unsubmitted_late_joiner",
        };
      }
      if (result.pendingClosestGuess) {
        return {
          key: `answer_eval:${activeKey}:closest_guess_pending`,
          trigger: "closest_guess_pending",
        };
      }
      const isCorrect = Boolean(result.isCorrect);

      // Final question of the game takes priority
      if (state.currentRound === state.totalRounds && state.currentQuestionIndex === 15) {
        return {
          key: `answer_eval:${activeKey}:final_question`,
          trigger: "game_final_question",
        };
      }

      // Scoring streak: 3+ correct in a row within the round
      if (isCorrect && state.scheduleId && state.currentRound && state.currentQuestionIndex) {
        let streak = 0;
        for (let qi = state.currentQuestionIndex; qi >= 1; qi--) {
          const r = resultByKey[`${state.scheduleId}:${state.currentRound}:${qi}`];
          if (!r?.isCorrect) break;
          streak++;
        }
        if (streak >= 3) {
          return {
            key: `answer_eval:${activeKey}:streak:${streak}`,
            trigger: "scoring_streak",
          };
        }
      }

      return {
        key: `answer_eval:${activeKey}:${isCorrect ? "correct" : "incorrect"}`,
        trigger: isCorrect ? "answer_correct" : "answer_incorrect",
      };
    }

    if (state.activePhase === "mid_game_break" && state.scheduleId && state.currentRound) {
      if (state.isFinalResultsWindow) {
        return {
          key: `post_game:${state.scheduleId}`,
          trigger: "post_game",
        };
      }
      return {
        key: `round_break:${state.scheduleId}:${state.currentRound}`,
        trigger: "round_break",
      };
    }

    return null;
  }, [activeKey, hasOnboarded, participatingQuestionKeys, resultByKey, state]);

  useEffect(() => {
    if (!nextCommentEvent) return;
    if (nextCommentEvent.key === commentEventKey) return;

    setCommentEventKey(nextCommentEvent.key);
    setCommentText(
      selectLiveShowdownComment({
        trigger: nextCommentEvent.trigger,
        eventKey: nextCommentEvent.key,
      })
    );
    if (nextCommentEvent.trigger === "scoring_streak") {
      triggerAnimation("LIVE_TRIVIA_STREAK");
    } else if (
      nextCommentEvent.trigger === "answer_correct" ||
      nextCommentEvent.trigger === "answer_incorrect"
    ) {
      if (correctWrongFiredForKeyRef.current !== activeKey) {
        correctWrongFiredForKeyRef.current = activeKey ?? null;
        triggerAnimation(
          nextCommentEvent.trigger === "answer_correct" ? "LIVE_TRIVIA_CORRECT" : "LIVE_TRIVIA_WRONG"
        );
      }
    }
  }, [activeKey, commentEventKey, nextCommentEvent, triggerAnimation]);

  const correctWrongFiredForKeyRef = useRef<string | null>(null);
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
        {hasOnboarded ? "Loading Lobby..." : "Syncing Live Trivia Showdown..."}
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

  return (
    <motion.main
      initial={{ opacity: 1, scale: 1 }}
      animate={isLeaving ? { opacity: 0, scale: 0.85, y: -60 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`${FRAME} touch-none`}
    >
      <div className="mx-auto w-full max-w-md flex-1 min-h-0 overflow-y-auto touch-pan-y space-y-4 px-4 pt-4 pb-4">
        <header className="rounded-2xl border border-cyan-400/60 bg-slate-900 p-4">
          <div className="flex items-center gap-3">
            <ExitBackButton onExit={() => void goHome()} disabled={isLeaving} label="Back to venue" />
            <h1 className="text-3xl font-black tracking-wide text-cyan-300">Live Trivia Showdown</h1>
          </div>
        </header>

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
            answer={answer}
            onAnswerChange={setAnswer}
            onSubmit={() => void submit(answer)}
            inputRef={answerInputRef}
            locked={locked}
            submitted={submittedKey === activeKey}
            isSubmitting={isSubmitting}
            report={report}
          />
        ) : screen === "answer" ? (
          <AnswerScreen
            key={`rest-${activeKey}`}
            state={state}
            activeKey={activeKey}
            result={activeKey ? resultByKey[activeKey] : undefined}
            sawQuestion={Boolean(activeKey && participatingQuestionKeys[activeKey])}
            report={report}
          />
        ) : (
          <RoundBreakScreen key="intermission" state={state} viewerId={viewerId} />
        )}
        </AnimatePresence>

        {hasOnboarded && commentText ? (
          <div className="rounded-xl border border-cyan-400/50 bg-cyan-950/30 p-3 text-sm font-semibold text-cyan-100">
            {commentText}
          </div>
        ) : null}

        {hasOnboarded && submitMessage ? (
          <div className="rounded-xl border border-cyan-400/50 bg-cyan-950/40 p-3 text-sm font-semibold">{submitMessage}</div>
        ) : null}
        {error ? <div className="rounded-xl border border-rose-400/50 bg-rose-950/40 p-3 text-sm">{error}</div> : null}
      </div>

      {hasOnboarded && Boolean(forfeitKey) && Boolean(activeKey) && forfeitKey === activeKey ? (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500 bg-rose-950 p-6 text-center">
            <p className="text-2xl font-black text-rose-200">Forfeited Question</p>
            <p className="mt-2 text-sm font-semibold text-rose-100">
              Forfeited Question. No closing your browser or changing tabs during Live Trivia!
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
