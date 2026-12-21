// Fixed inputs for selectVenueScreenState (docs/tv-remote-control-plan.md Phase 4). One Live Trivia game at
// 8:00 PM New York (2026-07-03T00:00:00Z); every case is a named input at a fixed clock, so the Auto golden file
// (tests/fixtures/venue-screen/auto-golden.json) pins today's output byte for byte.
import type { VenueScreenSelectionInput } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { selectVenueScreenState } from "@/lib/venueScreen";
import { debugCarousel } from "@/lib/venueScreenCarouselShared";
import type { SnatchphrasePublicState, CategoryBlitzRound, CategoryBlitzSession } from "@/types";

export const START_ISO = "2026-07-03T00:00:00.000Z";
export const startMs = Date.parse(START_ISO);
export const MIN = 60_000;

export const venue = {
  id: "venue-1",
  name: "Hightop Pub",
  displayName: null,
  screenBrandImageUrl: null,
  screenBrandPrimary: null,
  screenBrandSecondary: null,
};

export const nextSchedule = (startTime: string = START_ISO) => ({
  id: "sched-1",
  title: "Thursday Live Trivia",
  timezone: "America/New_York",
  startTime,
  occurrenceDate: "2026-07-02",
  numRounds: 4,
  intermissionAdDelaySeconds: 10,
  lobbyAdEnabled: true,
  firstRoundCategory: "History",
  recurringType: "weekly",
  recurringDays: ["thu"],
});

export const inactiveLive = (startTime: string | null = START_ISO): VenueScreenSelectionInput["liveTrivia"] =>
  ({
    isGameActive: false,
    activePhase: "mid_game_break",
    secondsRemaining: 0,
    totalRounds: 0,
    currentRound: null,
    currentQuestionIndex: null,
    activeQuestion: null,
    revealedAnswer: null,
    emceeAnnouncement: null,
    viewerResult: null,
    nextSchedule: startTime ? nextSchedule(startTime) : null,
  }) as unknown as VenueScreenSelectionInput["liveTrivia"];

export const activeLive = (overrides: Record<string, unknown> = {}): VenueScreenSelectionInput["liveTrivia"] =>
  ({
    isGameActive: true,
    scheduleId: "sched-1",
    occurrenceDate: "2026-07-02",
    venueName: null,
    totalRounds: 4,
    currentRound: 2,
    currentQuestionIndex: 3,
    activePhase: "answering",
    secondsRemaining: 30,
    activeQuestion: { question: "Which planet is largest?", category: "Space", imageUrl: null },
    revealedAnswer: "Jupiter",
    isFinalResultsWindow: false,
    currentRoundCategory: "Space",
    leaderboard: [
      { rank: 1, username: "amy", totalPoints: 900 },
      { rank: 2, username: "bo", totalPoints: 700 },
    ],
    ...overrides,
  }) as unknown as VenueScreenSelectionInput["liveTrivia"];

const session: CategoryBlitzSession = {
  id: "cb-session",
  venueId: "venue-1",
  status: "active",
  source: "auto",
  sessionType: "continuous",
  scheduledEndAt: null,
  startsAt: null,
  testMode: false,
  createdAt: "2026-07-02T23:00:00.000Z",
  completedAt: null,
} as CategoryBlitzSession;

const round = (endsAtMs: number, status: CategoryBlitzRound["status"] = "active"): CategoryBlitzRound => ({
  id: "cb-round",
  sessionId: "cb-session",
  venueId: "venue-1",
  letter: "M",
  categorySetIndex: 1,
  categories: ["Movies", "Rivers"],
  startedAt: new Date(endsAtMs - 90_000).toISOString(),
  endsAt: new Date(endsAtMs).toISOString(),
  status,
  createdAt: new Date(endsAtMs - 90_000).toISOString(),
  scoredAt: null,
  mode: "standard",
});

