/* The one OpenAI transport for question checks (docs/speed-trivia-backlog-and-quality-plan.md Phase 4f.2, D40).
 *
 * Responses API, strict JSON schema output, store:false (OpenAI keeps nothing for later use). The caller reserves each
 * call on its budget first and settles it from reported usage. Retries (Phase 7e, R2 #29.4): only a rate limit or server
 * error (429/500/502/503/504), which OpenAI doesn't bill, up to `retries` times; never a timeout or a billed reply.
 * `deadlineMs` caps the whole call (attempts and waits) for request paths with a time limit.
 * Prompts carry question DATA only; never a secret. Errors are short codes, never the provider's raw message.
 */
const ENDPOINT = 'https://api.openai.com/v1/responses';

// USD per 1M tokens, Standard tier (developers.openai.com/api/docs/pricing, read 2026-11-19). Output includes
// reasoning tokens. A model missing here can't be used: the budget must be able to price every call.
const RATES = Object.freeze({
  'gpt-5-nano': Object.freeze({ input: 0.05, output: 0.40 }),
  'gpt-6-luna': Object.freeze({ input: 0.10, output: 0.50 }),
  'gpt-4o-mini': Object.freeze({ input: 0.15, output: 0.60 }),
  'gpt-5.6-luna': Object.freeze({ input: 0.20, output: 1.20 }),
  'gpt-5.4-nano': Object.freeze({ input: 0.20, output: 1.25 }),
  'gpt-5-mini': Object.freeze({ input: 0.25, output: 2.00 }),
  'gpt-4.1-mini': Object.freeze({ input: 0.40, output: 1.60 }),
  'gpt-6.1-terra': Object.freeze({ input: 1.00, output: 5.00 }),
  'gpt-6.1-sol': Object.freeze({ input: 2.00, output: 10.00 }),
});

// The Fast tier (service_tier 'priority', also called 'fast'): answers sooner, at twice the price. Read 2026-11-30 from
// the same page. Only a model listed here can ask for it. Used by the Crowd Sourced answer judge alone.
const FAST_RATES = Object.freeze({
  'gpt-6-luna': Object.freeze({ input: 0.20, output: 1.00 }),
});

// The lowest reasoning setting each model accepts (probed 2026-11-19). null: not a reasoning model, so temperature 0.
const EFFORT = Object.freeze({
  'gpt-5-nano': 'minimal', 'gpt-5-mini': 'minimal',
  'gpt-6-luna': 'none', 'gpt-5.6-luna': 'none', 'gpt-5.4-nano': 'none', 'gpt-6.1-terra': 'none', 'gpt-6.1-sol': 'low',
  'gpt-4o-mini': null, 'gpt-4.1-mini': null,
});

const rateFor = (model, fast = false) => {
  const rate = (fast ? FAST_RATES : RATES)[model];
  if (!rate) throw new Error('openai-unknown-model');
  return rate;
};

/** Dollars for reported usage. */
const priceOf = (model, inputTokens, outputTokens, fast = false) => {
  const rate = rateFor(model, fast);
  return (inputTokens * rate.input + outputTokens * rate.output) / 1e6;
};

// Pictures (admin simplification Phase 11.2). OpenAI bills a picture by 32 px patches times a per-model multiplier
// (developers.openai.com/api/docs/guides/images-vision, read 2026-12-12). gpt-6.1-sol's multiplier isn't published;
// the published ones top out at 2.46, so a reservation uses 2.5. A picture must fit OpenAI's "high" detail sizing
// (2048 px a side, 2,500 patches) so it is never resized out of what was priced. Data URLs only: no fetch by OpenAI.
const IMAGE_TOKENS_PER_PATCH = 2.5;
const IMAGE_MAX_SIDE = 2048;
const IMAGE_MAX_PATCHES = 2500;
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const patchesOf = ({ width, height }) => Math.ceil(width / 32) * Math.ceil(height / 32);
const validImage = image => Boolean(image) && typeof image.url === 'string' && IMAGE_DATA_URL.test(image.url)
  && [image.width, image.height].every(side => Number.isInteger(side) && side > 0 && side <= IMAGE_MAX_SIDE)
  && patchesOf(image) <= IMAGE_MAX_PATCHES;

