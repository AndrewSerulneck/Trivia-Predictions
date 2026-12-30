import type { LiveTriviaPhase } from "@/lib/liveTriviaPhoneScreen";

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
  emceeAnnouncement: string | null;
  viewerResult?: {
    userId: string;
    scheduleId: string;
    roundNumber: number;
    questionIndex: number;
    submittedAnswer: string;
    isCorrect: boolean;
    pointsAwarded: number;
    pendingClosestGuess: boolean;
  } | null;
  scheduleId?: string;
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
    timezone: string;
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

export type SubmissionResult = {
  isCorrect: boolean;
  forfeited?: boolean;
  submittedAnswer?: string;
  pendingClosestGuess?: boolean;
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
