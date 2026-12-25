// What the game screens say, worked out from what the server sent (docs/crowd-sourced-plan.md Phase 7). Every screen
// answers three things: whose turn, how long (the clock), what's at stake. An answer is worth "29 points" (D12).
import type { People } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { teamLabel } from "@/lib/crowdSourced/teamName";
import { askedBy, isOpenPhase, otherSide, teamOf } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, SeatView, ViewJudged, ViewTurnResult } from "@/lib/crowdSourced/view";

export interface GameNow {
  view: PublicView;
  people: People;
  me: SeatView | null;
}

export type Tone = "plain" | "accent" | "miss" | "warm" | TeamId;

export interface Words {
  eyebrow: string;
  question: string;
  /** Under the stage. How many answers are hidden is never said (docs/crowd-sourced-phone-clarity-plan.md P1). */
  stake: string;
  headline: string;
  sub: string;
  tone: Tone;
  /** Somebody else's turn: the middle of the screen takes a shade of their team's colour. */
  tint?: TeamId;
  /** Between rounds: who is ahead, and what comes next when the clock runs out. */
  foot?: { lead: string; next: string };
}

/** One of the two Tip-Off players, before the answers are out. */
export interface OpenerCard {
  team: TeamId;
  who: string;
  /** Their answer is in. What it says is never sent. */
  locked: boolean;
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
  /** False for those nobody gave, shown at the end of the round. */
  found: boolean;
}

type BoardView = NonNullable<PublicView["board"]>;
type ClosingView = NonNullable<PublicView["closing"]>;

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
/** What a side is called in this game: the name it chose, else the game's own (D144). */
export const teamNameOf = (view: Pick<PublicView, "teamNames">, team: TeamId): string => teamLabel(view.teamNames, team);
const quote = (text: string | null): string => (text ? `“${text}”` : "—");
const timesWords = (times: number): string => (times === 2 ? "Double points" : times === 3 ? "Triple points" : times > 1 ? `${times}× points` : "");
const joined = (...parts: string[]): string => parts.filter(Boolean).join(" · ");

export const nameOf = (game: GameNow, seatId: string | null): string =>
  seatId !== null && seatId === game.me?.seatId ? "You" : (seatId && game.people[seatId]?.name) || "Player";

const pot = (board: BoardView): number => board.pot * board.multiplier;

const missesLeft = (board: BoardView): number => Math.max(0, RULES.missesPerBoard - board.misses);

/** "46 points", or "the points" while there is nothing in the round yet. */
const points = (board: BoardView): string => (pot(board) ? `${pot(board)} points` : "the points");

/** What a Steal is for (D135): "46 points" or "your 46 points", and "this round’s points" while there are none in it. */
const loot = (board: BoardView, whose: "" | "your " | "their " | "all " = ""): string => (pot(board) ? `${whose}${pot(board)} points` : "this round’s points");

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

const pair = (game: GameNow, board: BoardView): string => {
  const ids = TEAM_IDS.map((team) => board.openers[team]);
  const mine = ids.find((id) => id === game.me?.seatId);
  const order = mine ? [mine, ...ids.filter((id) => id !== mine)] : ids;
  return order.map((id) => nameOf(game, id)).join(" vs. ");
};

type Said = Pick<Words, "headline" | "sub" | "tone" | "tint" | "foot">;
const say = (headline: string, sub = "", tone: Tone = "plain"): Said => ({ headline, sub, tone });

const ideasLine = (game: GameNow): string => {
  const { me, view } = game;
  if (view.seats.find((s) => s.id === me?.seatId)?.skipped) return "You’re being skipped. Send an idea to get back in.";
  const left = me?.suggestionsLeft ?? 0;
  return left === 0 ? "" : left === RULES.suggestionsPerTurn ? "Send ideas!" : `Send ideas. You have ${left} left.`;
};

const PLAYS_FIRST = "The player who gives the more popular answer plays first";

const introSaid = (game: GameNow, board: BoardView): Said => {
  const mine = TEAM_IDS.some((team) => board.openers[team] === game.me?.seatId);
  return mine ? say("You’re up first", PLAYS_FIRST, "accent") : say(PLAYS_FIRST);
};