// Web search (admin simplification Phase 11.3). The Responses API tool `web_search` costs $10 per 1,000 searches plus
// the search content fed to the model, billed as input tokens at the model's rate (developers.openai.com/api/docs/
// pricing and guides/tools-web-search, read 2026-12-12). The content's size isn't fixed, so a reservation holds
// `reserveTokensPerCall` for each allowed search; the reply's usage already counts the real content tokens. Every
// web_search_call item in a reply is charged the fee (open_page / find_in_page actions too: safe over-count).
const WEB_SEARCH = Object.freeze({ type: 'web_search', feePerCall: 0.01, reserveTokensPerCall: 30_000, maxCalls: 10 });

/**
 * The reservation for one call. UTF-8 bytes conservatively upper-bound ordinary text tokens; `slack` covers the
 * request framing and the schema. `images` ({ width, height }) adds each picture's patches; `searches` (the call's
 * maxToolCalls) adds each allowed web search's fee and content.
 */
const claimFor = ({ model, prompt, maxOutputTokens, slack = 2048, fast = false, images = [], searches = 0 }) => {
  const inputTokens = Buffer.byteLength(prompt) + slack + images.reduce((sum, image) => sum + Math.ceil(patchesOf(image) * IMAGE_TOKENS_PER_PATCH), 0)
    + searches * WEB_SEARCH.reserveTokensPerCall;
  return { dollars: priceOf(model, inputTokens, maxOutputTokens, fast) + searches * WEB_SEARCH.feePerCall, inputTokens, outputTokens: maxOutputTokens, requests: 1 };
};

