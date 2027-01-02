/**
 * Made-up Live Trivia games, in the shape /api/trivia/live/state answers with, for scripts/live-trivia-screens.cjs and
 * scripts/live-trivia-iphone.cjs. The longest question and category are read from the live question files, so they stay true.
 */
const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const PLAYER = { id: "u1", name: "Andrew" };
/** The longest name a player can have. */
const LONG_NAME = "TapRoomChampions";
const ANSWER = "Benjamin Franklin";

const questionFiles = () => {
  const dir = join(__dirname, "..", "..", "data", "live-trivia", "categories");
  return readdirSync(dir).filter((name) => name.endsWith(".json")).flatMap((name) => JSON.parse(readFileSync(join(dir, name), "utf8")).questions);
};
const longest = (key, among = () => true) => questionFiles().filter(among).map((row) => String(row[key] ?? "")).reduce((a, b) => (b.length > a.length ? b : a), "");

const QUESTION = {
  questionId: "q1", options: [], category: "History", isClosestGuess: false, imageUrl: null,
  question: "Which founding father appears on the front of the one-hundred-dollar bill, even though he was never president?",
};
const LONG_QUESTION = { ...QUESTION, question: longest("question") };
const CLOSEST_QUESTION = {
  ...QUESTION, isClosestGuess: true,
  question: "In what year did the Titanic, the largest passenger ship in the world at the time, strike an iceberg and sink on its very first voyage?",
};
/** Most picture questions are this map one. The words go up to the longest there is. */
const TEXAS = require("../../data/live-trivia/question-media.json")["/maps/geography-map-texas.png"];
const PICTURE_QUESTION = {
  ...QUESTION, question: "Which U.S. state is shown highlighted on this map?",
  imageUrl: `/question-media/${TEXAS.file}`, imageCredit: TEXAS.credit, imageFit: TEXAS.fit,
};
const LONG_PICTURE_QUESTION = { ...PICTURE_QUESTION, question: longest("question", (row) => row.imageUrl) };
const LONG_CATEGORY = longest("category");
const LONG_ANSWER = longest("answer");

const NAMES = [LONG_NAME, "BigMike", "QuizKhalifa", PLAYER.name, "HopHead", "LagerLarry", "SamA", "PintSizePete", "JessT", "Rosa"];
const board = (rounds) => NAMES.map((username, i) => {
  const points = 120 - i * 10;
  return {
    rank: i + 1, userId: username === PLAYER.name ? PLAYER.id : `p${i}`, username, pointsThisRound: points, totalPoints: points * rounds,
    roundPoints: Object.fromEntries(Array.from({ length: rounds }, (_, r) => [r + 1, points])),
  };
});

const live = (over = {}) => ({
  isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", scheduleTitle: "Tuesday Trivia", venueName: "The Tap Room", intermissionAdDelaySeconds: 300, lobbyAdEnabled: false,
  totalRounds: 3, currentRound: 1, currentQuestionIndex: 4, activePhase: "answering", secondsRemaining: 42, activeQuestion: QUESTION, revealedAnswer: null,
  viewerResult: null, isFinalResultsWindow: false, currentRoundCategory: "History", upcomingRoundNumber: null,
  upcomingRoundCategory: null, leaderboard: null, viewerRank: null, viewerRoundByRound: null, ...over,
});

/** `now`: the phone's clock, so a countdown always says the same. */
const upcoming = (now, seconds, over = {}) => ({
  isGameActive: false, activePhase: "mid_game_break", secondsRemaining: seconds, totalRounds: 0, currentRound: null, currentQuestionIndex: null,
  activeQuestion: null, revealedAnswer: null, viewerResult: null,
  nextSchedule: {
    id: "s1", occurrenceDate: "2027-01-12", title: "Tuesday Trivia", timezone: "America/New_York", startTime: new Date(now + seconds * 1000).toISOString(),
    numRounds: 3, intermissionAdDelaySeconds: 300, lobbyAdEnabled: false, firstRoundCategory: "History", recurringDays: null, ...over,
  },
});
const nothingScheduled = () => ({ ...upcoming(0, 0), nextSchedule: null });

/** `result`: null when this player sent nothing. */
const reveal = (result, over = {}) => live({
  activePhase: "rest_warning", secondsRemaining: 11, revealedAnswer: ANSWER,
  viewerResult: result && {
    userId: PLAYER.id, scheduleId: "s1", roundNumber: 1, questionIndex: 4, submittedAnswer: "Franklin", isCorrect: false, pointsAwarded: 0,
    pendingClosestGuess: false, ...result,
  },
  ...over,
});
/** `closestGuess`: LiveClosestGuess in lib/liveTriviaShared.ts. */
const closest = (won, closestGuess) => reveal(
  { submittedAnswer: "1450", isCorrect: won, pointsAwarded: won ? 10 : 0, closestGuess },
  { activeQuestion: CLOSEST_QUESTION, revealedAnswer: "1,500" },
);

const roundBreak = (round, over = {}) => live({
  activePhase: "mid_game_break", currentRound: round, currentQuestionIndex: null, activeQuestion: null, secondsRemaining: 312, revealedAnswer: "Paris",
  upcomingRoundNumber: round + 1, upcomingRoundCategory: "Science & Tech", leaderboard: board(round), viewerRank: 4, ...over,
});
const finalResults = () => roundBreak(3, {
  isFinalResultsWindow: true, upcomingRoundNumber: null, upcomingRoundCategory: null,
  viewerRoundByRound: ["History", "Science & Tech", "Sports"].map((category, i) => ({ roundNumber: i + 1, category, correctCount: 9, totalAnswered: 15, points: 90 })),
});

module.exports = {
  ANSWER, CLOSEST_QUESTION, LONG_ANSWER, LONG_CATEGORY, LONG_NAME, LONG_PICTURE_QUESTION, LONG_QUESTION, NAMES, PICTURE_QUESTION, PLAYER, QUESTION,
  closest, finalResults, live, nothingScheduled, reveal, roundBreak, upcoming,
};
