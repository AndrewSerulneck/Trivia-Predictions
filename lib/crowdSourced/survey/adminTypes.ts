import type { TrancheProgress, TrancheStatus } from "@/lib/crowdSourced/survey/progress";

// What the survey's admin panel and its server half agree on (docs/crowd-sourced-plan.md §13, S4). Types only. It
// reaches a browser through /api/admin/crowd-survey and nowhere else.

export interface SurveySource {
  /** Null: arrived with no link tag. */
  source: string | null;
  ok: number;
  dropped: number;
}

export interface SurveyChain {
  /** The first person's share code. */
  code: string;
  source: string | null;
  /** Everyone they brought in, and those brought in, who still counts. */
  people: number;
  depth: number;
}

/** People who arrived in one whole hour (UTC), by whether they count now. */
export interface SurveyArrivalHour {
  /** The hour's start, ISO. */
  at: string;
  ok: number;
  dropped: number;
}

export interface SurveyTranche extends TrancheProgress {
  /** A full tranche whose rounds aren't in the game yet. */
  addRounds: boolean;
}

export interface SurveyOverview {
  enabled: boolean;
  people: number;
  dropped: number;
  weekAnswers: number;
  tranches: SurveyTranche[];
  sources: SurveySource[];
  /** People who count, by how many passes of the link brought them. */
  generations: { generation: number; people: number }[];
  chains: SurveyChain[];
  /** The last 48 hours' arrivals, oldest first; empty hours left out. */
  arrivals: SurveyArrivalHour[];
}

export interface SurveyQuestionProgress {
  id: string;
  question: string;
  spicy: boolean;
  people: number;
  status: TrancheStatus;
}

export interface SurveyRoundsReady {
  standard: number;
  spicy: number;
  /** Rounds a game needs to go live (LAUNCH_BOARDS). */
  needed: number;
}

export interface SurveyAnswerRow {
  answer: string;
  flagged: boolean;
  code: string;
  source: string | null;
  status: "ok" | "dropped";
  at: string;
}

export interface SurveyAnswerPage {
  total: number;
  pageSize: number;
  rows: SurveyAnswerRow[];
}

/** Drop or restore one person by their code, or everyone who came by one link tag. */
export type SurveyStatusChange = { status: "ok" | "dropped" } & ({ code: string } | { source: string | null });

/**
 * Drop or restore everyone who arrived in [from, to) (ISO times, at most 7 days), with one link tag (`source`, null = no
 * tag) or any (`anySource`). A preview counts and changes nothing.
 */
export interface SurveyWindowChange {
  status: "ok" | "dropped";
  from: string;
  to: string;
  anySource: boolean;
  source: string | null;
  preview: boolean;
}

/** Who arrived in the window, and how many changed (or would, in a preview). */
export interface SurveyWindowResult {
  matched: number;
  changed: number;
}
