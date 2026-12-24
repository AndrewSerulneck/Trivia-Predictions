import "server-only";

const RETRY_STATUSES = new Set([429, 500, 502, 503]);
const MAX_RETRY_WAIT_SECONDS = 10;

/**
 * Why a read failed, in words that are safe to store and show. Never put a reply, a URL, a key or an account id in
 * one: `last_error` keeps this text.
 */
export class ExpenseReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExpenseReadError";
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One request, one retry on a busy service. Returns only a good reply. The timeout also covers reading the body. */
export const requestProvider = async (url: string, init: RequestInit, timeoutMs = 30_000): Promise<Response> => {
  for (let attempt = 0; ; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      throw new ExpenseReadError("No reply");
    }
    if (response.ok) return response;

    await response.body?.cancel().catch(() => undefined);
    const waitSeconds = Number(response.headers.get("retry-after") ?? 1);
    const canRetry = attempt === 0 && RETRY_STATUSES.has(response.status) && waitSeconds <= MAX_RETRY_WAIT_SECONDS;
    if (!canRetry) throw new ExpenseReadError(`HTTP ${response.status}`);
    await wait(Math.max(0, waitSeconds) * 1000);
  }
};

export const requestProviderJson = async (url: string, init: RequestInit, timeoutMs?: number): Promise<unknown> => {
  const response = await requestProvider(url, init, timeoutMs);
  try {
    return await response.json();
  } catch {
    throw new ExpenseReadError("Unreadable reply");
  }
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Providers send amounts as numbers or as text. Anything else fails the read rather than counting as zero. */
export const readAmount = (value: unknown): number => {
  const amount = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isFinite(amount)) throw new ExpenseReadError("Unreadable amount");
  return amount;
};

export const requireUsd = (currency: unknown): void => {
  if (typeof currency !== "string" || currency.toUpperCase() !== "USD") throw new ExpenseReadError("Not in US dollars");
};

export const envValue = (name: string): string => (process.env[name] ?? "").trim();
