// What the bar's TV draws of a Crowd Sourced round, and how each moment of it plays
// (docs/crowd-sourced-tv-display-plan.md Phase 4). Pure. `tvShot` is the picture as the game stands; `tvPlay` is how the
// picture gets there: the picture just before the moment, then timed changes to it. Both are worked out from the newest
// view alone, so a poll that skipped a phase still plays the right thing.

import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { askedBy, otherSide, teamOf } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, TvView, ViewGuess, ViewTurnResult } from "@/lib/crowdSourced/view";
import { teamNameOf } from "@/lib/crowdSourced/words";

type Board = NonNullable<PublicView["board"]>;

/** One answer's place on the stage, most popular first. Null while hidden. `by` null: nobody found it. */
export type TvSlot = { label: string; points: number; by: TeamId | null } | null;

export interface TvRow {
  key: string;
  team: TeamId;
  outcome: "hit" | "miss" | "timeout";
  /** Null draws a dash (an unsafe or unchecked answer), or "Out of time" for a timeout. */
  text: string | null;
  points: number;
}

export interface TvGuessCard {
  id: string;
  team: TeamId;
  seatId: string;
  text: string | null;
  tag: string | null;
  to: { kind: "slot"; slot: number } | { kind: "rail"; team: TeamId } | { kind: "fade" };
  flying: boolean;
}

export interface TvTipOffCard {
  team: TeamId;
  seatId: string;
  locked: boolean;
  turned: boolean;
  answer: string;
  result: string;
  hit: boolean;
  /** Null until the winner is told. */
  won: boolean | null;
}

export interface TvShot {
  slots: TvSlot[];
  /** How many spotlights are on, from the left. */
  lit: number;
  rows: TvRow[];
  /** As it is at stake: times the round's multiplier, nothing once paid. */
  pot: number;
  misses: number;
  scores: Record<TeamId, number>;
  up: TeamId[];
  dim: TeamId | null;
  lean: TeamId | null;
  activeSeatId: string | null;
  banner: { team: TeamId; text: string } | null;
  note: string | null;
  tipOff: { cards: TvTipOffCard[]; line: string | null } | null;
  card: TvGuessCard | null;
  chip: { id: string; slot: number; text: string } | null;
  pour: { id: string; team: TeamId } | null;
  shrugId: string | null;
  flare: boolean;
  countdown: number | null;
  question: "hidden" | "in" | "slam";
}

export interface TvStep<S = TvShot> {
  at: number;
  patch: Partial<S>;
}

/** How a screen's picture gets to where it stands: the round's (`S` = TvShot) or a later screen's. */
export interface TvPlay<S = TvShot> {
  lengthMs: number;
  /** The first is at 0: the picture before the moment. Later ones add to it, and the last one stays. */
  steps: TvStep<S>[];
}

/** The last `outcome: "repeat"` guesses cost nothing and leave no line on a rail. */
const rowsOf = (log: ViewGuess[]): TvRow[] =>
  log.flatMap((g, i): TvRow[] =>
    g.outcome === "repeat"
      ? []
      : [{ key: `${i}`, team: g.team, outcome: g.outcome, text: g.outcome === "hit" ? g.label ?? g.text : g.text, points: g.points }],
  );

const slotsOf = (board: Board): TvSlot[] => board.answers.map((a) => (a.shown ? { label: a.shown.label, points: a.shown.points, by: a.shown.by } : null));

const slotOfLabel = (board: Board, label: string | null): number => board.answers.findIndex((a) => label !== null && a.shown?.label === label);

const without = (slots: TvSlot[], hidden: ReadonlySet<number>): TvSlot[] => slots.map((s, i) => (hidden.has(i) ? null : s));

const stake = (board: Board): number => board.pot * board.multiplier;

const swingBanner = (view: PublicView, team: TeamId, pot: number): TvShot["banner"] => ({
  team,
  text: `${teamNameOf(view, team)}: one answer steals ${pot > 0 ? `all ${pot} points` : "the points"}`,
});

/** The count-down to the Steal (D135), from the first miss; the third is the hand-over. */
const stealAheadBanner = (view: PublicView, board: Board): TvShot["banner"] => {
  if (!board.holder || board.misses === 0 || board.paid) return null;
  const team = otherSide(board.holder);
  const left = RULES.missesPerBoard - board.misses;
  const pot = stake(board);
  if (left <= 0) return { team, text: `Steal! ${teamNameOf(view, team)} can steal ${pot > 0 ? `all ${pot} points` : "the points"}` };
  return { team, text: `${left} more ${left === 1 ? "miss" : "misses"} and ${teamNameOf(view, team)} can steal ${pot > 0 ? `${pot} points` : "the points"}` };
};

