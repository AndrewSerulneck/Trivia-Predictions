// What the bar's TV draws after the rounds: halftime, Closing Time and the end of a game, and how each moment of them
// plays (docs/crowd-sourced-tv-display-plan.md Phase 5). Pure, and worked out from the newest view alone, like the
// round's (`venueScreenCrowdSourcedRound.ts`): a `...Shot` is the screen as the game stands, a `...Play` how it gets there.

import { CROWD_SOURCED_RULES as RULES, CROWD_SOURCED_TEAMS, CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import { otherSide } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, TvView } from "@/lib/crowdSourced/view";
import type { TvPlay, TvStep } from "@/lib/venueScreenCrowdSourcedRound";

const teamName = (team: TeamId): string => CROWD_SOURCED_TEAMS[team].name;

/** Who is still in the game for a side, in the order they joined. */
export const tvRoster = (view: PublicView, team: TeamId): string[] =>
  view.seats.filter((s) => s.team === team && !s.left).map((s) => s.id);

// ---------------------------------------------------------------------------------------------------------------------
// Halftime

export interface TvHalftimeShot {
  scores: Record<TeamId, number>;
  /** Where the tug bar's knot sits: 1 = all the way the Regulars' way. */
  knot: number;
  rosters: boolean;
  left: string | null;
}

export const halftimeShot = (view: TvView): TvHalftimeShot | null => {
  if (view.phase !== "halftime") return null;
  const { regulars, walk_ins } = view.scores;
  const togo = view.board ? view.board.of - view.board.number : RULES.boardsPerGame - RULES.halftimeAfterBoard;
  return {
    scores: { ...view.scores },
    knot: regulars + walk_ins > 0 ? regulars / (regulars + walk_ins) : 0.5,
    rosters: true,
    left: `${togo} ${togo === 1 ? "round" : "rounds"} to go, then Closing Time`,
  };
};