export const noBlitz: VenueScreenSelectionInput["categoryBlitz"] = {
  session: null,
  round: null,
  leaderboard: null,
  nextRoundStartsAt: null,
};
export const blitzRound = (nowMs: number): VenueScreenSelectionInput["categoryBlitz"] => ({
  session,
  round: round(nowMs + 45_000),
  leaderboard: null,
  nextRoundStartsAt: new Date(nowMs + 75_000).toISOString(),
});
export const blitzResults = (nowMs: number): VenueScreenSelectionInput["categoryBlitz"] => ({
  session,
  round: round(nowMs - 5_000, "complete"),
  leaderboard: [{ rank: 1, username: "amy", points: 40 }],
  nextRoundStartsAt: new Date(nowMs + 25_000).toISOString(),
});

/** A Snatchphrase room in play, from the `?mode=snatchphrase` fixture (made-up phrase). */
export const snatchphraseRoom = (nowMs: number): SnatchphrasePublicState => {
  const idle = selectVenueScreenState({ venue, liveTrivia: inactiveLive(null), categoryBlitz: noBlitz, updatedAt: nowMs });
  const state = applyVenueScreenDebugMode(idle, "snatchphrase", nowMs);
  if (state.mode !== "snatchphrase") throw new Error("fixture");
  return state.snatchphrase;
};

export const fullCarousel = (nowMs: number) => debugCarousel("sunday", nowMs);
export const sponsors = [{ title: "Lager Co", imageUrl: "https://example.com/lager.png", linkUrl: null }];

const at = (minutesBeforeStart: number) => startMs - minutesBeforeStart * MIN;

type Case = [name: string, input: VenueScreenSelectionInput];

/** The named cases. Each is a complete input; views are added by the tests. */
export const venueScreenCases = (): Case[] => {
  const far = at(180);
  const hour = at(59);
  const mid = at(30);
  const last = at(10);
  const edge = at(15);
  const live = startMs + 20 * MIN;
  const base = (nowMs: number, rest: Partial<VenueScreenSelectionInput> = {}): VenueScreenSelectionInput => ({
    venue,
    liveTrivia: inactiveLive(),
    categoryBlitz: noBlitz,
    idle: { sponsorSlots: sponsors, carousel: fullCarousel(nowMs) },
    snatchphrase: null,
    categoryBlitzEnabled: true,
    reservedGamesEnabled: false,
    updatedAt: nowMs,
    ...rest,
  });
  return [
    ["idle, nothing scheduled, empty carousel", base(far, { liveTrivia: inactiveLive(null), idle: {} })],
    ["idle, game in 3 h, full carousel", base(far)],
    ["pre-game 59 min", base(hour)],
    ["pre-game 30 min", base(mid)],
    ["pre-game exactly 15 min", base(edge)],
    ["pre-game 10 min", base(last)],
    ["pre-game 30 min + Category Blitz round", base(mid, { categoryBlitz: blitzRound(mid) })],
    ["pre-game 10 min + Category Blitz round", base(last, { categoryBlitz: blitzRound(last) })],
    ["pre-game 30 min + Snatchphrase", base(mid, { snatchphrase: snatchphraseRoom(mid) })],
    ["Live Trivia question", base(live, { liveTrivia: activeLive() })],
    ["Live Trivia reveal", base(live, { liveTrivia: activeLive({ activePhase: "rest_warning" }) })],
    ["Live Trivia round break", base(live, { liveTrivia: activeLive({ activePhase: "mid_game_break" }) })],
    ["Live Trivia final standings", base(live, { liveTrivia: activeLive({ isFinalResultsWindow: true }) })],
    ["Category Blitz round, no game", base(far, { liveTrivia: inactiveLive(null), categoryBlitz: blitzRound(far) })],
    ["Category Blitz results", base(far, { categoryBlitz: blitzResults(far) })],
    ["Category Blitz switched off", base(far, { categoryBlitz: blitzRound(far), categoryBlitzEnabled: false })],
    ["Snatchphrase, game in 3 h", base(far, { snatchphrase: snatchphraseRoom(far) })],
    ["Category Blitz + Snatchphrase", base(far, { categoryBlitz: blitzRound(far), snatchphrase: snatchphraseRoom(far) })],
    [
      "Squares (reserved on)",
      base(far, {
        reservedGamesEnabled: true,
        squares: { phase: "live" } as unknown as VenueScreenSelectionInput["squares"],
      }),
    ],
    ["game started, not active yet", base(startMs + 30_000)],
  ];
};
