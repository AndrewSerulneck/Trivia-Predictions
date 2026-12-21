// What the game screens say, worked out from what the server sent (docs/crowd-sourced-plan.md Phase 7). Every screen
// answers three things: whose turn, how long (the clock), what's at stake. Shares are "29 in 100", never people (D12).
import type { People } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_RULES as RULES, CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import { teamLabel } from "@/lib/crowdSourced/teamName";
import { askedBy, isOpenPhase, otherSide, teamOf } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, SeatView, ViewJudged } from "@/lib/crowdSourced/view";

export interface GameNow {
  view: PublicView;
  people: People;
  me: SeatView | null;
}

export type Tone = "plain" | "accent" | "miss" | "warm" | TeamId;

export interface Words {
  eyebrow: string;
  question: string;
  /** Under the stage, left and right. */
  left: string;
  stake: string;
  headline: string;
  sub: string;
  tone: Tone;
}

export interface DuoCard {
  key: string;
  team: TeamId;
  who: string;
  answer: string;
  result: string;
  hit: boolean;
  won: boolean;
}

export interface StageGroup {
  key: string;
  label: string;
  points: number;
  /** The last to join. */
  latest: boolean;
}

type BoardView = NonNullable<PublicView["board"]>;
type ClosingView = NonNullable<PublicView["closing"]>;

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
const teamName = (team: TeamId): string => CROWD_SOURCED_TEAMS[team].name;
/** What a side is called in this game: the name it chose, else the game's own (D144). */
export const teamNameOf = (view: Pick<PublicView, "teamNames">, team: TeamId): string => teamLabel(view.teamNames, team);
const quote = (text: string | null): string => (text ? `“${text}”` : "—");
const timesWords = (times: number): string => (times === 2 ? "Double points" : times === 3 ? "Triple points" : times > 1 ? `${times}× points` : "");
const joined = (...parts: string[]): string => parts.filter(Boolean).join(" · ");

export const nameOf = (game: GameNow, seatId: string | null): string =>
  seatId !== null && seatId === game.me?.seatId ? "You" : (seatId && game.people[seatId]?.name) || "Player";

const inHundred = (points: number): string => `${points} in ${RULES.crowdSize}`;

const asked = (n: number): string => `${n} ${n === 1 ? "person" : "people"} asked`;

const pot = (board: BoardView): number => board.pot * board.multiplier;

const missesLeft = (board: BoardView): number => Math.max(0, RULES.missesPerBoard - board.misses);

/** "46 points", or "the points" while there is nothing in the round yet. */
const points = (board: BoardView): string => (pot(board) ? `${pot(board)} points` : "the points");

/** The count-down to the Steal (D135), said to the team answering (`mine`) or to the team that could take the points. */
const stealAhead = (board: BoardView, mine: boolean): string => {
  const left = missesLeft(board);
  const misses = `${left} ${board.misses ? "more " : ""}${left === 1 ? "miss" : "misses"}`;
  return mine
    ? `${misses} and the other team can steal ${pot(board) ? `your ${pot(board)} points` : "the points"}`
    : `${misses} and your team can steal ${points(board)}`;
};

/** A phone never names a team (D143). */
const sideOf = (game: GameNow, team: TeamId): string => (team === game.me?.team ? "Your team" : "The other team");

const leftWords = (answers: BoardView["answers"]): string => {
  const hidden = answers.filter((a) => !a.shown).length;
  if (hidden === answers.length) return plural(hidden, "answer");
  return hidden === 0 ? `All ${answers.length} answers` : `${plural(hidden, "answer")} left`;
};

const pair = (game: GameNow, board: BoardView): string => {
  const ids = TEAM_IDS.map((team) => board.openers[team]);
  const mine = ids.find((id) => id === game.me?.seatId);
  const order = mine ? [mine, ...ids.filter((id) => id !== mine)] : ids;
  return order.map((id) => nameOf(game, id)).join(" vs. ");
};

type Said = Pick<Words, "headline" | "sub" | "tone">;
const say = (headline: string, sub = "", tone: Tone = "plain"): Said => ({ headline, sub, tone });

