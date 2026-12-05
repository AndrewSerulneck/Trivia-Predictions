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
