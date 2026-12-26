export type SeasonalTag = { id: string; name: string; date: string };
export type VarietySlot = { category: string; areaId: string | null; area: string | null; era: string | null; count: number; deficit: number; event?: SeasonalTag };
export type VarietyCell = { areaId: string; era: string; count: number; lastWritten: string | null };
export type VarietyArea = { id: string; category: string; name: string; eras: string[]; active: boolean };
export type SubjectStat = { subjectKey: string; subject: string; categories: string[]; count: number; lastWritten: string | null };
export const ASK: Readonly<{ regular: number; currentEvents: number }>;
export const DELIVER: Readonly<{ regular: number; currentEvents: number }>;
export const LIVE_ROUND: number;
export const LIVE_ASK: number;
export const LIVE_PROMPT_MAX: number;
export const LIVE_MAX_ASK: number;
export const LIVE_CE_ASK: number;
export const LIVE_DAILY_REVIEW: number;
export const LIVE_KEEP_RATE: Readonly<{ fallback: number; min: number; max: number }>;
export const LIVE_DELIVER: Readonly<{ regular: number; currentEvents: number }>;
export const LIVE_MAX_WEIGHT: number;
export type LastWritten = ReadonlyMap<string, string> | Readonly<Record<string, string>> | null;
/** CR-B.4: per category a month's questions (floor, pace) and the fewest months any active venue has left. */
export type LivePace = {
  floors: Readonly<Record<string, number>>;
  paces: Readonly<Record<string, number>>;
  soonest?: Readonly<Record<string, number | null>>;
  keepRate?: number | null;
};
export function liveKeepRate(rate: unknown): number;
export function liveAskPlan(input: {
  categories: readonly string[];
  pace: LivePace | null;
  weights?: Readonly<Record<string, number>> | null;
  lastWritten?: LastWritten;
  today?: Date;
  max?: number;
}): { total: number; byCategory: Record<string, number>; order: string[] } | null;
export function orderLiveCategories(categories: readonly string[], weights?: Readonly<Record<string, number>> | null, lastWritten?: LastWritten, today?: Date): string[];
export function pickLiveCategory(categories: readonly string[], weights?: Readonly<Record<string, number>> | null, lastWritten?: LastWritten, today?: Date): string;
export function nightPlan(game: string, categories: readonly string[], today?: Date, weights?: Readonly<Record<string, number>> | null, lastWritten?: LastWritten, pace?: LivePace | null): {
  categories: string[];
  ask: { regular: number; currentEvents: number; byCategory?: Record<string, number> };
  deliver: Readonly<{ regular: number; currentEvents: number }>;
  deliverTotal: number;
};
export const STAR_CAP: number;
export const GAP_DAYS: number;
export function chooseSlots(input: {
  areas?: VarietyArea[];
  cells?: VarietyCell[];
  categories: string[];
  today?: Date;
  ask?: { regular: number; currentEvents: number; byCategory?: Readonly<Record<string, number>> };
  seasonal?: { id: string; name: string; date: string; category: string; area: string } | null;
}): { regular: VarietySlot[]; currentEvents: VarietySlot[]; modern: { required: number; actual: number }; seasonal: SeasonalTag | null };
export function checkStarCap(
  candidates: { subjectKey?: string | null }[],
  stats: Map<string, { count: number; lastWritten: string | null }>,
  now?: Date,
  options?: { cap?: number; gapDays?: number },
): ({ ok: true } | { ok: false; reason: "star-cap"; detail: string })[];
export const AVOID_LIMIT: number;
/** Rows of question_writer_memory (docs/question-topic-stop-plan.md). */
export type MemorySubject = { subject: string; category: string; date: string | null };
export function withWaiting(cells: VarietyCell[], waiting: readonly { areaId: string | null; era: string | null; date: string | null }[]): VarietyCell[];
export function avoidList(subjects: SubjectStat[], category: string, now?: Date, options?: {
  cap?: number;
  gapDays?: number;
  limit?: number;
  memory?: { rejected?: readonly MemorySubject[]; waiting?: readonly MemorySubject[]; tried?: readonly MemorySubject[] } | null;
  onCut?: ((dropped: number) => void) | null;
}): string[];
export function cellsFor(category: string, areas: VarietyArea[], stats: Map<string, VarietyCell>, today: Date): (VarietySlot & { lastWritten: string | null })[];