const ideasLine = (game: GameNow): string => {
  const { me, view } = game;
  if (view.seats.find((s) => s.id === me?.seatId)?.skipped) return "You’re being skipped. Send an idea to get back in.";
  const left = me?.suggestionsLeft ?? 0;
  return left === 0 ? "" : left === RULES.suggestionsPerTurn ? "Send ideas." : `Send ideas. You have ${left} left.`;
};

const PLAYS_FIRST = "The player who gives the more popular answer plays first";

const introSaid = (game: GameNow, board: BoardView): Said => {
  const mine = TEAM_IDS.some((team) => board.openers[team] === game.me?.seatId);
  return mine ? say("You’re up first", PLAYS_FIRST, "accent") : say(pair(game, board), PLAYS_FIRST);
};

const tipOffSaid = (game: GameNow, board: BoardView): Said => {
  const { me } = game;
  const opener = me !== null && board.openers[me.team] === me.seatId;
  if (!opener) return say(pair(game, board), PLAYS_FIRST);
  if (me.canSubmit) return say(PLAYS_FIRST);
  return say("Locked in", me.myAnswer ? quote(me.myAnswer) : "", "accent");
};

const tipOffRevealSaid = (game: GameNow, board: BoardView): Said => {
  const winner = board.tipOffResult?.winner;
  if (winner) return say(`${sideOf(game, winner)} plays this round`, "", winner);
  if (board.pair < RULES.tipOffPairs) return say("No match", "Two more players try");
  const { regulars, walk_ins: walkIns } = game.view.scores;
  // Level scores are settled by the server, and shown a moment later.
  if (regulars === walkIns) return say("No match");
  return say("No match", `${sideOf(game, regulars < walkIns ? "regulars" : "walk_ins")} plays this round`);
};

const retrySaid = (board: BoardView): Said | null =>
  board.retry === "duplicate"
    ? say("Already said", "Try another.", "warm")
    : board.retry === "unavailable"
      ? say("Couldn’t check that", "Go again. No miss.", "warm")
      : null;

const turnSaid = (game: GameNow, board: BoardView): Said => {
  const { me, view } = game;
  const up = board.activeSeatId;
  const team = teamOf(view, up);
  const ahead = board.misses ? stealAhead(board, true) : "";
  if (up === me?.seatId) return retrySaid(board) ?? say("Your turn", ahead, "accent");
  const name = `${nameOf(game, up)} is up`;
  if (team !== me?.team) return say(name, `${stealAhead(board, false)}.`, team ?? "plain");
  // After a miss the count-down takes the ideas line's place; a skipped player still hears how to get back in.
  const skipped = view.seats.find((s) => s.id === me?.seatId)?.skipped;
  return say(name, ahead && !skipped ? ahead : ideasLine(game), team ?? "plain");
};

const swingSaid = (game: GameNow, board: BoardView): Said => {
  const { me, view } = game;
  const up = board.activeSeatId;
  const team = teamOf(view, up);
  // The stealing team's line is Andrew's (D135).
  const ours = `One answer steals all ${pot(board)} points for your team!`;
  if (up === me?.seatId) return retrySaid(board) ?? say(ours, "", team ?? "plain");
  return team === me?.team
    ? say(ours, ideasLine(game) || `${nameOf(game, up)} is up`, team ?? "plain")
    : say(`The other team can steal ${pot(board) ? `your ${pot(board)} points` : "the points"}`, "A miss and your team keeps them.", team ?? "plain");
};

const judgingSaid = (game: GameNow): Said => {
  const { me, view } = game;
  if (me?.myAnswer) return say("Checking…", quote(me.myAnswer));
  const ask = askedBy(view);
  const up = view.board?.activeSeatId ?? null;
  return say("Checking…", ask === "turn" || ask === "swing" ? `${nameOf(game, up)} answered` : "");
};

