// Made-up games for the dev-only panel (DevMoments.tsx): for each moment, what was on screen and what comes next. Hand-made
// because a phone never loads the engine. Not in a production build.
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import { seatNow } from "@/lib/crowdSourced/seat";
import type { TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, ViewAnswer, ViewJudged, ViewTurnResult } from "@/lib/crowdSourced/view";
import type { GameNow } from "@/lib/crowdSourced/words";

type Board = NonNullable<PublicView["board"]>;
type Closing = NonNullable<PublicView["closing"]>;

export interface DevMoment {
  name: string;
  before: GameNow;
  after: GameNow;
}

const LABELS = ["Singing", "Dancing", "Pool", "Fighting", "Flirting"];
const POINTS = [29, 24, 17, 12, 6];
const QUESTION = "What does everybody think they’re good at after three drinks?";
const PEOPLE = { r1: "Casey", r2: "Jess", r3: "Dre", w1: "Big Mike", w2: "Tony" };

/** `shown`: ranks in the order they joined. Those after `found` were found by nobody. */
const answers = (shown: number[], found = shown.length): ViewAnswer[] =>
  LABELS.map((label, i) => {
    const order = shown.indexOf(i + 1);
    return { rank: i + 1, shown: order < 0 ? null : { label, points: POINTS[i], by: order < found ? "regulars" : null, order } };
  });

const judged = (seatId: string, rank: number | null): ViewJudged => ({
  seatId,
  team: seatId.startsWith("r") ? "regulars" : "walk_ins",
  text: rank ? LABELS[rank - 1] : "Parallel parking",
  label: rank ? LABELS[rank - 1] : null,
  points: rank ? POINTS[rank - 1] : 0,
});

const result = (seatId: string, rank: number | null, cleared = false): ViewTurnResult => ({
  ...judged(seatId, rank), outcome: rank ? "hit" : "miss", cleared,
});

const BOARD: Board = {
  number: 2, of: 5, multiplier: 1, question: QUESTION, answers: answers([]), pot: 0, misses: 0, holder: null, pair: 1,
  openers: { regulars: "r1", walk_ins: "w1" }, answered: [], tipOffResult: null, activeSeatId: null, retry: null,
  turnResult: null, swingResult: null, paid: null,
};

const CLOSING: Closing = {
  number: 1, of: 3, tiebreaker: false, question: "Your date goes to the bathroom. What do you do first?",
  answers: answers([]), answered: [], result: null,
};

let version = 0;

export const devGame = (over: Partial<PublicView>): GameNow => {
  version += 1;
  const phase = over.phase ?? "turn";
  const ms = phase === "complete" ? null : phase.endsWith("_result") || phase.endsWith("_intro") ? 4_000 : phase.endsWith("reveal") ? 6_000 : 20_000;
  const view: PublicView = {
    version, phase, phaseKey: `${phase}:${version}`, turnKey: null, moment: `dev:${version}`, phaseStartedAt: 0, deadlineAt: ms,
    hostSeatId: "r1", teamNames: { regulars: null, walk_ins: null }, teamNamers: { regulars: null, walk_ins: null },
    seats: Object.keys(PEOPLE).map((id) => ({ id, team: (id.startsWith("r") ? "regulars" : "walk_ins") as TeamId, here: true, left: false, skipped: false })),
    scores: { regulars: 41, walk_ins: 53 }, boardsFinished: 1, board: null, closing: null, result: null,
    best: phase === "complete" ? { seatId: "r3", label: "Check my phone", points: 41 } : null,
    ...over,
  };
  return {
    view,
    people: Object.fromEntries(Object.entries(PEOPLE).map(([id, name]) => [id, { name }])) as GameNow["people"],
    me: seatNow(view, "r2", [], null),
  };
};

const board = (over: Partial<Board>): Board => ({ ...BOARD, ...over });
const held = (over: Partial<Board>): Board => board({ holder: "regulars", activeSeatId: "r2", answers: answers([3, 1]), pot: 46, ...over });
const swinging = (over: Partial<Board>): Board => held({ activeSeatId: "w2", misses: 3, ...over });
const closing = (over: Partial<Closing>): Closing => ({ ...CLOSING, ...over });
const game = devGame;

/** The tutorial's practice question as a real turn: the /info picture (scripts/capture-info-shots.cjs), so no survey result is made up for an ad. */
const practice = (over: Partial<Board>): Board => {
  const joined = [2, 0];
  return held({
    number: 3, multiplier: 2, question: PRACTICE.question, misses: 1, pot: joined.reduce((sum, i) => sum + PRACTICE.answers[i].points, 0),
    answers: PRACTICE.answers.map(({ label, points }, i) => ({ rank: i + 1, shown: joined.includes(i) ? { label, points, by: "regulars", order: joined.indexOf(i) } : null })),
    ...over,
  });
};
const ALL = [3, 1, 5, 4, 2];

