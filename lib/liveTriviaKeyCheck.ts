import {
  ANSWER_AUDIT,
  CONFIRM_SCHEMA,
  PROPOSE_SCHEMA,
  confirmPrompt,
  proposePrompt,
  readConfirmations,
  readProposals,
  screenForm,
  type AuditItem,
} from "@/lib/liveTriviaAnswerAudit";
import { callJson, claimFor, jsonOf } from "@/lib/openai/responses.cjs";

// Writer-time answer keys (docs/admin-simplification-plan.md Phase 13 step 1, D14). Before a new Live question waits
// for Andrew, Phase 11's two checks run on its key: one call proposes other correct forms (and says whether the
// official answer looks right), a second, independent call confirms each form. The writer's own accepted answers go
// through the same confirm. Only confirmed forms stay; a form that would let a shorter answer score is dropped (the
// judge rules on those at play time). lib/question-writer/liveProcess.cjs runs it; candidate text is DATA.

export const KEY_CHECK = {
  model: ANSWER_AUDIT.model,
  promptVersion: ANSWER_AUDIT.promptVersion,
  batchSize: ANSWER_AUDIT.batchSize,
  /** A 20-question proposal reply is ~700 tokens; this bounds each call's reservation on the night's budget. */
  maxOutputTokens: 4_000,
  timeoutMs: 120_000,
} as const;

export interface KeyCheckInput {
  id: string;
  question: string;
  answer: string;
  /** The writer's accepted answers. */
  forms: readonly string[];
}

export interface KeyCheckResult {
  /** The accepted answers to publish: confirmed forms only, writer's first. */
  accepted: string[];
  /** Forms that didn't pass: the second check said no, or adding them would let a shorter answer score. */
  dropped: string[];
  /** The first check's view of the official answer, when it isn't "right". */
  flag: "wrong" | "unsure" | null;
  ambiguous: boolean;
  note: string;
  model: string;
}

/** A budget from lib/speed-trivia-uniqueness/runtime.cjs createBudget: reserve throws when the night's money is spent. */
export interface KeyCheckBudget {
  reserve: (amount: { dollars: number; inputTokens: number; outputTokens: number; requests: number }) => unknown;
  settle: (reservation: unknown, actual: { dollars: number; inputTokens: number; outputTokens: number; reasoningTokens: number; model: string }) => void;
}

/** One paid call: the parsed reply, or null when it failed (the candidates it covers stay unchecked). */
export type KeyCheckAsk = (prompt: string, schema: Record<string, unknown>, name: "propose" | "confirm") => Promise<unknown | null>;

const chunk = <T,>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The checked keys, by candidate id. A candidate is missing from the result when a call covering it failed or the
 * budget ran out: its writer's forms then stand as before Phase 13 (nothing is published unseen: Andrew still reviews).
 */
export const checkKeys = async (inputs: readonly KeyCheckInput[], ask: KeyCheckAsk): Promise<Map<string, KeyCheckResult>> => {
  const items = new Map<string, AuditItem>(
    inputs.map((input) => [input.id, {
      slug: input.id, file: "", category: "", question: input.question.trim(), picture: false,
      answers: [input.answer.trim(), ...input.forms.map((f) => f.trim()).filter((f) => f && !sameText(f, input.answer))],
    }]),
  );

  // 1. Propose: other forms, and a view of the official answer.
  const proposals = new Map<string, { additions: string[]; key: "right" | "wrong" | "unsure"; ambiguous: boolean; note: string }>();
  for (const batch of chunk([...items.values()], KEY_CHECK.batchSize)) {
    const value = await ask(proposePrompt(batch), PROPOSE_SCHEMA, "propose");
    for (const p of (value ? readProposals(value, batch) : null) ?? []) proposals.set(p.slug, p);
  }

  // 2. Confirm every form the writer or the first check gave, judged against the official answer alone.
  const pairs: { item: AuditItem; form: string; id: string }[] = [];
  const dropped = new Map<string, string[]>();
  for (const [id, item] of items) {
    const proposal = proposals.get(id);
    if (!proposal) continue;
    const official: AuditItem = { ...item, answers: [item.answers[0]!] };
    const forms: string[] = [];
    for (const form of [...item.answers.slice(1), ...proposal.additions]) {
      if (!forms.some((f) => sameText(f, form))) forms.push(form);
    }
    for (const form of forms) {
      const { screen } = screenForm(official, form);
      if (screen === "add" || screen === "redundant") pairs.push({ item: official, form, id });
      // F-D8 (CR-D.3): a form refused outright (too long, control characters, a closest-guess question) is dropped
      // too, so the review row says so; only a repeat of the official answer is left out.
      else if (screen === "widens" || !sameText(form, item.answers[0]!)) dropped.set(id, [...(dropped.get(id) ?? []), form]);
    }
  }
  const verdicts = new Map<string, boolean>();
  const unchecked = new Set<string>();
  for (const batch of chunk(pairs, KEY_CHECK.batchSize)) {
    const value = await ask(confirmPrompt(batch), CONFIRM_SCHEMA, "confirm");
    const read = value ? readConfirmations(value, batch.length) : null;
    batch.forEach((pair, i) => {
      const accept = read?.get(i);
      if (accept === undefined) unchecked.add(pair.id);
      else verdicts.set(`${pair.id}\n${pair.form}`, accept);
    });
  }

  const out = new Map<string, KeyCheckResult>();
  for (const [id] of items) {
    const proposal = proposals.get(id);
    if (!proposal || unchecked.has(id)) continue;
    const accepted: string[] = [];
    const lost = [...(dropped.get(id) ?? [])];
    for (const pair of pairs.filter((p) => p.id === id)) {
      if (verdicts.get(`${id}\n${pair.form}`)) accepted.push(pair.form);
      else lost.push(pair.form);
    }
    out.set(id, {
      accepted,
      dropped: lost,
      flag: proposal.key === "right" ? null : proposal.key,
      ambiguous: proposal.ambiguous,
      note: proposal.note,
      model: KEY_CHECK.model,
    });
  }
  return out;
};

/** The paid `ask` on the nightly's budget: each call reserved first, settled with what OpenAI billed. */
export const createKeyCheckAsk = ({ apiKey, budget, warn = console.warn }: { apiKey: string; budget: KeyCheckBudget; warn?: (message: string) => void }): KeyCheckAsk => {
  let stopped = false;
  return async (prompt, schema, name) => {
    if (stopped || !apiKey) return null;
    let reservation: unknown;
    try {
      reservation = budget.reserve(claimFor({ model: KEY_CHECK.model, prompt, maxOutputTokens: KEY_CHECK.maxOutputTokens }));
    } catch {
      stopped = true;
      warn("[question-writer] live: key check stopped at the night's budget");
      return null;
    }
    try {
      const reply = await callJson({ model: KEY_CHECK.model, apiKey, prompt, schema, name: `live_key_${name}`, maxOutputTokens: KEY_CHECK.maxOutputTokens, timeoutMs: KEY_CHECK.timeoutMs });
      budget.settle(reservation, { ...reply.usage, model: KEY_CHECK.model });
      return jsonOf(reply, `live_key_${name}`);
    } catch (error) {
      // A timeout may still be billed: its reservation stays spent (never settled).
      warn(`[question-writer] live: key check call failed (${error instanceof Error ? error.message : "failed"})`);
      return null;
    }
  };
};
