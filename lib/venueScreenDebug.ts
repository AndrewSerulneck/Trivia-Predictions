import { buildLayout } from "@/lib/snatchphraseNormalize";
import {
  snatchphraseChannelName,
  MATCH_STANDINGS_MS,
  PUZZLES_PER_MATCH,
  REVEAL_INTERVAL_MS,
  SOLVED_HOLD_MS,
} from "@/lib/snatchphraseShared";
import { isCrowdSourcedEnabled } from "@/lib/crowdSourced/flags";
import type { CrowdSourcedTv } from "@/lib/crowdSourced/tv";
import { LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { toQuestionMedia } from "@/lib/questionMedia";
import type { TvGroupGames } from "@/lib/tvGroupGames";
import type { VenueScreenState } from "@/lib/venueScreen";
import { debugCarousel, debugPickEmFrame, EMPTY_CAROUSEL, TV_PICKEM_FRAMES } from "@/lib/venueScreenCarouselShared";
import { CROWD_SOURCED_TV } from "@/lib/crowdSourced/rules";
import type { TvEmptyChannel } from "@/lib/tvEmptyChannel";
import {
  CROWD_SOURCED_DEBUG_SCENES,
  TV_EMPTY_CHANNEL_DEBUG_MODES,
  type CrowdSourcedDebugScene,
  type VenueScreenDebugMode,
} from "@/lib/venueScreenTiming";

/**
 * `?mode=crowd-sourced`: a made-up pick-up game, Round 2, the Regulars' turn with one miss, and the round's guesses so
 * far. Nobody's real answers.
 */
const debugCrowdSourcedGame = (nowMs: number): CrowdSourcedTv => {
  const labels = ["Singing", "Dancing", "Pool", "Fighting", "Flirting"];
  const points = [29, 24, 17, 12, 6];
  const shown = [3, 1];
  return {
    kind: "game",
    gameId: "debug-crowd-sourced",
    // A fixture never listens (venueScreenCrowdSourcedChannel).
    channel: "crowd-sourced:tv:debug",
    joinCode: null,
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
        number: 2, of: 5, multiplier: 1, question: "What does everybody think they’re good at after three drinks?",
        answers: labels.map((label, i) => {
          const order = shown.indexOf(i + 1);
          return { rank: i + 1, shown: order < 0 ? null : { label, points: points[i], by: "regulars", order } };
        }),
        pot: 46, misses: 1, holder: "regulars", pair: 1, openers: { regulars: "r1", walk_ins: "w1" }, answered: [],
        tipOffResult: null, activeSeatId: "r1", retry: null, turnResult: null, swingResult: null, paid: null,
      },
      closing: null,
      result: null,
      best: null,
      teamNames: { regulars: null, walk_ins: null },
      teamNamers: { regulars: null, walk_ins: null },
      log: [
        { seatId: "r1", team: "regulars", kind: "tip_off", outcome: "hit", text: "pool", label: "Pool", points: 17 },
        { seatId: "w1", team: "walk_ins", kind: "tip_off", outcome: "miss", text: "Darts", label: null, points: 0 },
        { seatId: "r2", team: "regulars", kind: "turn", outcome: "hit", text: "singing", label: "Singing", points: 29 },
        { seatId: "r3", team: "regulars", kind: "turn", outcome: "miss", text: "Trivia", label: null, points: 0 },
      ],
      mvp: null,
    },
  };
};

type CrowdSourcedFinaleScene = Extract<
  CrowdSourcedDebugScene,
  "halftime" | "closing-intro" | "closing" | "closing-reveal" | "winner" | "tie" | "forfeit" | "rematch"
>;