const asksSwing = (view: PublicView): boolean => view.phase === "swing" || (view.phase === "judging" && askedBy(view) === "swing");

/** The team that has the Swing now, or has just missed for the third time. */
const swingingTeam = (view: PublicView): TeamId | null => {
  const board = view.board;
  if (!board?.holder) return null;
  const thirdMiss = view.phase === "turn_result" && board.misses >= RULES.missesPerBoard && !board.paid;
  return asksSwing(view) || thirdMiss ? otherSide(board.holder) : null;
};

const upTeams = (view: PublicView): TeamId[] => {
  const board = view.board;
  if (!board) return [];
  if (view.phase === "board_intro" || view.phase === "tip_off") return [];
  if (view.phase === "tip_off_reveal") return board.tipOffResult?.winner ? [board.tipOffResult.winner] : [];
  if (view.phase === "swing_result") return board.swingResult ? [board.swingResult.team] : [];
  if (board.paid) return [board.paid.team];
  const team = swingingTeam(view) ?? teamOf(view, board.activeSeatId) ?? board.holder;
  return team ? [team] : [];
};

const ACTIVE_PHASES: ReadonlySet<PublicView["phase"]> = new Set(["turn", "swing", "judging", "turn_result", "swing_result"]);

const bannerOf = (view: PublicView): TvShot["banner"] => {
  const board = view.board;
  if (!board) return null;
  const swinging = swingingTeam(view);
  if (swinging && asksSwing(view)) return swingBanner(view, swinging, stake(board));
  if (view.phase === "swing_result" && board.swingResult && board.paid) {
    const { team, points } = board.paid;
    if (points <= 0) return null;
    const text = board.swingResult.outcome === "hit" ? `Stolen! ${points} points to ${teamNameOf(view, team)}` : `Safe! ${points} points stay with ${teamNameOf(view, team)}`;
    return { team, text };
  }
  if (view.phase === "turn_result" && board.turnResult?.cleared && board.paid) return { team: board.paid.team, text: "All found" };
  if (view.phase === "board_reveal" && board.paid && board.paid.points > 0) {
    const { team, points } = board.paid;
    const text = board.swingResult?.outcome === "hit" ? `${teamNameOf(view, team)} stole ${points} points` : `${points} points stay with ${teamNameOf(view, team)}`;
    return { team, text };
  }
  const onTurn = view.phase === "turn" || view.phase === "turn_result" || (view.phase === "judging" && askedBy(view) === "turn");
  return onTurn ? stealAheadBanner(view, board) : null;
};

const noteOf = (view: PublicView): string | null => {
  if (view.phase === "judging" && askedBy(view) !== "closing") return "Checking…";
  return view.board?.retry === "unavailable" ? "Couldn’t check that" : null;
};

const tipOffLine = (view: PublicView, board: Board): string => {
  const winner = board.tipOffResult?.winner;
  if (winner) return `This round: ${teamNameOf(view, winner)}`;
  return board.pair < RULES.tipOffPairs ? "Two more players try" : "No match";
};

const tipOffOf = (view: PublicView): TvShot["tipOff"] => {
  const board = view.board;
  if (!board) return null;
  const asking = view.phase === "tip_off" || (view.phase === "judging" && askedBy(view) === "tip_off");
  if (asking) {
    const cards = TEAM_IDS.map(
      (team): TvTipOffCard => ({
        team, seatId: board.openers[team], locked: board.answered.includes(team), turned: false, answer: "", result: "", hit: false, won: null,
      }),
    );
    return { cards, line: null };
  }
  const result = board.tipOffResult;
  if (view.phase !== "tip_off_reveal" || !result) return null;
  const cards = TEAM_IDS.map((team): TvTipOffCard => {
    const judged = result.judged.find((j) => j.team === team);
    return {
      team,
      seatId: judged?.seatId ?? board.openers[team],
      locked: judged !== undefined,
      turned: true,
      answer: judged ? judged.label ?? judged.text ?? "—" : "No answer",
      result: judged?.label ? `${judged.points}` : "Miss",
      hit: Boolean(judged?.label),
      won: result.winner ? result.winner === team : null,
    };
  });
  return { cards, line: tipOffLine(view, board) };
};

