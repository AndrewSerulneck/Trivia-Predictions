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
  { name: "Steal, waiting", before: game({ phase: "turn_result", board: held({ misses: 3, turnResult: result("r2", null) }) }), after: game({ phase: "swing", board: swinging({}) }) },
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

/** As long as a question may be (120 characters). Made up, like every question here. */
const LONG_QUESTION = "What is something people always say they’ll finally start doing in January but have given up on by the end of February?";
/** An answer of 53 characters, the longest in play. */
const LONG_LABEL = "Pretending they already know everybody in the whole ba";

/** One word, and nothing limits how long it may be. */
const LONG_NAME = "BartholomewTheMagnificent";

const longAnswers = (list: ViewAnswer[]): ViewAnswer[] =>
  list.map((a) => (a.rank === 1 && a.shown ? { ...a, shown: { ...a.shown, label: LONG_LABEL } } : a));

const longJudged = (j: ViewJudged): ViewJudged => (j.label === LABELS[0] ? { ...j, label: LONG_LABEL } : j);

/** The same moment with the longest words it can hold. */
const stretched = (view: PublicView): PublicView => ({
  ...view,
  scores: { regulars: 341, walk_ins: 353 },
  teamNames: { regulars: "The Tuesday Crew", walk_ins: "Corner Booth Six" },
  board: view.board && {
    ...view.board, question: LONG_QUESTION, multiplier: 2, answers: longAnswers(view.board.answers),
    tipOffResult: view.board.tipOffResult && { ...view.board.tipOffResult, judged: view.board.tipOffResult.judged.map(longJudged) },
    turnResult: view.board.turnResult?.label ? { ...view.board.turnResult, label: LONG_LABEL } : view.board.turnResult,
  },
  closing: view.closing && {
    ...view.closing, question: LONG_QUESTION, answers: longAnswers(view.closing.answers),
    result: view.closing.result && {
      ...view.closing.result, judged: view.closing.result.judged.map(longJudged),
      best: { ...view.closing.result.best, regulars: view.closing.result.best.regulars && { ...view.closing.result.best.regulars, label: LONG_LABEL } },
    },
  },
  best: view.best && { ...view.best, label: LONG_LABEL },
});

const IDEAS = [["r1", "Karaoke"], ["r3", LONG_LABEL]] as const;

/** One seat's screen, held still, with this many ideas from its team. */
const seen = (view: PublicView, seatId: string, ideas = 0): GameNow => {
  const turnKey = "dev";
  const heard = IDEAS.slice(0, ideas).map(([from, text], i) => ({ turnKey, suggestion: { id: `idea-${i}`, seatId: from, text } }));
  const { people } = devGame({});
  // As long as a name shown in the game can be.
  const named = view.teamNames.regulars ? { ...people, r2: { name: LONG_NAME }, w2: { name: LONG_NAME } } : people;
  return { view, people: named, me: seatNow({ ...view, turnKey }, seatId, heard as unknown as Parameters<typeof seatNow>[2], null) };
};

