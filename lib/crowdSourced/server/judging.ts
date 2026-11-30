import "server-only";

import { askAiJudge } from "@/lib/crowdSourced/aiJudge";
import { isCrowdSourcedAiJudgeOff } from "@/lib/crowdSourced/flags";
import type { JudgeDeps } from "@/lib/crowdSourced/judge";
import { judgeMemory } from "@/lib/crowdSourced/server/store";

/** The judge as the game runs it: the database remembers, OpenAI is asked unless it is switched off or has no key. */
export const judgeDeps = (): JudgeDeps => {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  return {
    memory: judgeMemory,
    ask: apiKey && !isCrowdSourcedAiJudgeOff() ? (board, text) => askAiJudge(board, text, { apiKey }) : null,
  };
};