const turnResultSaid = (game: GameNow, board: BoardView): Said => {
  const r = board.turnResult;
  if (!r) return say("");
  if (r.outcome === "hit") {
    const taken = r.cleared && board.paid ? `Every answer found · ${sideOf(game, board.paid.team)} gets ${board.paid.points} points` : `${quote(r.label)} joins the stage`;
    return say(`${inHundred(r.points)} agree`, taken, "accent");
  }
  const mine = game.me?.team === board.holder;
  // The third miss is the hand-over, said big.
  if (missesLeft(board) === 0) {
    const sub = mine
      ? `The other team can steal ${pot(board) ? `your ${pot(board)} points` : "the points"}`
      : `Your team can steal ${pot(board) ? `all ${pot(board)} points` : "the points"}`;
    return say("Steal!", sub, board.holder ? otherSide(board.holder) : "miss");
  }
  const ahead = `${missesLeft(board)} more ${missesLeft(board) === 1 ? "miss" : "misses"} and ${mine ? "the other team" : "your team"} can steal ${points(board)}`;
  return say("Miss", joined(r.outcome === "timeout" ? "Out of time" : quote(r.text), ahead), "miss");
};

const swingResultSaid = (game: GameNow, board: BoardView): Said => {
  const r = board.swingResult;
  if (!r) return say("");
  const total = board.paid?.points ?? pot(board);
  const stealing = r.team === game.me?.team;
  if (r.outcome === "hit") return say("Stolen!", stealing ? `Your team gets ${total} points` : `The other team gets your ${total} points`, r.team);
  return stealing
    ? say("Miss", `The other team keeps ${total} points`, "miss")
    : say("Safe!", `Your team keeps ${total} points`, board.holder ?? "plain");
};

const revealSaid = (game: GameNow, board: BoardView): Said => {
  const { paid, swingResult, turnResult } = board;
  if (!paid) return say("");
  const stolen = swingResult?.outcome === "hit";
  const why = stolen ? quote(swingResult.label) : turnResult?.cleared ? "Every answer found" : "";
  if (paid.points <= 0) return say("No points", why);
  return say(`${sideOf(game, paid.team)} ${stolen ? "stole" : "keeps"} ${paid.points} points`, why, paid.team);
};

const closingSaid = (game: GameNow, closing: ClosingView): Said => {
  const { me, view } = game;
  if (me?.canSubmit) return say("Everybody answers. Best one counts.");
  const here = view.seats.filter((s) => s.here);
  const done = here.filter((s) => closing.answered.includes(s.id)).length;
  return say("Locked in", joined(me?.myAnswer ? quote(me.myAnswer) : "", `${done} of ${here.length} in`), "accent");
};

const closingRevealSaid = (game: GameNow, closing: ClosingView): Said => {
  const mine = closing.result?.judged.find((j) => j.seatId === game.me?.seatId);
  if (!mine) return say("");
  return say(`You: ${mine.label ?? quote(mine.text)}`, mine.label ? inHundred(mine.points) : "Not on this one", mine.label ? "accent" : "plain");
};

export interface Finish {
  title: string;
  sub: string;
  tone: Tone;
}

export const finishWords = (game: GameNow): Finish => {
  const { result } = game.view;
  const mine = game.me?.team;
  const winners = result?.winners ?? [];
  if (winners.length !== 1) return { title: "Dead even", sub: "Both teams win", tone: "accent" };
  const [winner] = winners;
  const won = winner === mine;
  const played = won ? "You’ve got the crowd" : "The crowd went with them";
  const left = won ? "The other team left" : "Your team left";
  return { title: `${teamName(winner)} win`, sub: result?.reason === "forfeit" ? left : played, tone: winner };
};

/** This player was there at the end, on a side that won, and a round was played: what the points call a win. */
export const wonBy = ({ view, me }: GameNow): boolean =>
  Boolean(me && view.boardsFinished > 0 && view.result?.winners.includes(me.team) && view.seats.some((s) => s.id === me.seatId && s.here));

/** “Check my phone”, Dre. Null when nobody found anything. */
export const bestAnswerWords = (game: GameNow): { answer: string; who: string } | null => {
  const { best } = game.view;
  return best ? { answer: quote(best.label), who: nameOf(game, best.seatId) } : null;
};