const tipOffSaid = (game: GameNow, board: BoardView): Said => {
  const { me } = game;
  const opener = me !== null && board.openers[me.team] === me.seatId;
  if (!opener) return say(PLAYS_FIRST);
  if (me.canSubmit) return say(PLAYS_FIRST);
  return say("Locked in", me.myAnswer ? quote(me.myAnswer) : "", "accent");
};

const tipOffRevealSaid = (game: GameNow, board: BoardView): Said => {
  const winner = board.tipOffResult?.winner;
  if (winner) return say(`${sideOf(game, winner)} plays this round!`, stealAhead(board, winner === game.me?.team), winner);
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
  const whose = team === me?.team ? "your team" : "the other team";
  const name = `${nameOf(game, up)} is answering for ${whose}`;
  const theirs = (line: string): Said => ({ ...say(name, line, team ?? "plain"), tint: team ?? undefined });
  if (team !== me?.team) return theirs(`${stealAhead(board, false)}.`);
  // After a miss the count-down takes the ideas line's place; a skipped player still hears how to get back in.
  const skipped = view.seats.find((s) => s.id === me?.seatId)?.skipped;
  return theirs(ahead && !skipped ? ahead : ideasLine(game));
};

const swingSaid = (game: GameNow, board: BoardView): Said => {
  const { me, view } = game;
  const up = board.activeSeatId;
  const team = teamOf(view, up);
  const answering = `${nameOf(game, up)} is answering`;
  if (team !== me?.team) return say(`The other team is trying to steal ${loot(board, "your ")}`, answering, team ?? "plain");
  // The stealing team's line is Andrew's (D135).
  const ours = say(`One answer steals ${loot(board, "all ")} for your team!`, "", team ?? "plain");
  if (up === me?.seatId) return retrySaid(board) ?? ours;
  if (view.seats.find((s) => s.id === me?.seatId)?.skipped) return { ...ours, sub: ideasLine(game) };
  return { ...ours, sub: me?.suggestionsLeft ? `${answering}. Send ideas!` : answering };
};

const judgingSaid = (game: GameNow): Said => {
  const { me, view } = game;
  const ask = askedBy(view);
  const up = view.board?.activeSeatId ?? null;
  const thief = leaning(view);
  if (thief && thief !== me?.team) return say("Checking their answer…", "", thief);
  const tone = thief ?? "plain";
  if (me?.myAnswer) return say("Checking…", quote(me.myAnswer), tone);
  return say("Checking…", ask === "turn" || ask === "swing" ? `${nameOf(game, up)} answered` : "", tone);
};

/** The third miss: the hand-over, said to whoever missed, to their team and to the team that may steal. */
const thirdMissSaid = (game: GameNow, board: BoardView, r: ViewTurnResult): Said => {
  const late = r.outcome === "timeout";
  const tone = leaning(game.view) ?? "miss";
  if (r.team !== game.me?.team) return say(late ? "They ran out of time!" : "They missed!", `Steal ${loot(board, "their ")}!`, tone);
  const mine = r.seatId === game.me?.seatId;
  const title = mine ? (late ? "Out of time!" : "You missed!") : `${nameOf(game, r.seatId)} ${late ? "ran out of time" : "missed"}!`;
  return say(title, "Now the other team can steal this round’s points!", tone);
};

const turnResultSaid = (game: GameNow, board: BoardView): Said => {
  const r = board.turnResult;
  if (!r) return say("");
  if (r.outcome === "hit") {
    const taken = r.cleared && board.paid ? `Every answer found · ${sideOf(game, board.paid.team)} gets ${board.paid.points} points` : `${quote(r.label)} joins the stage`;
    return say(plural(r.points, "point"), taken, "accent");
  }
  if (missesLeft(board) === 0) return thirdMissSaid(game, board, r);
  const mine = game.me?.team === board.holder;
  const ahead = `${missesLeft(board)} more ${missesLeft(board) === 1 ? "miss" : "misses"} and ${mine ? "the other team" : "your team"} can steal ${points(board)}`;
  return r.outcome === "timeout" ? say("Out of time!", joined("That’s a miss", ahead), "miss") : say("Miss", joined(quote(r.text), ahead), "miss");
};

