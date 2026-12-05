import type { CrowdSourcedTv } from "@/lib/crowdSourced/tv";
import { LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { toQuestionMedia } from "@/lib/questionMedia";
import type { VenueScreenState } from "@/lib/venueScreen";
import { debugCarousel, EMPTY_CAROUSEL } from "@/lib/venueScreenCarouselShared";
import type { VenueScreenDebugMode } from "@/lib/venueScreenTiming";

/** `?mode=crowd-sourced`: a made-up pick-up game, Round 2, the Regulars' turn with one miss. Nobody's real answers. */
const debugCrowdSourcedGame = (nowMs: number): CrowdSourcedTv => {
  const labels = ["Singing", "Dancing", "Pool", "Fighting", "Flirting"];
  const points = [29, 24, 17, 12, 6];
  const shown = [3, 1];
  return {
    kind: "game",
    gameId: "debug-crowd-sourced",
    serverNowMs: nowMs,
    people: { r1: { name: "Casey" }, r2: { name: "Jess" }, r3: { name: "Dre" }, w1: { name: "Big Mike" }, w2: { name: "Tony" } },
    view: {
      version: 40, phase: "turn", phaseKey: "turn:debug", turnKey: "turn:debug", moment: "debug", phaseStartedAt: nowMs,
      deadlineAt: nowMs + 24_000, hostSeatId: "r1",
      seats: ["r1", "r2", "r3", "w1", "w2"].map((id) => ({
        id, team: id.startsWith("r") ? "regulars" : "walk_ins", here: true, left: false, skipped: false,
      })),
      scores: { regulars: 41, walk_ins: 53 },
      boardsFinished: 1,
      board: {
        number: 2, of: 5, multiplier: 1, question: "What does everybody think they’re good at after three drinks?", people: 63,
        answers: labels.map((label, i) => {
          const order = shown.indexOf(i + 1);
          return { rank: i + 1, shown: order < 0 ? null : { label, points: points[i], by: "regulars", order } };
        }),
        pot: 46, misses: 1, holder: "regulars", pair: 1, openers: { regulars: "r1", walk_ins: "w1" }, answered: [],
        tipOffResult: null, activeSeatId: "r2", retry: null, turnResult: null, swingResult: null, paid: null,
      },
      closing: null,
      result: null,
      best: null,
    },
  };
};

/** `?mode=crowd-sourced-night`: a made-up game night between rounds 1 and 2. */
const debugCrowdSourcedNight = (nowMs: number): CrowdSourcedTv => ({
  kind: "night",
  nightId: "debug-night",
  phase: "break",
  startsAt: nowMs - 20 * 60_000,
  deadlineAt: nowMs + 38_000,
  round: 1,
  teams: [
    { name: "Corner Booth", place: 1, total: 212, games: 1, owed: 2, players: ["Casey", "Jess", "Dre"], against: null },
    { name: "Jukebox", place: 2, total: 187, games: 1, owed: 2, players: ["Big Mike", "Tony"], against: null },
    { name: "Dartboard", place: 3, total: 140, games: 1, owed: 2, players: ["Sam", "Riley", "Jo", "Max"], against: null },
    { name: "Tip Jar", place: 4, total: 96, games: 1, owed: 2, players: ["Lee", "Ana"], against: null },
  ],
  result: null,
  serverNowMs: nowMs,
});

export function applyVenueScreenDebugMode(
  state: VenueScreenState,
  mode: VenueScreenDebugMode | null,
  nowMs: number = Date.now(),
): VenueScreenState {
  if (!mode || state.mode === mode) return state;
  // `carousel-empty` is idle with nothing but "Get the app": no next game, no sponsors.
  if (mode === "carousel-empty") {
    return {
      ok: true,
      mode: "idle",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: { nextLiveTrivia: null, sponsorSlots: [], ...EMPTY_CAROUSEL },
      updatedAt: nowMs,
    };
  }

  if (mode === "live-trivia") {
    return {
      ok: true,
      mode: "live-trivia",
      venue: state.venue,
      liveTrivia: {
        phase: "question",
        gameId: "debug-schedule:2026-07-02",
        roundNumber: 2,
        totalRounds: 4,
        category: "Venue Screen QA",
        question: "This is a debug Live Trivia question for checking the public TV layout.",
        // A real map, so `?mode=live-trivia` also checks the picture frame on a TV.
        media: toQuestionMedia("/maps/geography-map-texas.png"),
        questionIndex: 3,
        questionsPerRound: LIVE_TRIVIA_QUESTIONS_PER_ROUND,
        correctAnswer: null,
        secondsRemaining: 45,
        revealEndsAt: null,
        leaderboard: null,
      },
      categoryBlitz: null,
      idle: null,
      updatedAt: nowMs,
    };
  }

  if (mode === "live-trivia-pregame" || mode === "pregame-hour") {
    // `live-trivia-pregame`: the last 15 minutes. `pregame-hour`: the start of the D13 hour (59:30 to go).
    const leadMs = mode === "pregame-hour" ? 59 * 60_000 + 30_000 : 14 * 60_000 + 59_000;
    return {
      ok: true,
      mode: "live-trivia-pregame",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      pregame: {
        gameId: "debug-schedule:2026-07-02",
        title: "Debug Live Trivia",
        startsAt: new Date(nowMs + leadMs).toISOString(),
        firstRoundCategory: "History",
      },
      updatedAt: nowMs,
    };
  }

  if (mode === "crowd-sourced" || mode === "crowd-sourced-night") {
    return {
      ok: true,
      mode: "crowd-sourced",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      crowdSourced: mode === "crowd-sourced" ? debugCrowdSourcedGame(nowMs) : debugCrowdSourcedNight(nowMs),
      updatedAt: nowMs,
    };
  }

  if (mode === "category-blitz") {
    return {
      ok: true,
      mode: "category-blitz",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: {
        phase: "round",
        roundId: "debug-round",
        letter: "M",
        categories: ["Movies", "Music", "Mountains", "Mascots"],
        secondsRemaining: 59,
        leaderboard: null,
      },
      idle: null,
      updatedAt: nowMs,
    };
  }

  // `idle` keeps its old look (no carousel data); the carousel modes fill slides 2–4 (docs/fire-tv-app-plan.md
  // Phase 9 step 7). The next game is 26 hours out, outside the 60-minute pre-game window.
  const carousel =
    mode === "carousel"
      ? debugCarousel("sunday", nowMs)
      : mode === "carousel-weeknight"
        ? debugCarousel("weeknight", nowMs)
        : EMPTY_CAROUSEL;
  return {
    ok: true,
    mode: "idle",
    venue: state.venue,
    liveTrivia: null,
    categoryBlitz: null,
    idle: {
      ...carousel,
      nextLiveTrivia: {
        startsAt: new Date(nowMs + 26 * 60 * 60_000).toISOString(),
        title: "Debug Live Trivia",
        firstRoundCategory: "History",
        recurringDays: ["thu"],
      },
      sponsorSlots: [
        {
          title: "Sample Sponsor",
          imageUrl: "/brand/htc-logo.png",
          linkUrl: null,
        },
      ],
    },
    updatedAt: nowMs,
  };
}
