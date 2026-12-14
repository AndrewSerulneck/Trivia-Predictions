import { seededRandom } from "@/lib/crowdSourced/random";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";

// Which questions one person gets next (docs/crowd-sourced-plan.md S1 step 6; D96, D97, D100). Pure and seeded.
//
// - Only the open tranche is asked: the lowest one not yet full. The next one also opens once that one has
//   `openNextAt` of its answers; then the lower one's questions take at most `lowerTrancheSlots` places, first, so its
//   stragglers fill while the next one starts.
// - A person with too few open questions left gets the next tranche up's, after the open ones, so nobody runs out.
// - A random order for each person, weighted toward questions with fewer people, so a tranche fills evenly.
// - At most `spicyMax` spicy in a sitting, never first, unless nothing else is left to ask this person.

/** People per question id, as the survey progress table holds them. A missing id has none. */
export type SurveyCounts = Readonly<Record<string, number>>;

export interface TrancheState {
  tranche: number;
  questions: number;
  /** Answers counted toward the tranche: each question's people, up to the target. */
  answers: number;
  /** answers / (questions × target). */
  fill: number;
  full: boolean;
}

const peopleOf = (counts: SurveyCounts, id: string): number => {
  const n = counts[id];
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

export const trancheStates = (questions: readonly SurveyQuestion[], counts: SurveyCounts): TrancheState[] => {
  const by = new Map<number, SurveyQuestion[]>();
  for (const q of questions) by.set(q.tranche, [...(by.get(q.tranche) ?? []), q]);
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([tranche, list]) => {
    const answers = list.reduce((sum, q) => sum + Math.min(peopleOf(counts, q.id), RULES.peopleTarget), 0);
    const fill = answers / (list.length * RULES.peopleTarget);
    return { tranche, questions: list.length, answers, fill, full: answers >= list.length * RULES.peopleTarget };
  });
};

/** The tranches asked to everyone: the lowest not full, and the one after it once that one is `openNextAt` full. */
export const openTranches = (questions: readonly SurveyQuestion[], counts: SurveyCounts): number[] => {
  const states = trancheStates(questions, counts);
  const first = states.findIndex((s) => !s.full);
  if (first < 0) return [];
  const next = states[first + 1];
  return states[first].fill >= RULES.openNextAt && next ? [states[first].tranche, next.tranche] : [states[first].tranche];
};

/** 32-bit seed from any text, e.g. a random nonce. */
export const seedFrom = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Heavier is likelier first. Never zero: a question asked here is always under the target. */
export const weightOf = (people: number): number => (RULES.peopleTarget - Math.min(people, RULES.peopleTarget - 1)) ** 2;

/** A weighted random order (Efraimidis–Spirakis): each item's key is −ln(u) / weight, smallest first. */
const weightedOrder = (items: readonly SurveyQuestion[], counts: SurveyCounts, random: () => number): SurveyQuestion[] =>
  items
    .map((q) => ({ q, key: -Math.log(1 - random()) / weightOf(peopleOf(counts, q.id)) }))
    .sort((a, b) => a.key - b.key || (a.q.id < b.q.id ? -1 : 1))
    .map((x) => x.q);

export interface PickInput {
  questions: readonly SurveyQuestion[];
  counts: SurveyCounts;
  /** Question ids this person answered or skipped. */
  done: ReadonlySet<string>;
  seed: number;
  size?: number;
}

export const pickSitting = ({ questions, counts, done, seed, size = RULES.sitting }: PickInput): SurveyQuestion[] => {
  const random = seededRandom(seed);
  const open = openTranches(questions, counts);
  if (!open.length) return [];
  const askable = questions.filter((q) => !done.has(q.id) && peopleOf(counts, q.id) < RULES.peopleTarget);
  const tranches = [...new Set(askable.map((q) => q.tranche))].sort((a, b) => a - b);
  const pool = new Map(tranches.map((t) => [t, weightedOrder(askable.filter((q) => q.tranche === t), counts, random)]));
  const ordered = (t: number): SurveyQuestion[] => pool.get(t) ?? [];

  // Each stage takes from one tranche, in its weighted order, up to its cap. Open tranches first, then those above.
  const [lowest, second] = open;
  const above = tranches.filter((t) => t > open[open.length - 1]);
  const stages: { tranche: number; cap: number }[] = second === undefined
    ? [{ tranche: lowest, cap: size }]
    : [{ tranche: lowest, cap: RULES.lowerTrancheSlots }, { tranche: second, cap: size }, { tranche: lowest, cap: size }];
  stages.push(...above.map((tranche) => ({ tranche, cap: size })));

  // Choose first, order after: a "never first" test while choosing would leave a tranche's last spicy questions out.
  const picked: SurveyQuestion[] = [];
  const used = new Set<string>();
  const fill = (relaxed: boolean): void => {
    for (const stage of stages) {
      let taken = picked.filter((q) => q.tranche === stage.tranche).length;
      while (picked.length < size && taken < stage.cap) {
        const spicy = picked.filter((q) => q.style === "spicy").length;
        const next = ordered(stage.tranche).find((q) => !used.has(q.id) && (relaxed || q.style !== "spicy" || spicy < RULES.spicyMax));
        if (!next) break;
        picked.push(next);
        used.add(next.id);
        taken += 1;
      }
    }
  };
  fill(false);
  // Only spicy questions are left for this person: better asked than an empty sitting.
  if (picked.length < size) fill(true);
  const lead = picked.findIndex((q) => q.style !== "spicy");
  return lead > 0 ? [picked[lead], ...picked.slice(0, lead), ...picked.slice(lead + 1)] : picked;
};
