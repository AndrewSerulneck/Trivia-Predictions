import type { TrancheProgress } from "@/lib/crowdSourced/survey/progress";

// What the survey status script and the questions admin agree on (docs/crowd-sourced-plan.md §13, S4). Types only.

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
}

export interface SurveyRoundsReady {
  standard: number;
  spicy: number;
  /** Rounds a game needs to go live (LAUNCH_BOARDS). */
  needed: number;
}

// ── The questions' admin (docs/crowd-survey-question-admin-plan.md Phase 3, D110–D115) ───────────────────────────────
// Through /api/admin/crowd-survey/questions only.

/** A question as the admin sees and edits it. */
export interface SurveyAdminQuestion {
  id: string;
  question: string;
  topic: string;
  style: "standard" | "spicy";
  tranche: number;
  /** On (asked) or off (D112). */
  ask: boolean;
  /** Typed answers, skips left out: what a delete removes, and the count it checks (D111, D112). */
  answers: number;
  /** People who count toward the question's target (crowd_survey_progress). */
  people: number;
  /** Also a round in the game (an active crowd_sourced_boards row with this id), which a delete leaves alone (D112). */
  inGame: boolean;
}

export interface SurveyQuestionList {
  questions: SurveyAdminQuestion[];
  /** Questions matching the filter, on every page. */
  total: number;
  page: number;
  pageSize: number;
  /** Every topic and tranche in use, for the pickers. */
  topics: string[];
  tranches: number[];
}

/** What add and edit take; ids are never typed (D115). */
export interface SurveyQuestionFields {
  question: string;
  topic: string;
  style: "standard" | "spicy";
  tranche: number;
}

/** A saved add or edit, with other questions that look like the same one (a warning, never a block). */
export interface SurveyQuestionSaved {
  id: string;
  similar: { id: string; question: string }[];
}

export interface SurveyQuestionDeleted {
  id: string;
  answers: number;
  people: number;
}
