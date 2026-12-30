import type { LiveTriviaPhase } from "@/lib/liveTriviaPhoneScreen";
import type { LiveClosestGuess } from "@/lib/liveTriviaShared";

/** What /api/trivia/live/state answers with, as the phone reads it. */
export type LeaderboardEntry = {
  rank: number;
  userId: string;
  username: string;
  roundPoints: Record<number, number>;
  totalPoints: number;
  pointsThisRound: number;
};

export type ViewerRoundSummary = {
  roundNumber: number;
  category: string | null;
  correctCount: number;
  totalAnswered: number;
  points: number;
};

export type LiveState = {
  isGameActive: boolean;
  activePhase: LiveTriviaPhase;
  secondsRemaining: number;
  totalRounds: number;
  currentRound: number | null;
  currentQuestionIndex: number | null;
  revealedAnswer: string | null;
  viewerResult?: {
    userId: string;
    scheduleId: string;
    roundNumber: number;
    questionIndex: number;
    /** "" for someone who didn't answer a closest-guess question: they are told who won it. */
    submittedAnswer: string;
    isCorrect: boolean;
    pointsAwarded: number;
    pendingClosestGuess: boolean;
    closestGuess?: LiveClosestGuess;
  } | null;
  scheduleId?: string;
  /** The day it is played: a weekly game has the same schedule every time. */
  occurrenceDate?: string;
  scheduleTitle?: string;
  scheduleTimezone?: string;
  venueName?: string | null;
  intermissionAdDelaySeconds?: number;
  lobbyAdEnabled?: boolean;
  currentRoundCategory?: string | null;
  upcomingRoundNumber?: number | null;
  upcomingRoundCategory?: string | null;
  isFinalResultsWindow?: boolean;
  leaderboard?: LeaderboardEntry[] | null;
  viewerRank?: number | null;
  viewerRoundByRound?: ViewerRoundSummary[] | null;
  nextSchedule?: {
    id: string;
    title: string;
    startTime: string;
    occurrenceDate?: string;
    timezone: string;
    recurringDays?: string[] | null;
    numRounds: number;
    intermissionAdDelaySeconds?: number;
    lobbyAdEnabled?: boolean;
    firstRoundCategory?: string | null;
  } | null;
  activeQuestion: {
    questionId?: string;
    question: string;
    options: string[];
    category?: string | null;
    isClosestGuess?: boolean;
    imageUrl?: string | null;
  } | null;
};

export type PopupAd = {
  id: string;
  imageUrl: string;
  clickUrl: string;
  altText: string;
  advertiserName: string;
};

/** This phone's own count of the game. */
export type PlayedStats = {
  total: number;
  correct: number;
  correctRate: number;
  bestStreak: number;
  byRound: Record<number, { correct: number; total: number }>;
};

/** The game's last leaderboard, and this player on it. */
export type FinalStandings = {
  champion: LeaderboardEntry | null;
  podium: LeaderboardEntry[];
  totalCorrect: number;
  totalAnswered: number;
  correctRate: number;
  rankGained: number | null;
  viewerEntry: LeaderboardEntry | null | undefined;
  viewerScore: number;
  isChampion: boolean;
};