const swingResultSaid = (game: GameNow, board: BoardView): Said => {
  const r = board.swingResult;
  if (!r) return say("");
  const stealing = r.team === game.me?.team;
  if (r.outcome === "hit") return say("Stolen!", stealing ? `Your team gets ${loot(board)}` : `The other team takes ${loot(board, "your ")}`, r.team);
  return say(stealing ? "Missed!" : "Safe!", `${stealing ? "The other team" : "Your team"} keeps ${loot(board)}`, board.holder ?? "plain");
};

const revealSaid = (game: GameNow, board: BoardView): Said => {
  const { paid, swingResult, turnResult } = board;
  if (!paid) return say("");
  const stolen = swingResult?.outcome === "hit";
  const why = stolen ? quote(swingResult.label) : turnResult?.cleared ? "Every answer found" : "";
  if (paid.points <= 0) return say("No points", why);
  return say(`${sideOf(game, paid.team)} ${stolen ? "stole" : "keeps"} ${paid.points} points`, why, paid.team);
};

/** Who is still to answer, by name while they fit. */
const waitingFor = (names: string[]): string => {
  if (names.length === 0) return "";
  const [first, second, ...more] = names;
  if (more.length) return `Waiting for ${first}, ${second} and ${plural(more.length, "other")}`;
  return `Waiting for ${second ? `${first} and ${second}` : first}`;
};

/** What Closing Time is, said across the whole screen before its first question. */
export const closingRules = (): string =>
  `${RULES.closingQuestions} last questions. Everyone answers. ${timesWords(RULES.closingMultiplier)}.`;

const closingSaid = (game: GameNow, closing: ClosingView): Said => {
  const { me, view } = game;
  if (me?.canSubmit) return say("Everybody answers. Best one counts.");
  const late = view.seats.filter((s) => s.here && s.id !== me?.seatId && !closing.answered.includes(s.id)).map((s) => nameOf(game, s.id));
  return say("Locked in", joined(me?.myAnswer ? quote(me.myAnswer) : "", waitingFor(late)), "accent");
};

const closingRevealSaid = (game: GameNow, closing: ClosingView): Said => {
  const mine = closing.result?.judged.find((j) => j.seatId === game.me?.seatId);
  if (!mine) return say("");
  return say(`You: ${mine.label ?? quote(mine.text)}`, mine.label ? plural(mine.points * RULES.closingMultiplier, "point") : "Not on this one", mine.label ? "accent" : "plain");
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
  // A phone never names a team (D143).
  return { title: won ? "Your team wins" : "The other team wins", sub: result?.reason === "forfeit" ? left : played, tone: winner };
};

/** This player was there at the end, on a side that won, and a round was played: what the points call a win. */
export const wonBy = ({ view, me }: GameNow): boolean =>
  Boolean(me && view.boardsFinished > 0 && view.result?.winners.includes(me.team) && view.seats.some((s) => s.id === me.seatId && s.here));

/** “Check my phone”, Dre. Null when nobody found anything. */
export const bestAnswerWords = (game: GameNow): { answer: string; who: string } | null => {
  const { best } = game.view;
  return best ? { answer: quote(best.label), who: nameOf(game, best.seatId) } : null;
};

const leadSaid = (game: GameNow): string => {
  const mine = game.me?.team ?? "regulars";
  const by = game.view.scores[mine] - game.view.scores[otherSide(mine)];
  return by === 0 ? "The score is tied" : `${by > 0 ? "Your team" : "The other team"} leads by ${Math.abs(by)}`;
};

const afterRound = (board: BoardView): string =>
  board.number >= RULES.boardsPerGame ? "Closing Time in" : board.number === RULES.halftimeAfterBoard ? "Halftime in" : "Next round in";

const AWAY = "Waiting for the other team to come back";

/**
 * Every seat of the other team has gone quiet and it is theirs that is being waited for, so say that rather than look
 * stuck. Never over this player's own turn to answer.
 */
