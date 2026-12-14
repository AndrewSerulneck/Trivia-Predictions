// The survey page's three calls (docs/crowd-sourced-plan.md "S1 as built"). One request per tap: nothing is polled.
import { SURVEY_PAGE as PAGE } from "@/lib/crowdSourced/survey/page";

export interface ServedQuestion {
  id: string;
  question: string;
}

export interface SurveyReply {
  ok?: boolean;
  code?: string;
  answered?: number;
  questions?: ServedQuestion[];
  sitting?: string;
  /** An answer was kept (a quiet refusal is a bare `{ ok: true }`). */
  saved?: boolean;
  skipped?: boolean;
}

/** Status 0: nothing came back (no connection, or too slow). */
export interface Reply {
  status: number;
  body: SurveyReply;
}

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const once = async (route: "start" | "answer" | "next", payload: object): Promise<Reply> => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), PAGE.requestTimeoutMs);
  try {
    const response = await fetch(`/api/ask/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "same-origin",
      cache: "no-store",
      signal: abort.signal,
    });
    const body = (await response.json().catch(() => ({}))) as SurveyReply;
    return { status: response.status, body };
  } catch {
    return { status: 0, body: {} };
  } finally {
    clearTimeout(timer);
  }
};

export const startRequest = (payload: { adult: true; s?: string; r?: string; website: string }): Promise<Reply> => once("start", payload);

export const nextRequest = (): Promise<Reply> => once("next", {});

/** A lost connection retries once with this question: the server answers a repeat as it answered the first. */
export const answerRequest = async (
  payload: { sitting: string; questionId: string; website: string } & ({ answer: string } | { skip: true }),
): Promise<Reply> => {
  const first = await once("answer", payload);
  if (first.status !== 0 && first.status < 500) return first;
  await wait(PAGE.retryAfterMs);
  return once("answer", payload);
};