/** The fixture's game after its rounds: halftime, Closing Time and each way a game ends. */
const debugCrowdSourcedFinale = (scene: CrowdSourcedFinaleScene, nowMs: number): CrowdSourcedTv => {
  const base = debugCrowdSourcedGame(nowMs);
  if (base.kind !== "game" || !base.view.board) return base;
  const { view } = base;
  const board = view.board as NonNullable<typeof view.board>;
  const at = (patch: Partial<typeof view>): CrowdSourcedTv => ({
    ...base,
    view: { ...view, moment: `debug-${scene}`, log: [], deadlineAt: null, ...patch },
  });
  const closing: NonNullable<typeof view.closing> = {
    number: 1,
    of: 3,
    tiebreaker: false,
    question: "Name a road trip snack.",
    answers: board.answers.map((a) => ({ rank: a.rank, shown: null })),
    answered: ["r1", "w2"],
    result: null,
  };
  const over = (winners: ("regulars" | "walk_ins")[], reason: "played" | "forfeit", since: number): CrowdSourcedTv =>
    at({
      phase: "complete",
      board: null,
      closing: null,
      scores: winners.length === 2 ? { regulars: 412, walk_ins: 412 } : { regulars: 412, walk_ins: 377 },
      phaseStartedAt: nowMs - since,
      result: { reason, winners },
      best: { seatId: "r3", label: "Karaoke", points: 29 },
      mvp: { seatIds: ["r2"], points: 86 },
    });
  switch (scene) {
    case "halftime":
      return at({ phase: "halftime", scores: { regulars: 224, walk_ins: 171 }, board: { ...board, number: 3 } });
    case "closing-intro":
      return at({ phase: "closing_intro", board: null, closing: { ...closing, answered: [] } });
    case "closing":
      return at({ phase: "closing", board: null, closing, deadlineAt: nowMs + 14_000 });
    case "closing-reveal": {
      const judged = (["r1", "r2", "r3", "w1", "w2"] as const).map((seatId, i) => ({
        seatId,
        team: seatId.startsWith("r") ? ("regulars" as const) : ("walk_ins" as const),
        text: ["Chips", "Beef jerky", "Gum", "Pretzels", "Candy"][i],
        label: ["Chips", "Jerky", null, "Pretzels", "Candy"][i],
        points: [31, 14, 0, 9, 22][i],
      }));
      return at({
        phase: "closing_reveal",
        board: null,
        scores: { regulars: 312, walk_ins: 280 },
        deadlineAt: nowMs + 6_000,
        closing: {
          ...closing,
          answered: judged.map((j) => j.seatId),
          result: {
            judged,
            best: { regulars: { seatId: "r1", label: "Chips", points: 62 }, walk_ins: { seatId: "w2", label: "Candy", points: 44 } },
          },
        },
      });
    }
    case "winner":
      return over(["regulars"], "played", 0);
    case "tie":
      return over(["regulars", "walk_ins"], "played", 0);
    case "forfeit":
      return over(["regulars"], "forfeit", 0);
    case "rematch":
      return over(["regulars"], "played", CROWD_SOURCED_TV.celebrateMs + 1_000);
  }
};