export const devMoments = (): DevMoment[] => [
  { name: "Takeover", before: game({ phase: "lobby" }), after: game({ phase: "board_intro", moment: "board:1:intro", board: board({ number: 1 }), scores: { regulars: 0, walk_ins: 0 } }) },
  { name: "Question", before: game({ phase: "board_reveal", board: held({ number: 1, answers: answers(ALL, 2), paid: { team: "regulars", points: 46 } }) }), after: game({ phase: "board_intro", board: board({}) }) },
  { name: "Tip-Off", before: game({ phase: "judging", board: board({}) }), after: game({ phase: "tip_off_reveal", board: board({ answers: answers([3, 1]), pot: 46, tipOffResult: { judged: [judged("r1", 3), judged("w1", 1)], winner: "walk_ins" } }) }) },
  { name: "Tip-Off, no match", before: game({ phase: "judging", board: board({}) }), after: game({ phase: "tip_off_reveal", board: board({ tipOffResult: { judged: [judged("r1", null), judged("w1", null)], winner: null } }) }) },
  { name: "Your turn", before: game({ phase: "turn_result", board: held({ turnResult: result("r1", 1) }) }), after: game({ phase: "turn", board: held({}) }) },
  { name: "Your turn, practice question", before: game({ phase: "turn_result", board: practice({ activeSeatId: "r1", turnResult: { ...result("r1", 1), text: PRACTICE.answers[0].label, label: PRACTICE.answers[0].label, points: PRACTICE.answers[0].points } }) }), after: game({ phase: "turn", board: practice({}) }) },
  { name: "Joins", before: game({ phase: "judging", board: held({}) }), after: game({ phase: "turn_result", board: held({ answers: answers([3, 1, 2]), pot: 70, turnResult: result("r2", 2) }) }) },
  { name: "Round cleared", before: game({ phase: "judging", board: held({ answers: answers([3, 1, 5, 4]), pot: 64 }) }), after: game({ phase: "turn_result", scores: { regulars: 129, walk_ins: 53 }, board: held({ answers: answers(ALL), pot: 88, turnResult: result("r2", 2, true), paid: { team: "regulars", points: 88 } }) }) },
  { name: "Miss", before: game({ phase: "judging", board: held({}) }), after: game({ phase: "turn_result", board: held({ misses: 1, turnResult: result("r2", null) }) }) },
  { name: "Third miss", before: game({ phase: "judging", board: held({ misses: 2 }) }), after: game({ phase: "turn_result", board: held({ misses: 3, turnResult: result("r2", null) }) }) },
  { name: "Steal won", before: game({ phase: "judging", board: swinging({}) }), after: game({ phase: "swing_result", scores: { regulars: 41, walk_ins: 123 }, board: swinging({ answers: answers([3, 1, 2]), pot: 70, swingResult: result("w2", 2), paid: { team: "walk_ins", points: 70 } }) }) },
  { name: "Steal missed", before: game({ phase: "judging", board: swinging({}) }), after: game({ phase: "swing_result", scores: { regulars: 87, walk_ins: 53 }, board: swinging({ swingResult: result("w2", null), paid: { team: "regulars", points: 46 } }) }) },
  { name: "Reveal", before: game({ phase: "swing_result", board: swinging({ swingResult: result("w2", null), paid: { team: "regulars", points: 46 } }) }), after: game({ phase: "board_reveal", board: swinging({ answers: answers(ALL, 2), swingResult: result("w2", null), paid: { team: "regulars", points: 46 } }) }) },
  { name: "Halftime", before: game({ phase: "board_reveal", board: held({ number: 3, answers: answers(ALL, 2) }) }), after: game({ phase: "halftime", board: held({ number: 3, answers: answers(ALL, 2) }) }) },
  { name: "Closing Time", before: game({ phase: "board_reveal", board: held({ number: 5, answers: answers(ALL, 2) }) }), after: game({ phase: "closing_intro", closing: closing({}) }) },
  { name: "Closing Time, answers", before: game({ phase: "judging", closing: closing({}) }), after: game({ phase: "closing_reveal", scores: { regulars: 99, walk_ins: 77 }, closing: closing({ answers: answers([5, 4, 3, 2, 1], 0), result: { judged: [judged("r2", 1), judged("w1", 4)], best: { regulars: { seatId: "r2", label: LABELS[0], points: 58 }, walk_ins: { seatId: "w1", label: LABELS[3], points: 24 } } } }) }) },
  ...([["Win", ["regulars"]], ["Lose", ["walk_ins"]], ["Tie", ["regulars", "walk_ins"]]] as [string, TeamId[]][]).map(([name, winners]) => ({
    name, before: game({ phase: "closing_reveal", closing: closing({ answers: answers([5, 4, 3, 2, 1], 0) }) }), after: game({ phase: "complete", closing: closing({ answers: answers([5, 4, 3, 2, 1], 0) }), result: { reason: "played", winners } }),
  })),
];
