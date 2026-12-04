import {
  type Groupings,
  SUGGEST_SCHEMA,
  addProposals,
  proposalsFrom,
  suggestPrompt,
} from "@/lib/crowdSourced/content/groupings";
import { callJson, claimFor, jsonOf } from "@/lib/openai/responses.cjs";

// The one paid step of the content pipeline: ask OpenAI which answers look like the same answer. It sends a question and
// its answers, nothing else, and only ever writes "proposed" groups.

export const SUGGEST_MODEL = "gpt-6-luna";
const MAX_OUTPUT_TOKENS = 2048;
const FAILURES_TO_STOP = 3;

export interface SuggestItem {
  id: string;
  question: string;
  /** Answers not merged yet, as shown. */
  answers: string[];
}

export const suggestPlan = (items: readonly SuggestItem[]) => {
  const calls = items
    .filter((item) => item.answers.length > 1)
    .map((item) => {
      const prompt = suggestPrompt(item.question, item.answers);
      return { item, prompt, ceiling: claimFor({ model: SUGGEST_MODEL, prompt, maxOutputTokens: MAX_OUTPUT_TOKENS }).dollars };
    });
  return { calls, maxDollars: calls.reduce((sum, c) => sum + c.ceiling, 0) };
};

export const runSuggestions = async (
  items: readonly SuggestItem[],
  groupings: Groupings,
  options: { apiKey: string | undefined; budgetDollars: number; transport?: typeof fetch },
) => {
  if (!options.apiKey) throw new Error("OPENAI_API_KEY isn't set.");
  const result: Groupings = { ...groupings };
  const failures: string[] = [];
  let dollars = 0;
  let proposed = 0;
  let failedInARow = 0;
  let stopped: "budget" | "failures" | null = null;

  for (const { item, prompt, ceiling } of suggestPlan(items).calls) {
    if (dollars + ceiling > options.budgetDollars) {
      stopped = "budget";
      break;
    }
    // Reserved in full, then settled from the reported usage. A call with no usage keeps the reservation.
    dollars += ceiling;
    try {
      const reply = await callJson({
        model: SUGGEST_MODEL, apiKey: options.apiKey, prompt, schema: SUGGEST_SCHEMA, name: "groups",
        maxOutputTokens: MAX_OUTPUT_TOKENS, transport: options.transport,
      });
      dollars += reply.usage.dollars - ceiling;
      const before = result[item.id]?.groups?.length ?? 0;
      const next = addProposals(result[item.id] ?? {}, proposalsFrom(jsonOf(reply, "groupings"), item.answers));
      const added = (next.groups?.length ?? 0) - before;
      if (added) result[item.id] = next;
      proposed += added;
      failedInARow = 0;
    } catch (error) {
      failures.push(`${item.id}: ${error instanceof Error ? error.message : "failed"}`);
      failedInARow += 1;
      if (failedInARow >= FAILURES_TO_STOP) {
        stopped = "failures";
        break;
      }
    }
  }
  return { groupings: result, proposed, dollars, failures, stopped };
};
