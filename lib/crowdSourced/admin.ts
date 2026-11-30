// What the admin panel and its server half agree on (docs/crowd-sourced-plan.md Phase 11). Types only: the panel shows
// hidden answers, so everything here reaches a browser through /api/admin/crowd-sourced and nowhere else.

export interface AdminVerdict {
  boardId: string;
  boardHash: string;
  textHash: string;
  question: string;
  /** What was typed, lower case. */
  text: string;
  /** Null: it didn't count. */
  answerId: string | null;
  /** A person decided it, not the AI. */
  corrected: boolean;
  at: string;
}

export interface CrowdSourcedAdminOverview {
  enabled: boolean;
  rehearsal: boolean;
  aiOff: boolean;
  boards: number;
  live: number;
  week: number;
  spentTodayMicros: number;
  capMicros: number;
  /** Newest first. Only ones that still decide something: a changed question's old verdicts are never read again. */
  verdicts: AdminVerdict[];
  /** The answers a verdict can be changed to, by board. */
  answers: Record<string, { id: string; label: string }[]>;
}