const searchCalls = data => (Array.isArray(data?.output) ? data.output : []).filter(item => item?.type === 'web_search_call');
/** Every URL the reply consulted (action sources) or cited (url_citation), first seen first. */
const sourcesOf = data => {
  const urls = [
    ...searchCalls(data).flatMap(item => (Array.isArray(item.action?.sources) ? item.action.sources : []).map(source => source?.url)),
    ...(Array.isArray(data?.output) ? data.output : []).filter(item => item?.type === 'message')
      .flatMap(item => (Array.isArray(item.content) ? item.content : []))
      .flatMap(part => (Array.isArray(part?.annotations) ? part.annotations : []))
      .filter(note => note?.type === 'url_citation').map(note => note.url),
  ];
  return [...new Set(urls.filter(url => typeof url === 'string' && /^https?:\/\//.test(url)))];
};

const outputText = data => (Array.isArray(data?.output) ? data.output : [])
  .filter(item => item?.type === 'message')
  .flatMap(item => (Array.isArray(item.content) ? item.content : []))
  .filter(part => part?.type === 'output_text')
  .map(part => part.text ?? '')
  .join('');
const refused = data => (Array.isArray(data?.output) ? data.output : [])
  .some(item => Array.isArray(item?.content) && item.content.some(part => part?.type === 'refusal'));

/**
 * One call. Returns { usage:{ inputTokens, outputTokens, reasoningTokens, dollars }, model, complete, text } so the
 * caller can settle its reservation BEFORE it rejects an incomplete reply (a truncated call is still billed).
 * Throws only when nothing was billed: network/timeout, HTTP error, or no usage reported.
 * A rate limit or server error (429/500/502/503/504) is retried up to `retries` times with backoff: OpenAI bills
 * nothing for those, and they come in short bursts. A timeout is never retried (it may have been billed), nor is
 * an exhausted quota (429 insufficient_quota), which no wait fixes.
 * `deadlineMs` (Phase 7e): the total time for the call, across attempts and waits. Each attempt's timeout is cut to
 * what's left, and a retry that can't finish in time isn't started ('openai-http-<status>'); none left at the start
 * of an attempt: 'openai-deadline' (nothing sent, nothing billed). Unset: each attempt gets `timeoutMs`, as before.
 * `fast` asks for the Fast tier. OpenAI may serve a call as standard ('default') and bills it so; anything else,
 * including no word either way, is priced as Fast.
 */
const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const waitFor = (response, attempt) => {
  const seconds = Number(response.headers?.get?.('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 20_000) : [1000, 3000, 8000][attempt] ?? 8000;
};
// The smallest useful attempt: below this a request can't come back in time, so it isn't sent.
const MIN_ATTEMPT_MS = 1000;
const callJson = async ({ model, apiKey, prompt, schema, name = 'result', maxOutputTokens, timeoutMs = 60_000, transport = fetch, signal, retries = 2, sleep = pause, deadlineMs, now = Date.now, fast = false, temperature, images = [], tools = [], maxToolCalls }) => {
  rateFor(model, fast);
  if (!Array.isArray(images) || !images.every(validImage)) throw new Error('openai-invalid-image');
  // Only web search is priced, so it is the only tool; one entry, and a cap on searches so a call can be reserved.
  if (!Array.isArray(tools) || tools.length > 1 || !tools.every(tool => tool?.type === WEB_SEARCH.type)) throw new Error('openai-unknown-tool');
  const searching = tools.length > 0;
  if (searching && !(Number.isInteger(maxToolCalls) && maxToolCalls >= 1 && maxToolCalls <= WEB_SEARCH.maxCalls)) throw new Error('openai-invalid-tool-cap');
  if (!apiKey) throw new Error('missing-OPENAI_API_KEY');
  if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 16 || maxOutputTokens > 32768) throw new Error('invalid-token-budget');
  if (deadlineMs !== undefined && !(Number.isFinite(deadlineMs) && deadlineMs >= 0)) throw new Error('invalid-deadline');
  const until = deadlineMs === undefined ? Infinity : now() + deadlineMs;
  const left = () => until - now();
  const effort = EFFORT[model];
  const body = {
    // Without pictures the input is the bare prompt and the body is exactly as before Phase 11.2 (pinned in tests).
    model,
    input: images.length ? [{ role: 'user', content: [{ type: 'input_text', text: prompt },
      ...images.map(image => ({ type: 'input_image', image_url: image.url, detail: 'high' }))] }] : prompt,
    store: false, max_output_tokens: maxOutputTokens,
    text: { format: { type: 'json_schema', name, strict: true, schema } },
    ...(fast ? { service_tier: 'priority' } : {}),
    ...(effort ? { reasoning: { effort } } : { temperature: 0 }),
    ...(temperature === undefined ? {} : { temperature }),
    // Without tools nothing is added: the body stays exactly as before Phase 11.3 (pinned in tests).
    ...(searching ? { tools, tool_choice: 'required', max_tool_calls: maxToolCalls, include: ['web_search_call.action.sources'] } : {}),
  };
  let response, data;
  for (let attempt = 0; ; attempt++) {
    if (left() < MIN_ATTEMPT_MS) throw new Error('openai-deadline');
    const attemptMs = Math.min(timeoutMs, left());
    try {
      response = await transport(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(attemptMs)]) : AbortSignal.timeout(attemptMs),
        body: JSON.stringify(body),
      });
    } catch { throw new Error('openai-network-or-timeout'); }
    data = await response.json().catch(() => null);
    if (response.ok) break;
    const retryable = RETRY_STATUSES.has(response.status) && data?.error?.code !== 'insufficient_quota';
    if (!retryable || attempt >= retries || signal?.aborted) throw new Error(`openai-http-${response.status}`);
    const wait = waitFor(response, attempt);
    // No time for the wait plus a useful attempt: give up now rather than send one that can't finish.
    if (left() - wait < MIN_ATTEMPT_MS) throw new Error(`openai-http-${response.status}`);
    await sleep(wait);
  }
  const usage = data?.usage;
  if (!usage || !Number.isSafeInteger(usage.input_tokens) || usage.input_tokens < 0
    || !Number.isSafeInteger(usage.output_tokens) || usage.output_tokens < 0) throw new Error('openai-missing-usage');
  const reasoningTokens = Number.isSafeInteger(usage.output_tokens_details?.reasoning_tokens) ? usage.output_tokens_details.reasoning_tokens : 0;
  const searches = searching ? searchCalls(data).length : 0;
  return {
    usage: { inputTokens: usage.input_tokens, outputTokens: usage.output_tokens, reasoningTokens,
      dollars: priceOf(model, usage.input_tokens, usage.output_tokens, fast && data.service_tier !== 'default') + searches * WEB_SEARCH.feePerCall },
    model: typeof data.model === 'string' ? data.model : model,
    complete: data.status === 'completed' && !refused(data),
    text: outputText(data),
    ...(searching ? { searches, sources: sourcesOf(data) } : {}),
  };
};

/** The parsed JSON of a complete reply, or a short error code with `prefix` (e.g. 'semantic'). */
const jsonOf = (reply, prefix) => {
  if (!reply.complete) throw new Error(`${prefix}-truncated-or-blocked`);
  try { return JSON.parse(reply.text); } catch { throw new Error(`${prefix}-json-invalid`); }
};

module.exports = { ENDPOINT, RATES, FAST_RATES, EFFORT, MIN_ATTEMPT_MS, WEB_SEARCH, IMAGE_TOKENS_PER_PATCH, IMAGE_MAX_SIDE, IMAGE_MAX_PATCHES, rateFor, priceOf, claimFor, callJson, jsonOf };