/** `?mode=crowd-sourced-<scene>`: the fixture's game moved to one screen of its lobby, round or finish. */
const debugCrowdSourcedScene = (scene: CrowdSourcedDebugScene, nowMs: number): CrowdSourcedTv => {
  const base = debugCrowdSourcedGame(nowMs);
  if (base.kind !== "game" || !base.view.board) return base;
  const { view } = base;
  const board = view.board as NonNullable<typeof view.board>;
  const hidden = board.answers.map((a) => ({ rank: a.rank, shown: null }));
  const at = (patch: Partial<typeof view>, boardPatch: Partial<typeof board>): CrowdSourcedTv => ({
    ...base,
    view: { ...view, moment: `debug-${scene}`, ...patch, board: { ...board, ...boardPatch } },
  });
  const judged = [
    { seatId: "r1", team: "regulars" as const, text: "pool", label: "Pool", points: 17 },
    { seatId: "w1", team: "walk_ins" as const, text: "Darts", label: null, points: 0 },
  ];
  const start = { answers: hidden, pot: 0, misses: 0, holder: null, activeSeatId: null };
  const tipHit = { rank: 3, shown: { label: "Pool", points: 17, by: "regulars" as const, order: 0 } };
  switch (scene) {
    case "halftime":
    case "closing-intro":
    case "closing":
    case "closing-reveal":
    case "winner":
    case "tie":
    case "forfeit":
    case "rematch":
      return debugCrowdSourcedFinale(scene, nowMs);
    case "lobby":
      return { ...base, joinCode: "KTRV", view: { ...view, phase: "lobby", board: null, log: [], deadlineAt: null, moment: "debug-lobby" } };
    case "intro":
      return at({ phase: "board_intro", log: [], deadlineAt: nowMs + 4_000 }, start);
    case "tip-off":
      return at({ phase: "tip_off", log: [], deadlineAt: nowMs + 14_000 }, { ...start, answered: ["walk_ins"] });
    case "tip-off-reveal":
      return at(
        { phase: "tip_off_reveal", log: view.log.slice(0, 2), deadlineAt: nowMs + 6_000 },
        { answers: hidden.map((a) => (a.rank === 3 ? tipHit : a)), pot: 17, misses: 0, tipOffResult: { judged, winner: "regulars" } },
      );
    case "hit":
      return at(
        { phase: "turn_result", log: view.log.slice(0, 3), deadlineAt: nowMs + 3_000 },
        { misses: 0, activeSeatId: "r2", turnResult: { seatId: "r2", team: "regulars", text: "singing", label: "Singing", points: 29, outcome: "hit", cleared: false } },
      );
    case "miss":
      return at(
        { phase: "turn_result", deadlineAt: nowMs + 3_000 },
        { activeSeatId: "r3", turnResult: { seatId: "r3", team: "regulars", text: "Trivia", label: null, points: 0, outcome: "miss", cleared: false } },
      );
    case "swing":
      return at({ phase: "swing", deadlineAt: nowMs + 24_000 }, { misses: 3, activeSeatId: "w2" });
    case "swing-result":
      return at(
        { phase: "swing_result", deadlineAt: nowMs + 6_000, scores: { regulars: 87, walk_ins: 53 }, log: [...view.log, { seatId: "w2", team: "walk_ins", kind: "swing", outcome: "miss", text: "Karaoke", label: null, points: 0 }] },
        {
          misses: 3,
          activeSeatId: "w2",
          paid: { team: "regulars", points: 46 },
          swingResult: { seatId: "w2", team: "walk_ins", text: "Karaoke", label: null, points: 0, outcome: "miss", cleared: false },
        },
      );
    case "board-reveal": {
      const points = [29, 24, 17, 12, 6];
      const labels = ["Singing", "Dancing", "Pool", "Fighting", "Flirting"];
      return at(
        { phase: "board_reveal", deadlineAt: nowMs + 6_000, scores: { regulars: 87, walk_ins: 53 } },
        {
          misses: 3,
          activeSeatId: null,
          paid: { team: "regulars", points: 46 },
          answers: board.answers.map((a, i) => ({
            rank: a.rank,
            shown: a.shown ?? { label: labels[i], points: points[i], by: null, order: 5 - i },
          })),
        },
      );
    }
  }
};

const debugSceneOf = (mode: VenueScreenDebugMode): CrowdSourcedDebugScene | null =>
  CROWD_SOURCED_DEBUG_SCENES.find((scene) => mode === `crowd-sourced-${scene}`) ?? null;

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

