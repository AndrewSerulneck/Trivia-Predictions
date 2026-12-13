export const ENDPOINT: string;
export const RATES: Readonly<Record<string, Readonly<{ input: number; output: number }>>>;
export const FAST_RATES: Readonly<Record<string, Readonly<{ input: number; output: number }>>>;
export const EFFORT: Readonly<Record<string, string | null>>;
export const MIN_ATTEMPT_MS: number;
/** Phase 11.3: the web search tool's price and the reservation for each allowed search. */
export const WEB_SEARCH: Readonly<{ type: "web_search"; feePerCall: number; reserveTokensPerCall: number; maxCalls: number }>;
export const IMAGE_TOKENS_PER_PATCH: number;
export const IMAGE_MAX_SIDE: number;
export const IMAGE_MAX_PATCHES: number;
/** Phase 11.2: a picture as a PNG/JPEG/WEBP/GIF data URL, with its pixel size (for pricing). */
export type OpenAIImage = { url: string; width: number; height: number };
export function rateFor(model: string, fast?: boolean): { input: number; output: number };
export function priceOf(model: string, inputTokens: number, outputTokens: number, fast?: boolean): number;
export function claimFor(input: { model: string; prompt: string; maxOutputTokens: number; slack?: number; fast?: boolean; images?: { width: number; height: number }[]; searches?: number }): { dollars: number; inputTokens: number; outputTokens: number; requests: number };
export type OpenAIUsage = { inputTokens: number; outputTokens: number; reasoningTokens: number; dollars: number };
export type OpenAIReply = { usage: OpenAIUsage; model: string; complete: boolean; text: string;
  /** Only when tools were sent: searches made (each charged in usage.dollars) and every URL consulted or cited. */
  searches?: number; sources?: string[] };
/** Phase 11.3: the one tool the transport takes. */
export type OpenAIWebSearchTool = { type: "web_search"; search_context_size?: "low" | "medium" | "high"; filters?: { allowed_domains?: string[]; blocked_domains?: string[] } };
export function callJson(input: {
  model: string; apiKey: string | null | undefined; prompt: string; schema: Record<string, unknown>; name?: string;
  maxOutputTokens: number; timeoutMs?: number; transport?: typeof fetch; signal?: AbortSignal;
  retries?: number; sleep?: (ms: number) => Promise<void>;
  /** Phase 7e: total milliseconds for the call, across attempts and retry waits. */
  deadlineMs?: number; now?: () => number;
  /** OpenAI's Fast tier: sooner, at twice the price. */
  fast?: boolean;
  /** For a reasoning model that accepts one (probed 2026-11-30: gpt-6-luna at effort 'none'). */
  temperature?: number;
  /** Phase 11.2: pictures sent with the prompt. None: the request is exactly as before. */
  images?: OpenAIImage[];
  /** Phase 11.3: web search (required on the call), at most maxToolCalls searches. None: the request is exactly as before. */
  tools?: OpenAIWebSearchTool[]; maxToolCalls?: number;
}): Promise<OpenAIReply>;
export function jsonOf(reply: OpenAIReply, prefix: string): unknown;