/** Every state the screen check opens (scripts/crowd-sourced-screens.cjs), at /crowd-sourced?moments&state=<name>. */
export const devStates = (): Record<string, GameNow> => {
  const HELD_MS = 47_000;
  const seven = [...answers(ALL, 2), ...["Karaoke", "Texting"].map((label, i) => ({ rank: 6 + i, shown: { label, points: 4 - i, by: null, order: 5 + i } }))];
  const views: Record<string, [Partial<PublicView>, string, number?]> = {
    "round-intro": [{ phase: "board_intro", board: board({ openers: { regulars: "r2", walk_ins: "w1" } }) }, "r2"],
    "tipoff-answering": [{ phase: "tip_off", board: board({ openers: { regulars: "r2", walk_ins: "w1" } }) }, "r2"],
    "tipoff-watching": [{ phase: "tip_off", board: board({}) }, "r2"],
    "turn-answering": [{ phase: "turn", board: held({ misses: 1 }) }, "r2"],
    "turn-answering-ideas": [{ phase: "turn", board: held({ misses: 1 }) }, "r2", 2],
    "turn-retry": [{ phase: "turn", board: held({ misses: 1, retry: "duplicate" }) }, "r2"],
    "turn-teammate": [{ phase: "turn", board: held({ misses: 1 }) }, "r3", 1],
    "turn-other-team": [{ phase: "turn", board: held({ misses: 1 }) }, "w1"],
    "third-miss-ours": [{ phase: "turn_result", board: held({ misses: 3, turnResult: result("r2", null) }) }, "r2"],
    "third-miss-theirs": [{ phase: "turn_result", board: held({ misses: 3, turnResult: result("r2", null) }) }, "w1"],
    "third-miss-teammate": [{ phase: "turn_result", board: held({ misses: 3, turnResult: { ...result("r2", null), outcome: "timeout", text: null } }) }, "r3"],
    "third-miss-late": [{ phase: "turn_result", board: held({ misses: 3, turnResult: { ...result("r2", null), outcome: "timeout", text: null } }) }, "w1"],
    "third-miss-empty": [{ phase: "turn_result", board: held({ misses: 3, pot: 0, answers: answers([]), turnResult: result("r2", null) }) }, "w1"],
    "steal-answering": [{ phase: "swing", board: swinging({}) }, "w2"],
    "steal-teammate": [{ phase: "swing", board: swinging({}) }, "w1"],
    "steal-waiting": [{ phase: "swing", board: swinging({}) }, "r2"],
    "steal-waiting-empty": [{ phase: "swing", board: swinging({ pot: 0, answers: answers([]) }) }, "r2"],
    "steal-checking": [{ phase: "judging", board: swinging({}) }, "r2"],
    "steal-checking-ours": [{ phase: "judging", board: swinging({}) }, "w1"],
    "steal-won-ours": [{ phase: "swing_result", scores: { regulars: 41, walk_ins: 123 }, board: swinging({ answers: answers([3, 1, 2]), pot: 70, swingResult: result("w2", 2), paid: { team: "walk_ins", points: 70 } }) }, "w2"],
    "steal-won-theirs": [{ phase: "swing_result", scores: { regulars: 41, walk_ins: 123 }, board: swinging({ answers: answers([3, 1, 2]), pot: 70, swingResult: result("w2", 2), paid: { team: "walk_ins", points: 70 } }) }, "r2"],
    "steal-lost-ours": [{ phase: "swing_result", scores: { regulars: 87, walk_ins: 53 }, board: swinging({ swingResult: result("w2", null), paid: { team: "regulars", points: 46 } }) }, "w2"],
    "steal-lost-theirs": [{ phase: "swing_result", scores: { regulars: 87, walk_ins: 53 }, board: swinging({ swingResult: result("w2", null), paid: { team: "regulars", points: 46 } }) }, "r2"],
    "closing-answering": [{ phase: "closing", closing: closing({}) }, "r2"],
    "closing-locked": [{ phase: "closing", closing: closing({ answered: ["r2", "w1"] }) }, "r2"],
    "tipoff-checking": [{ phase: "judging", board: board({ answered: ["regulars", "walk_ins"] }) }, "r2"],
    "tipoff-no-match": [{ phase: "tip_off_reveal", board: board({ tipOffResult: { judged: [judged("r1", null), judged("w1", null)], winner: null } }) }, "r2"],
    "tipoff-result": [{ phase: "tip_off_reveal", board: board({ answers: answers([3, 1]), pot: 46, tipOffResult: { judged: [judged("r1", 3), judged("w1", 1)], winner: "walk_ins" } }) }, "r2"],
    "right-answer": [{ phase: "turn_result", board: held({ answers: answers([3, 1, 2]), pot: 70, turnResult: result("r2", 1) }) }, "r2"],
    miss: [{ phase: "turn_result", board: held({ misses: 1, turnResult: result("r2", null) }) }, "r2"],
    "miss-late": [{ phase: "turn_result", board: held({ misses: 2, turnResult: { ...result("r2", null), outcome: "timeout", text: null } }) }, "w1"],
    "turn-away": [{ phase: "turn", board: swinging({ holder: "walk_ins", activeSeatId: "w2", misses: 1 }), seats: ["r1", "r2", "r3", "w1", "w2"].map((id) => ({ id, team: id.startsWith("r") ? "regulars" : "walk_ins", here: id.startsWith("r"), left: false, skipped: false })) }, "r2"],
    "round-reveal": [{ phase: "board_reveal", board: swinging({ answers: seven, swingResult: result("w2", null), paid: { team: "regulars", points: 46 } }) }, "r2"],
    "closing-intro": [{ phase: "closing_intro", closing: closing({}) }, "r2"],
    "closing-reveal": [{ phase: "closing_reveal", closing: closing({ answers: [...seven], result: { judged: [judged("r2", 1), judged("w1", 4)], best: { regulars: { seatId: "r2", label: LABELS[0], points: 58 }, walk_ins: { seatId: "w1", label: LABELS[3], points: 24 } } } }) }, "r2"],
    halftime: [{ phase: "halftime", board: held({ number: 3, answers: answers(ALL, 2) }) }, "r2"],
    finish: [{ phase: "complete", closing: closing({ answers: answers([5, 4, 3, 2, 1], 0) }), result: { reason: "played", winners: ["regulars"] } }, "r2"],
  };
  return Object.fromEntries(
    Object.entries(views).flatMap(([name, [over, seatId, ideas]]) => {
      const { view } = devGame(over);
      const timed = { ...view, deadlineAt: view.deadlineAt === null ? null : HELD_MS };
      return [[name, seen(timed, seatId, ideas)], [`${name}-long`, seen(stretched(timed), seatId, ideas)]];
    }),
  );
};
