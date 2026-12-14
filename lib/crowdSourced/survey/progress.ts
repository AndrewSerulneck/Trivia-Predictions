import { type SurveyCounts, openTranches, trancheStates } from "@/lib/crowdSourced/survey/pick";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";

// How far each tranche is and when it should fill (docs/crowd-sourced-plan.md §13, S4; D100). Pure.

/** The pace is the last week's answers, or the days there have been, if fewer. */
export const PACE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type TrancheStatus = "full" | "open" | "waiting";

export interface TrancheProgress {
  tranche: number;
  questions: number;
  answers: number;
  target: number;
  /** 0 to 1. */
  fill: number;
  status: TrancheStatus;
  /** When it should be full at this pace. Null: full already, or nothing to go by. */
  fillsAtMs: number | null;
}

export interface Pace {
  /** Answers in the last PACE_DAYS. */
  recent: number;
  /** When the first person arrived. */
  firstAtMs: number | null;
  nowMs: number;
}

export const answersPerDay = ({ recent, firstAtMs, nowMs }: Pace): number => {
  if (firstAtMs === null) return 0;
  const days = Math.min(PACE_DAYS, Math.max(1, (nowMs - firstAtMs) / DAY_MS));
  return recent / days;
};

/** Tranches fill one after another, so a later one's date counts everything still missing before it. */
export const trancheProgress = (questions: readonly SurveyQuestion[], counts: SurveyCounts, pace: Pace): TrancheProgress[] => {
  const open = new Set(openTranches(questions, counts));
  const perDay = answersPerDay(pace);
  let missing = 0;
  return trancheStates(questions, counts).map((state) => {
    const target = state.questions * RULES.peopleTarget;
    missing += target - state.answers;
    return {
      tranche: state.tranche,
      questions: state.questions,
      answers: state.answers,
      target,
      fill: state.fill,
      status: state.full ? "full" : open.has(state.tranche) ? "open" : "waiting",
      fillsAtMs: state.full || perDay <= 0 ? null : pace.nowMs + (missing / perDay) * DAY_MS,
    };
  });
};

/** A full tranche's rounds count as added once at least half its questions are in the game with a full count. */
export const roundsAdded = (questionsInTranche: number, inGame: number): boolean => inGame * 2 >= questionsInTranche;