/** `?mode=crowd-sourced-games`: the fixture's game, another with the same team names, and a lobby. */
const DEBUG_GROUP_GAMES: TvGroupGames = {
  games: [
    {
      id: "debug-crowd-sourced",
      teams: [{ name: "Regulars", players: ["Casey", "Jess", "Dre"] }, { name: "Walk-Ins", players: ["Big Mike", "Tony"] }],
      status: "playing",
    },
    {
      id: "debug-crowd-sourced-2",
      teams: [{ name: "Regulars", players: ["Sam", "Riley"] }, { name: "Walk-Ins", players: ["Jo", "Max"] }],
      status: "playing",
    },
    {
      id: "debug-crowd-sourced-3",
      teams: [{ name: "Corner Booth", players: ["Lee"] }, { name: "Walk-Ins", players: [] }],
      status: "lobby",
    },
  ],
  shownId: "debug-crowd-sourced",
  pickedId: null,
};

// A made-up phrase (never a real puzzle: this repo is public, plan D8). 14 letters.
const DEBUG_SNATCHPHRASE = "Tile Board Check!";
const DEBUG_SNATCHPHRASE_ANSWER = "TILEBOARDCHECK";
const DEBUG_SNATCHPHRASE_ORDER = [3, 9, 0, 12, 6, 1, 13, 4, 10, 7, 2, 11, 5, 8];

/** `?mode=snatchphrase` (puzzle 3 of 5, 6 letters shown), `snatchphrase-solved` (its answer card), `snatchphrase-standings`. */
function debugSnatchphrase(
  state: VenueScreenState,
  mode: "snatchphrase" | "snatchphrase-solved" | "snatchphrase-standings",
  nowMs: number,
): VenueScreenState {
  const letterCount = DEBUG_SNATCHPHRASE_ANSWER.length;
  const shown = 6;
  const open = mode === "snatchphrase";
  const startedAtMs = nowMs - shown * REVEAL_INTERVAL_MS - 4_000;
  const closedAtMs = open ? null : nowMs - 2_000;
  const revealed = DEBUG_SNATCHPHRASE_ORDER.slice(0, open ? shown : letterCount).map((position) => ({
    position,
    letter: DEBUG_SNATCHPHRASE_ANSWER[position],
  }));
  const hidden = letterCount - shown;
  const index = mode === "snatchphrase-standings" ? PUZZLES_PER_MATCH : 3;
  return {
    ok: true,
    mode: "snatchphrase",
    venue: state.venue,
    liveTrivia: null,
    categoryBlitz: null,
    idle: null,
    snatchphrase: {
      phase: open ? "open" : mode === "snatchphrase-solved" ? "hold" : "standings",
      phaseEndsAtMs: open
        ? startedAtMs + (shown + 1) * REVEAL_INTERVAL_MS
        : mode === "snatchphrase-solved"
          ? (closedAtMs ?? nowMs) + SOLVED_HOLD_MS
          : (closedAtMs ?? nowMs) + SOLVED_HOLD_MS + MATCH_STANDINGS_MS,
      live: true,
      matchId: "debug-match",
      puzzlesPerMatch: PUZZLES_PER_MATCH,
      puzzle: {
        id: `debug-puzzle-${index}`,
        index,
        category: "Phrase",
        layout: buildLayout(DEBUG_SNATCHPHRASE),
        letterCount,
        startedAtMs,
        endsAtMs: startedAtMs + letterCount * REVEAL_INTERVAL_MS,
        revealIntervalMs: REVEAL_INTERVAL_MS,
        status: open ? "open" : "solved",
        step: revealed.length,
        revealed,
        cluesAtClose: open ? null : shown,
        phrase: open ? null : DEBUG_SNATCHPHRASE,
        closedAtMs,
        winner: open ? null : { name: "trivia_ace", isMe: false, points: 10 + hidden, hiddenAtSolve: hidden },
      },
      standings: [
        { name: "trivia_ace", solves: 2, points: 31, isMe: false },
        { name: "wordsmith42", solves: 1, points: 16, isMe: false },
        { name: "barstool_bob", solves: 1, points: 12, isMe: false },
      ],
      viewer: null,
      realtimeChannel: snatchphraseChannelName("debug"),
      serverNowMs: nowMs,
      snapshotAtMs: nowMs,
    },
    updatedAt: nowMs,
  };
}