const boardWords = (game: GameNow, board: BoardView): Words => {
  const { phase } = game.view;
  const round = joined(`Round ${board.number} of ${board.of}`, timesWords(board.multiplier));
  const base = { question: board.question, left: leftWords(board.answers), eyebrow: round };
  const potWords = `Pot ${board.pot}${board.multiplier > 1 ? ` ×${board.multiplier}` : ""}`;
  const people = asked(board.people);
  switch (phase) {
    case "board_intro":
      return { ...base, stake: people, ...introSaid(game, board) };
    case "tip_off":
      return { ...base, eyebrow: `Tip-Off · ${pair(game, board)}`, stake: people, ...tipOffSaid(game, board) };
    case "tip_off_reveal":
      return { ...base, eyebrow: "Tip-Off", stake: potWords, ...tipOffRevealSaid(game, board) };
    case "turn":
      return { ...base, stake: potWords, ...turnSaid(game, board) };
    case "turn_result":
      return { ...base, stake: potWords, ...turnResultSaid(game, board) };
    case "swing":
      return { ...base, eyebrow: joined("Steal", timesWords(board.multiplier)), stake: potWords, ...swingSaid(game, board) };
    case "swing_result":
      return { ...base, eyebrow: joined("Steal", timesWords(board.multiplier)), stake: potWords, ...swingResultSaid(game, board) };
    case "board_reveal":
      return { ...base, stake: people, ...revealSaid(game, board) };
    case "judging": {
      const ask = askedBy(game.view);
      const eyebrow = ask === "tip_off" ? "Tip-Off" : ask === "swing" ? joined("Steal", timesWords(board.multiplier)) : round;
      return { ...base, eyebrow, stake: ask === "tip_off" ? people : potWords, ...judgingSaid(game) };
    }
    default:
      return { ...base, stake: "", ...say("") };
  }
};

const closingWords = (game: GameNow, closing: ClosingView): Words => {
  const which = closing.tiebreaker ? "Tiebreaker" : `${closing.number} of ${closing.of}`;
  const base = {
    eyebrow: joined("Closing Time", which, timesWords(RULES.closingMultiplier)),
    question: closing.question,
    left: leftWords(closing.answers),
    stake: asked(closing.people),
  };
  switch (game.view.phase) {
    case "closing_intro":
      return { ...base, ...say("Closing Time", "Everybody answers. Best one counts.", "accent") };
    case "closing":
      return { ...base, ...closingSaid(game, closing) };
    case "judging":
      return { ...base, ...judgingSaid(game) };
    case "closing_reveal":
      return { ...base, ...closingRevealSaid(game, closing) };
    default:
      return { ...base, ...say("") };
  }
};

/** The words of every screen with a question on it. Null at halftime and once the game is over. */
export const wordsFor = (game: GameNow): Words | null => {
  const { board, closing, phase } = game.view;
  if (phase === "halftime" || phase === "complete" || phase === "abandoned" || phase === "lobby") return null;
  return closing ? closingWords(game, closing) : board ? boardWords(game, board) : null;
};

export const halftimeSub = (view: PublicView): string => {
  const next = view.board ? RULES.boardMultipliers[view.board.number] ?? 1 : 1;
  return next > 1 ? `Next round: ${timesWords(next).toLowerCase()}` : "Next round soon";
};

/** Whose line lights up: the team that is up, or both. */
export const teamsUp = (view: PublicView): TeamId[] => {
  const { board, closing, phase } = view;
  if (closing || phase === "tip_off" || phase === "board_intro") return [...TEAM_IDS];
  if (!board) return [];
  if (board.paid) return [board.paid.team];
  if (phase === "tip_off_reveal") return board.tipOffResult?.winner ? [board.tipOffResult.winner] : [];
  if (!board.holder) return [...TEAM_IDS];
  return [teamOf(view, board.activeSeatId) ?? board.holder];
};

/** Which way the stage leans: toward the team with the Swing, from the third miss on. */
export const leaning = (view: PublicView): TeamId | null => {
  const { board, phase } = view;
  if (!board?.holder) return null;
  const swinging = (phase === "turn_result" && missesLeft(board) === 0 && !board.paid) || phase === "swing" || phase === "swing_result" || (phase === "judging" && askedBy(view) === "swing");
  return swinging ? otherSide(board.holder) : null;
};