/** The knot swings both ways and settles toward the leader. */
export const halftimePlay = (view: TvView): TvPlay<TvHalftimeShot> | null => {
  const shot = halftimeShot(view);
  if (!shot) return null;
  const { knot, left } = shot;
  const swing = [knot + 0.05, knot - 0.025, knot + 0.01, knot].map((to, i) => ({ at: 300 + i * 400, patch: { knot: to } }));
  return {
    lengthMs: 2_200,
    steps: [
      { at: 0, patch: { knot: 0.5, rosters: false, left: null } },
      ...swing.slice(0, 3),
      { at: 1_300, patch: { rosters: true } },
      swing[3],
      { at: 1_700, patch: { left } },
    ],
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// Closing Time

export interface TvSignShot {
  flicker: boolean;
}

export const signShot = (view: TvView): TvSignShot | null => (view.phase === "closing_intro" ? { flicker: false } : null);

/** The neon sign stutters on. */
export const signPlay = (view: TvView): TvPlay<TvSignShot> | null =>
  signShot(view) ? { lengthMs: 1_500, steps: [{ at: 0, patch: { flicker: true } }] } : null;

export interface TvAskShot {
  /** False only while the question is still on its way in. */
  question: boolean;
  /** One per player still in: lit once they've answered, never what (D5). */
  lamps: Record<TeamId, { seatId: string; on: boolean; here: boolean }[]>;
  checking: boolean;
}

/** `closing`, and the wait for the judge after it. */
export const askShot = (view: TvView): TvAskShot | null => {
  const closing = view.closing;
  if (!closing || (view.phase !== "closing" && view.phase !== "judging")) return null;
  const answered = new Set(closing.answered);
  const lamps = (team: TeamId) =>
    view.seats.filter((s) => s.team === team && !s.left).map((s) => ({ seatId: s.id, on: answered.has(s.id), here: s.here }));
  return { question: true, lamps: { regulars: lamps("regulars"), walk_ins: lamps("walk_ins") }, checking: view.phase === "judging" };
};

export const askPlay = (view: TvView): TvPlay<TvAskShot> | null =>
  view.phase === "closing" && view.closing
    ? { lengthMs: 500, steps: [{ at: 0, patch: { question: false } }, { at: 60, patch: { question: true } }] }
    : null;

export interface TvAnswerRow {
  seatId: string;
  /** Null draws a dash (an unsafe or unchecked answer). */
  text: string | null;
  /** Its share of the crowd; 0 is a miss. */
  points: number;
  /** This team's answer that counts. */
  best: boolean;
}

export interface TvRevealShot {
  columns: Record<TeamId, TvAnswerRow[]>;
  /** How many rows of each column are showing. */
  shown: number;
  dimmed: boolean;
  lifted: boolean;
  /** The doubled points on their way to the score. */
  chips: Partial<Record<TeamId, number>> | null;
  scores: Record<TeamId, number>;
}

export const revealShot = (view: TvView): TvRevealShot | null => {
  const result = view.closing?.result;
  if (view.phase !== "closing_reveal" || !result) return null;
  const column = (team: TeamId): TvAnswerRow[] => {
    const best = result.best[team];
    // The engine counts the first of two equal answers, so mark only one row.
    const mine = result.judged.filter((j) => j.team === team);
    const top = best ? mine.findIndex((j) => j.seatId === best.seatId && j.label === best.label) : -1;
    return mine.map((j, i) => ({ seatId: j.seatId, text: j.label ?? j.text, points: j.label === null ? 0 : j.points, best: i === top }));
  };
  const columns = { regulars: column("regulars"), walk_ins: column("walk_ins") };
  return {
    columns,
    shown: Math.max(columns.regulars.length, columns.walk_ins.length),
    dimmed: true,
    lifted: true,
    chips: null,
    scores: { ...view.scores },
  };
};

const ROW_EVERY = 350;

/** The answers come in, each team's best lifts, and its doubled points fly into the score. */
export const revealPlay = (view: TvView): TvPlay<TvRevealShot> | null => {
  const shot = revealShot(view);
  const best = view.closing?.result?.best;
  if (!shot || !best || shot.shown === 0) return null;
  const chips: Partial<Record<TeamId, number>> = {};
  const before = { ...shot.scores };
  for (const team of TEAM_IDS) {
    const points = best[team]?.points ?? 0;
    if (points <= 0) continue;
    chips[team] = points;
    before[team] -= points;
  }
  const rows: TvStep<TvRevealShot>[] = Array.from({ length: shot.shown }, (_, i) => ({ at: 200 + i * ROW_EVERY, patch: { shown: i + 1 } }));
  const done = 200 + shot.shown * ROW_EVERY;
  return {
    lengthMs: done + 2_700,
    steps: [
      { at: 0, patch: { shown: 0, dimmed: false, lifted: false, scores: before } },
      ...rows,
      { at: done + 300, patch: { dimmed: true } },
      { at: done + 700, patch: { lifted: true } },
      { at: done + 1_500, patch: { chips } },
      { at: done + 2_400, patch: { chips: null, scores: shot.scores } },
    ],
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// The end

export interface TvEndShot {
  title: string;
  /** The side that won, or null for a tie. */
  winner: TeamId | null;
  /** Set on a forfeit: who walked. */
  gone: string | null;
  score: string;
  /** Everyone on the winning side; both sides on a tie. */
  roll: string[];
  mvp: { seatIds: string[]; points: number } | null;
  best: PublicView["best"];
  /** The play's stages. All true once settled. */
  flood: boolean;
  headline: boolean;
  confetti: boolean;
  rolled: number;
  cards: number;
}

export const endShot = (view: TvView): TvEndShot | null => {
  if (view.phase !== "complete" || !view.result) return null;
  const winner = view.result.winners.length === 1 ? view.result.winners[0] : null;
  const forfeit = winner !== null && view.result.reason === "forfeit";
  const roll = winner ? tvRoster(view, winner) : TEAM_IDS.flatMap((t) => tvRoster(view, t));
  const [first, second] = winner ? [winner, otherSide(winner)] : TEAM_IDS;
  return {
    title: winner ? `${teamName(winner)} win` : "Both teams win",
    winner,
    gone: forfeit ? `The ${teamName(otherSide(winner))} left` : null,
    score: `${view.scores[first]} – ${view.scores[second]}`,
    roll,
    mvp: forfeit ? null : view.mvp,
    best: forfeit ? null : view.best,
    flood: true,
    headline: true,
    confetti: !forfeit,
    rolled: roll.length,
    cards: 2,
  };
};

export const endPlay = (view: TvView): TvPlay<TvEndShot> | null => {
  const shot = endShot(view);
  if (!shot) return null;
  if (shot.gone) {
    return { lengthMs: 1_300, steps: [{ at: 0, patch: { headline: false } }, { at: 700, patch: { headline: true } }] };
  }
  const names: TvStep<TvEndShot>[] = shot.roll.map((_, i) => ({ at: 1_300 + i * 150, patch: { rolled: i + 1 } }));
  const cardsAt = 1_300 + shot.roll.length * 150 + 200;
  return {
    lengthMs: cardsAt + 800,
    steps: [
      { at: 0, patch: { flood: false, headline: false, confetti: false, rolled: 0, cards: 0 } },
      { at: 60, patch: { flood: true } },
      { at: 700, patch: { headline: true } },
      { at: 1_200, patch: { confetti: true } },
      ...names,
      { at: cardsAt, patch: { cards: 1 } },
      { at: cardsAt + 250, patch: { cards: 2 } },
    ],
  };
};

/** The winner has the screen for `TV.celebrateMs`; then the room is asked to run it back. */
export const tvRunItBack = (view: PublicView, updatedAt: number, nowMs: number, serverNowMs: number): boolean =>
  view.phase === "complete" && serverNowMs + Math.max(0, nowMs - updatedAt) - view.phaseStartedAt >= TV.celebrateMs;

export interface TvRematchShot {
  scores: Record<TeamId, number>;
  in: boolean;
}

export const rematchShot = (view: TvView): TvRematchShot | null =>
  view.phase === "complete" ? { scores: { ...view.scores }, in: true } : null;

export const rematchPlay = (view: TvView): TvPlay<TvRematchShot> | null =>
  rematchShot(view) ? { lengthMs: 600, steps: [{ at: 0, patch: { in: false } }, { at: 60, patch: { in: true } }] } : null;