export function applyVenueScreenDebugMode(
  state: VenueScreenState,
  mode: VenueScreenDebugMode | null,
  nowMs: number = Date.now(),
): VenueScreenState {
  if (!mode || state.mode === mode) return state;
  if (mode === "category-blitz-waiting" || mode === "snatchphrase-waiting") {
    return {
      ok: true,
      mode: "waiting",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      waiting: { game: mode === "category-blitz-waiting" ? "category-blitz" : "snatchphrase" },
      updatedAt: nowMs,
    };
  }
  // `carousel-empty` is idle with nothing but "Get the app": no next game, no sponsors.
  const empty = TV_EMPTY_CHANNEL_DEBUG_MODES.find((name) => name === mode);
  if (mode === "carousel-empty" || empty) {
    const emptyChannel: TvEmptyChannel | null =
      empty === "empty-leaderboard-few"
        ? { view: "leaderboard", fewPlayers: true }
        : empty
          ? { view: empty.slice("empty-".length) as TvEmptyChannel["view"] }
          : null;
    return {
      ok: true,
      mode: "idle",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: { nextLiveTrivia: null, sponsorSlots: [], ...EMPTY_CAROUSEL, ...(emptyChannel ? { emptyChannel } : {}) },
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

  const scene = debugSceneOf(mode);
  if (mode === "crowd-sourced" || mode === "crowd-sourced-night" || mode === "crowd-sourced-games" || scene) {
    return {
      ok: true,
      mode: "crowd-sourced",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      crowdSourced: scene
        ? debugCrowdSourcedScene(scene, nowMs)
        : mode === "crowd-sourced-night"
          ? debugCrowdSourcedNight(nowMs)
          : debugCrowdSourcedGame(nowMs),
      ...(mode === "crowd-sourced-games" ? { groupGames: DEBUG_GROUP_GAMES } : {}),
      updatedAt: nowMs,
    };
  }

  if (mode === "snatchphrase" || mode === "snatchphrase-solved" || mode === "snatchphrase-standings") {
    return debugSnatchphrase(state, mode, nowMs);
  }

  if (mode === "category-blitz" || mode === "category-blitz-results") {
    const results = mode === "category-blitz-results";
    return {
      ok: true,
      mode: "category-blitz",
      venue: state.venue,
      liveTrivia: null,
      categoryBlitz: {
        phase: results ? "results" : "round",
        roundId: "debug-round",
        letter: "M",
        categories: ["Movies", "Music", "Mountains", "Mascots", "Musicians", "Magazines"],
        secondsRemaining: results ? 118 : 59,
        leaderboard: results
          ? ["Maya R.", "Dre T.", "Sam K.", "Jordan P.", "Lee W."].map((username, i) => ({
              rank: i + 1,
              username,
              points: 9 - i * 2,
            }))
          : null,
      },
      idle: null,
      updatedAt: nowMs,
    };
  }

  // `idle` keeps its old look (no carousel data); the carousel modes fill slides 2–4 (docs/fire-tv-app-plan.md
  // Phase 9 step 7). The next game is 26 hours out, outside the 60-minute pre-game window.
  // `carousel` also has "Play Crowd Sourced" (TV display plan D11), only in a build where the game is public.
  // `carousel-pickem-<frame>` is `carousel` with one of the Pick 'Em screen's states on its board.
  const frame = TV_PICKEM_FRAMES.find((name) => mode === `carousel-pickem-${name}`);
  const carousel = frame
    ? { ...debugCarousel("sunday", nowMs), pickEm: debugPickEmFrame(frame, nowMs) }
    : mode === "carousel"
      ? { ...debugCarousel("sunday", nowMs), crowdSourced: isCrowdSourcedEnabled() }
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