export const waitingOnAway = ({ view, me }: GameNow): boolean => {
  if (!me || me.canSubmit) return false;
  const theirs = view.seats.filter((s) => s.team !== me.team);
  if (!theirs.length || theirs.some((s) => s.here)) return false;
  const { phase, board, closing } = view;
  if (phase === "turn" || phase === "swing") return teamOf(view, board?.activeSeatId ?? null) !== me.team;
  // At the Tip-Off both answer at once: theirs is the one waited for only once this player's side is in.
  if (phase === "tip_off") return board !== null && board.answered.includes(me.team);
  return phase === "closing" && closing !== null && view.seats.every((s) => s.team !== me.team || !s.here || closing.answered.includes(s.id));
};

const boardWords = (game: GameNow, board: BoardView): Words => {
  const { phase } = game.view;
  const round = joined(`Round ${board.number} of ${board.of}`, timesWords(board.multiplier));
  const base = { question: board.question, eyebrow: round };
  const potWords = `Pot ${board.pot}${board.multiplier > 1 ? ` ×${board.multiplier}` : ""}`;
  switch (phase) {
    case "board_intro":
      return { ...base, stake: "", ...introSaid(game, board) };
    case "tip_off":
      return { ...base, eyebrow: `Tip-Off · ${pair(game, board)}`, stake: "", ...tipOffSaid(game, board) };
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
      return { ...base, stake: "", ...revealSaid(game, board), foot: { lead: leadSaid(game), next: afterRound(board) } };
    case "judging": {
      const ask = askedBy(game.view);
      const eyebrow = ask === "tip_off" ? "Tip-Off" : ask === "swing" ? joined("Steal", timesWords(board.multiplier)) : round;
      return { ...base, eyebrow, stake: ask === "tip_off" ? "" : potWords, ...judgingSaid(game) };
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
    stake: "",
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
  const words = closing ? closingWords(game, closing) : board ? boardWords(game, board) : null;
  return words && waitingOnAway(game) ? { ...words, headline: AWAY, sub: "", tone: "plain", tint: undefined } : words;
};

/** "Double points" for a round worth more than one; "" for the others. */
export const multiplierWords = (times: number): string => timesWords(times);

/** The two who answer the Tip-Off, this player's team first. Empty outside the Tip-Off. */
export const openerCards = ({ view, people, me }: GameNow): OpenerCard[] => {
  const { board, closing, phase } = view;
  if (!board || closing || !(phase === "board_intro" || phase === "tip_off" || (phase === "judging" && askedBy(view) === "tip_off"))) return [];
  const order = me?.team === "walk_ins" ? [...TEAM_IDS].reverse() : TEAM_IDS;
  return order.map((team) => ({ team, who: nameOf({ view, people, me }, board.openers[team]), locked: board.answered.includes(team) }));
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
  // From the third miss on it's the team that may steal.
  const thief = leaning(view);
  if (thief) return [thief];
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
  return groups.map((g, i) => ({ key: String(g.rank), label: g.label, points: g.points, latest: i === groups.length - 1, found: view.closing !== null || g.by !== null }));
};

export const stageLabel = (groups: StageGroup[]): string =>
  `On stage: ${groups.map((g) => `${g.label}, ${g.points}`).join("; ") || "nobody yet"}`;

const tipOffCard = (game: GameNow, board: BoardView, team: TeamId, judged: ViewJudged | undefined): DuoCard => ({
  key: team,
  team,
  who: nameOf(game, judged?.seatId ?? board.openers[team]),
  answer: judged ? judged.label ?? judged.text ?? "—" : "No answer",
  result: judged?.label ? plural(judged.points, "point") : "Miss",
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
        key: team, team, who: b ? nameOf(game, b.seatId) : teamNameOf(game.view, team), answer: b?.label ?? "No match",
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
  // "You missed! Now the other team…": a line that ends itself needs no full stop.
  // The cards name them on screen.
  const openers = openerCards(game).map((c) => c.who).join(" vs. ");
  return [question, openers, duo, words.headline, words.sub, words.foot?.lead].filter(Boolean).join(". ").replace(/([!?…])\. /g, "$1 ");
};

const scoreLine = (view: PublicView): string => TEAM_IDS.map((team) => `${teamNameOf(view, team)} ${view.scores[team]}`).join(", ");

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