/** The answers on the stage, in the order they joined it. */
export const stageGroups = (view: PublicView): StageGroup[] => {
  const { answers } = view.closing ?? view.board ?? { answers: [] };
  const groups = answers.flatMap((a) => (a.shown ? [{ rank: a.rank, ...a.shown }] : [])).sort((a, b) => a.order - b.order);
  return groups.map((g, i) => ({ key: String(g.rank), label: g.label, points: g.points, latest: i === groups.length - 1 }));
};

export const stageLabel = (groups: StageGroup[]): string =>
  `A crowd of ${RULES.crowdSize}. On stage: ${groups.map((g) => `${g.label}, ${g.points}`).join("; ") || "nobody yet"}`;

/** Spotlights still on. Closing Time has no misses. */
export const lightsOn = (view: PublicView): number => (view.board ? missesLeft(view.board) : RULES.missesPerBoard);

const tipOffCard = (game: GameNow, board: BoardView, team: TeamId, judged: ViewJudged | undefined): DuoCard => ({
  key: team,
  team,
  who: nameOf(game, judged?.seatId ?? board.openers[team]),
  answer: judged ? judged.label ?? judged.text ?? "—" : "No answer",
  result: judged?.label ? inHundred(judged.points) : "Miss",
  hit: Boolean(judged?.label),
  won: board.tipOffResult?.winner === team,
});

/** The two answers shown side by side: the Tip-Off's, or each team's best in Closing Time. */
export const duoCards = (game: GameNow): DuoCard[] => {
  const { board, closing, phase } = game.view;
  const order = game.me?.team === "walk_ins" ? [...TEAM_IDS].reverse() : TEAM_IDS;
  if (phase === "tip_off_reveal" && board?.tipOffResult) {
    const { judged } = board.tipOffResult;
    return order.map((team) => tipOffCard(game, board, team, judged.find((j) => j.team === team)));
  }
  if (phase === "closing_reveal" && closing?.result) {
    const { best } = closing.result;
    const top = Math.max(...TEAM_IDS.map((team) => best[team]?.points ?? 0));
    return TEAM_IDS.map((team) => {
      const b = best[team];
      return {
        key: team, team, who: b ? nameOf(game, b.seatId) : teamName(team), answer: b?.label ?? "No match",
        result: `+${b?.points ?? 0}`, hit: b !== null, won: b !== null && b.points === top,
      };
    });
  }
  return [];
};

/** Read out by a screen reader, once per change. The clock and the question's own text aren't repeated. */
export const announcement = (game: GameNow): string => {
  const { view } = game;
  if (view.phase === "complete") {
    const { title, sub } = finishWords(game);
    return `${title}. ${sub}. ${scoreLine(view)}`;
  }
  if (view.phase === "halftime") return `Halftime. ${halftimeSub(view)}. ${scoreLine(view)}`;
  const words = wordsFor(game);
  if (!words) return "";
  const question = view.phase === "board_intro" || view.phase === "closing_intro" ? `${words.eyebrow}. ${words.question}` : "";
  const duo = duoCards(game).map((c) => `${c.who}: ${c.answer}, ${c.result}`).join(". ");
  return [question, duo, words.headline, words.sub].filter(Boolean).join(". ");
};

const scoreLine = (view: PublicView): string => TEAM_IDS.map((team) => `${teamName(team)} ${view.scores[team]}`).join(", ");

/** The clock is shown only while somebody is answering. */
export const showsClock = (view: PublicView): boolean => isOpenPhase(view.phase) && view.deadlineAt !== null;

/** How long the clock on screen started from, so a ring can show how much of it is left. */
export const clockSeconds = (view: PublicView): number => {
  const ms = view.phase === "tip_off" ? RULES.ms.tipOff : view.phase === "swing" ? RULES.ms.swing : view.phase === "closing" ? RULES.ms.closing : RULES.ms.turn;
  return ms / 1000;
};

const PLAY_MESSAGES: Record<string, string> = {
  blocked: "Keep it clean.",
  too_late: "Too late.",
  limited: "Too many tries. Wait a minute.",
  over: "That game is over.",
  taken: "The other team has that name.",
  forbidden: "Sign in again.",
  signed_out: "Sign in again.",
};

/** Why an answer or idea wasn't taken. Null when the screen already shows why. */
export const playMessage = (code: string): string | null => PLAY_MESSAGES[code] ?? null;
