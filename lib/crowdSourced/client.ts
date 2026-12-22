// A phone's only way to the Crowd Sourced routes. Never throws: a dropped connection is an answer like any other.
import type { GamePayload, LobbiesPayload, TickPayload } from "@/lib/crowdSourced/live";
import type { TeamId } from "@/lib/crowdSourced/types";

export const REQUEST_TIMEOUT_MS = 10_000;

export interface ApiFailure {
  ok: false;
  /** 0 when the request never got an answer. */
  status: number;
  /** A `FailCode` or presence code from the server, or "network". */
  code: string;
  /** The game as it is now, when a refusal carries it. */
  game?: GamePayload;
  /** The game this player is already in. */
  other?: { gameId: string; code: string };
  /** The whole answer, for the venue presence overlay. */
  payload: unknown;
}

export type ApiResult<T> = { ok: true; body: T } | ApiFailure;

export type LobbyAction =
  | { type: "return" | "leave" | "start" }
  | { type: "switch_team"; team: TeamId }
  /** A side's namer, in the lobby (D144). */
  | { type: "name_team"; name: string }
  /** The host, in the lobby: the bar's TV may show this game (Phase 15). */
  | { type: "tv"; show: boolean };

/** Not a move in the game: tell support about a player, or hide what they type (Phase 12.1). */
export type SafetyAction = { type: "report"; seatId: string; texts: readonly string[] } | { type: "block"; seatId: string; block: boolean };

export type CrowdSourcedApi = ReturnType<typeof createCrowdSourcedApi>;

/** Names one answer or idea, so sending it twice counts once. `randomUUID` is missing outside https. */
export const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** One request in this player's name. */
export const requester = (userId: string, send: typeof fetch = (input, init) => fetch(input, init)) =>
  async <T>(path: string, body?: Record<string, unknown>): Promise<ApiResult<T>> => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = body
        ? await send(`/api/crowd-sourced/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, userId }),
            cache: "no-store",
            signal: abort.signal,
          })
        : await send(`/api/crowd-sourced/${path}?userId=${encodeURIComponent(userId)}`, { cache: "no-store", signal: abort.signal });
      const payload: unknown = await response.json().catch(() => null);
      if (response.ok && isRecord(payload) && payload.ok === true) return { ok: true, body: payload as T };
      const answer = isRecord(payload) ? payload : {};
      return {
        ok: false,
        status: response.status,
        code: typeof answer.code === "string" ? answer.code : "unavailable",
        game: answer.game as GamePayload | undefined,
        other: answer.other as ApiFailure["other"],
        payload,
      };
    } catch {
      return { ok: false, status: 0, code: "network", payload: null };
    } finally {
      clearTimeout(timer);
    }
  };

export const createCrowdSourcedApi = (userId: string, send?: typeof fetch) => {
  const request = requester(userId, send);
  const game = (gameId: string): string => `games/${encodeURIComponent(gameId)}`;

  return {
    lobbies: () => request<LobbiesPayload>("lobbies"),
    create: (team: TeamId) => request<GamePayload>("lobbies", { team }),
    join: (code: string, team: TeamId) => request<GamePayload>(`lobbies/${encodeURIComponent(code)}/join`, { team }),
    view: (gameId: string) => request<GamePayload>(game(gameId)),
    act: (gameId: string, action: LobbyAction | SafetyAction) => request<GamePayload>(`${game(gameId)}/action`, { ...action }),
    submit: (gameId: string, answer: { phaseKey: string; submissionId: string; text: string }) =>
      request<GamePayload>(`${game(gameId)}/action`, { type: "submit", ...answer }),
    suggest: (gameId: string, idea: { id: string; turnKey: string; text: string }) =>
      request<GamePayload>(`${game(gameId)}/suggest`, idea),
    /** With no phaseKey: a heartbeat. */
    advance: (gameId: string, phaseKey?: string) =>
      request<GamePayload | TickPayload>(`${game(gameId)}/advance`, phaseKey ? { phaseKey } : {}),
  };
};