/** The round as it stands. Null outside one (a lobby, halftime, Closing Time, the end). */
export const tvShot = (view: TvView): TvShot | null => {
  const board = view.board;
  if (!board || view.closing || view.phase === "halftime" || view.phase === "complete" || view.phase === "abandoned") return null;
  const swinging = swingingTeam(view);
  const answers = board.answers.length;
  return {
    slots: slotsOf(board),
    lit: answers,
    rows: rowsOf(view.log),
    pot: board.paid ? 0 : stake(board),
    misses: board.misses,
    scores: { ...view.scores },
    up: upTeams(view),
    dim: swinging ? otherSide(swinging) : null,
    lean: swinging,
    activeSeatId: ACTIVE_PHASES.has(view.phase) ? board.activeSeatId : null,
    banner: bannerOf(view),
    note: noteOf(view),
    tipOff: tipOffOf(view),
    card: null,
    chip: null,
    pour: null,
    shrugId: null,
    flare: false,
    countdown: null,
    question: "in",
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// Plays

const CARD_FLY_AT = 850;
/** When a guess card lands on the stage or its team's rail (the sound cue lands with it). */
export const CARD_DOWN_AT = 1_300;
const COUNT_STEP = 600;
const SPOT_STEP = 220;

const introPlay = (view: TvView, shot: TvShot): TvPlay => {
  const first = view.board?.number === 1;
  const at = first ? COUNT_STEP * 3 : 0;
  const spots = at + 1_300;
  const count: TvStep[] = first ? [1, 2].map((n) => ({ at: n * COUNT_STEP, patch: { countdown: 3 - n } })) : [];
  return {
    lengthMs: spots + shot.slots.length * SPOT_STEP + 300,
    steps: [
      { at: 0, patch: { countdown: first ? 3 : null, question: "hidden", lit: 0 } },
      ...count,
      { at, patch: { countdown: null, question: "slam" } },
      ...shot.slots.map((_, i) => ({ at: spots + i * SPOT_STEP, patch: { lit: i + 1 } })),
    ],
  };
};

/**
 * The two answers turn, one card rises and stays up with who plays the round, then whatever was found joins the stage.
 * The cards keep most of the phase: once they go, nothing on the TV says who won.
 */
const tipOffPlay = (view: TvView, shot: TvShot): TvPlay | null => {
  const board = view.board;
  if (!board?.tipOffResult || !shot.tipOff) return null;
  // The log's last two lines are this pair's: one a team, answered or not.
  const mine = view.log.slice(-2);
  const hits = mine.filter((g) => g.outcome === "hit");
  const found = new Set(hits.map((g) => slotOfLabel(board, g.label)).filter((i) => i >= 0));
  const added = [...found].reduce((sum, i) => sum + (shot.slots[i]?.points ?? 0), 0) * board.multiplier;
  const face = shot.tipOff.cards.map((c) => ({ ...c, turned: false, won: null }));
  const turned = shot.tipOff.cards.map((c) => ({ ...c, won: null }));
  return {
    lengthMs: 5_500,
    steps: [
      {
        at: 0,
        patch: {
          tipOff: { cards: face, line: null },
          slots: without(shot.slots, found),
          rows: rowsOf(view.log.slice(0, -2)),
          pot: Math.max(0, shot.pot - added),
          up: [],
        },
      },
      { at: 500, patch: { tipOff: { cards: turned, line: null } } },
      { at: 1_300, patch: { tipOff: shot.tipOff, up: shot.up } },
      { at: 4_300, patch: { tipOff: null } },
      { at: 4_600, patch: { slots: shot.slots, rows: shot.rows, pot: shot.pot } },
    ],
  };
};

/** The guess, then where it goes. `before` is the round without it; `after` the round as it stands. */
const guessSteps = (
  view: TvView,
  result: ViewTurnResult,
  entry: ViewGuess,
  shot: TvShot,
  landed: Partial<TvShot>,
): { before: Partial<TvShot>; steps: TvStep[]; doneAt: number; slot: number } => {
  const board = view.board as Board;
  const slot = result.outcome === "hit" ? slotOfLabel(board, result.label) : -1;
  const rows = shot.rows;
  const rowsBefore = rows.slice(0, -1);
  if (result.outcome === "timeout") {
    return { before: { rows: rowsBefore }, steps: [{ at: 150, patch: { rows, shrugId: view.moment, ...landed } }], doneAt: 600, slot };
  }
  const card: TvGuessCard = {
    id: view.moment,
    team: result.team,
    seatId: result.seatId,
    text: entry.text,
    tag: null,
    to: slot >= 0 ? { kind: "slot", slot } : { kind: "rail", team: result.team },
    flying: false,
  };
  const before: Partial<TvShot> = { card, rows: rowsBefore };
  if (slot < 0) {
    return {
      before,
      steps: [
        { at: CARD_FLY_AT, patch: { card: { ...card, flying: true }, shrugId: view.moment } },
        { at: CARD_DOWN_AT, patch: { card: null, rows, ...landed } },
      ],
      doneAt: CARD_DOWN_AT + 500,
      slot,
    };
  }
  const points = (shot.slots[slot]?.points ?? 0) * board.multiplier;
  before.slots = without(shot.slots, new Set([slot]));
  return {
    before,
    steps: [
      { at: CARD_FLY_AT, patch: { card: { ...card, flying: true } } },
      { at: CARD_DOWN_AT, patch: { card: null, slots: shot.slots } },
      { at: CARD_DOWN_AT + 700, patch: { chip: { id: view.moment, slot, text: `+${points}` } } },
      { at: CARD_DOWN_AT + 1_400, patch: { chip: null, rows, ...landed } },
    ],
    doneAt: CARD_DOWN_AT + 1_500,
    slot,
  };
};

/** The guess being played: the log's last line, when it is that player's. A game from before the log has none. */
const lastGuess = (view: TvView, result: { seatId: string }): ViewGuess | null => {
  const entry = view.log.at(-1);
  return entry && entry.seatId === result.seatId ? entry : null;
};

const turnPlay = (view: TvView, shot: TvShot): TvPlay | null => {
  const board = view.board;
  const result = board?.turnResult;
  if (!board || !result) return null;
  const entry = lastGuess(view, result);
  if (!entry) return null;
  const hit = result.outcome === "hit";
  const paid = board.paid;
  const missed = hit ? 0 : 1;
  const landed: Partial<TvShot> = { misses: shot.misses, pot: paid ? paid.points : shot.pot };
  const guess = guessSteps(view, result, entry, shot, landed);
  const found = guess.slot >= 0 ? (shot.slots[guess.slot]?.points ?? 0) * board.multiplier : 0;
  const scoresBefore = paid ? { ...shot.scores, [paid.team]: shot.scores[paid.team] - paid.points } : shot.scores;
  const first: Partial<TvShot> = {
    ...guess.before,
    misses: shot.misses - missed,
    pot: (paid ? paid.points : shot.pot) - found,
    scores: scoresBefore,
    up: [result.team],
    lean: null,
    dim: null,
    banner: null,
  };
  const steps: TvStep[] = [{ at: 0, patch: first }, ...guess.steps];
  let lengthMs = guess.doneAt;
  if (paid) {
    // Every answer found: the lights flare and the pot pays at once.
    steps.push(
      { at: lengthMs, patch: { flare: true, banner: shot.banner } },
      { at: lengthMs + 300, patch: { pour: { id: view.moment, team: paid.team } } },
      { at: lengthMs + 1_100, patch: { pour: null, flare: false, pot: 0, scores: shot.scores, up: shot.up } },
    );
    lengthMs += 1_100;
  } else if (shot.lean) {
    // The third miss: the light goes out first, then the stage gives way.
    steps.push({ at: lengthMs + 200, patch: { lean: shot.lean, dim: shot.dim, up: shot.up, banner: shot.banner } });
    lengthMs += 700;
  }
  return { lengthMs, steps };
};

const swingPlay = (view: TvView, shot: TvShot): TvPlay | null => {
  const board = view.board;
  const result = board?.swingResult;
  const paid = board?.paid;
  if (!board || !result || !paid) return null;
  const entry = lastGuess(view, result);
  if (!entry) return null;
  const hit = result.outcome === "hit";
  const scoresBefore = { ...shot.scores, [paid.team]: shot.scores[paid.team] - paid.points };
  const guess = guessSteps(view, result, entry, shot, {});
  const found = guess.slot >= 0 ? (shot.slots[guess.slot]?.points ?? 0) * board.multiplier : 0;
  const potBefore = paid.points - found;
  // The pot takes the Swing's own answer before anyone is paid.
  const steps: TvStep[] = guess.steps.map((s) =>
    s.patch.rows && hit ? { ...s, patch: { ...s.patch, pot: paid.points } } : s,
  );
  const told = guess.doneAt;
  return {
    lengthMs: told + 1_500,
    steps: [
      {
        at: 0,
        patch: {
          ...guess.before,
          pot: potBefore,
          scores: scoresBefore,
          up: [result.team],
          lean: result.team,
          dim: otherSide(result.team),
          banner: swingBanner(view, result.team, potBefore),
        },
      },
      ...steps,
      { at: told, patch: { banner: shot.banner, up: [paid.team] } },
      { at: told + 600, patch: { lean: null, dim: null, pour: paid.points > 0 ? { id: view.moment, team: paid.team } : null } },
      { at: told + 1_400, patch: { pour: null, pot: 0, scores: shot.scores } },
    ],
  };
};

/** The answers nobody found come out, least popular first. */
const revealPlay = (view: TvView, shot: TvShot): TvPlay | null => {
  const hidden = shot.slots.flatMap((s, i) => (s && s.by === null ? [i] : [])).reverse();
  if (hidden.length === 0) return null;
  const gap = Math.min(1_400, 4_200 / hidden.length);
  return {
    lengthMs: Math.round(500 + hidden.length * gap),
    steps: [
      { at: 0, patch: { slots: without(shot.slots, new Set(hidden)) } },
      ...hidden.map((_, n) => ({
        at: Math.round(500 + n * gap),
        patch: { slots: without(shot.slots, new Set(hidden.slice(n + 1))) },
      })),
    ],
  };
};

/** An answer already on the stage: it cost a retry, not a light. */
const repeatPlay = (view: TvView): TvPlay | null => {
  const entry = view.log.at(-1);
  if (view.board?.retry !== "duplicate" || entry?.outcome !== "repeat") return null;
  const card: TvGuessCard = {
    id: view.moment, team: entry.team, seatId: entry.seatId, text: entry.text, tag: "Already said", to: { kind: "fade" }, flying: false,
  };
  return {
    lengthMs: 1_900,
    steps: [
      { at: 0, patch: { card } },
      { at: 1_400, patch: { card: { ...card, flying: true } } },
      { at: 1_850, patch: { card: null } },
    ],
  };
};

/** Null when this moment has nothing to play: the picture just changes. */
export const tvPlay = (view: TvView): TvPlay | null => {
  const shot = tvShot(view);
  if (!shot) return null;
  switch (view.phase) {
    case "board_intro":
      return introPlay(view, shot);
    case "tip_off_reveal":
      return tipOffPlay(view, shot);
    case "turn_result":
      return turnPlay(view, shot);
    case "swing_result":
      return swingPlay(view, shot);
    case "board_reveal":
      return revealPlay(view, shot);
    case "turn":
    case "swing":
      return repeatPlay(view);
    default:
      return null;
  }
};

/** A play never runs closer than this to the end of its phase, and isn't started with less than this left. */
export const TV_PLAY_MARGIN_MS = 250;
export const TV_PLAY_LEAST_MS = 450;

/** The play, hurried to end before its phase does. Null: there's no time for it, so the picture just changes. */
export const fitTvPlay = <S>(play: TvPlay<S>, leftMs: number): TvPlay<S> | null => {
  const room = leftMs - TV_PLAY_MARGIN_MS;
  if (play.lengthMs <= room) return play;
  if (room < TV_PLAY_LEAST_MS) return null;
  const by = room / play.lengthMs;
  return { lengthMs: room, steps: play.steps.map((s) => ({ ...s, at: Math.round(s.at * by) })) };
};

/** Seconds left on the game's clock, counted on the TV between polls (D123). */
export const tvSecondsLeft = (view: PublicView, updatedAt: number, nowMs: number, serverNowMs: number): number => {
  if (view.deadlineAt === null) return 0;
  return Math.max(0, Math.ceil((view.deadlineAt - serverNowMs - Math.max(0, nowMs - updatedAt)) / 1000));
};

/** Every screen of a game takes the whole TV. A game called off draws nothing: the TV is about to look again. */
export const tvWholeScreen = (view: TvView): boolean => view.phase !== "abandoned";
