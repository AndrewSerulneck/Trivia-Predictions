import { createGame, isOver, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import type { ApiFailure, ApiResult, CrowdSourcedApi, LobbyAction } from "@/lib/crowdSourced/client";
import { GAME_EVENT, TEAM_EVENT, type GameBroadcast, type GamePayload, type SuggestionBroadcast, type TickPayload } from "@/lib/crowdSourced/live";
import type { Award } from "@/lib/crowdSourced/points";
import { addSuggestion, EMPTY_SUGGESTIONS, type SuggestionLog } from "@/lib/crowdSourced/suggestions";
import type { Board, GameEvent, GameState, TeamId, Verdict } from "@/lib/crowdSourced/types";
import { publicView, seatView } from "@/lib/crowdSourced/view";
import { makeBoard } from "./crowdSourcedSim";

// Several phones and one server in one process, for tests of the game screens: the real engine and views behind the same
// answers the service gives (lib/crowdSourced/server/service.ts), over a network the test can slow down or cut. Runs on
// fake timers. The test file mocks "@/lib/supabase" with `fakeSupabase`.

type Handler = (message: { payload: unknown }) => void;
interface Listener { name: string; event: string; handler: Handler; status: (s: string) => void; phone: Phone | null }

export const hub = { listeners: [] as Listener[], opening: null as Phone | null };

export const fakeSupabase = {
  realtime: { setAuth: async () => undefined, isDisconnecting: () => false },
  channel: (name: string) => {
    const listener: Listener = { name, event: "", handler: () => undefined, status: () => undefined, phone: hub.opening };
    const self = {
      listener,
      on: (_: string, { event }: { event: string }, handler: Handler) => {
        Object.assign(listener, { event, handler });
        return self;
      },
      subscribe: (status: (s: string) => void) => {
        listener.status = status;
        // The phone whose hook this is: the one that asked for this channel and has no listener on it yet.
        listener.phone = phoneFor(name);
        hub.listeners.push(listener);
        setTimeout(() => status("SUBSCRIBED"), 20);
        return self;
      },
    };
    return self;
  },
  removeChannel: async (channel: { listener: Listener }) => {
    hub.listeners = hub.listeners.filter((l) => l !== channel.listener);
  },
};

let table: Table | null = null;

const phoneFor = (name: string): Phone | null =>
  table?.phones.find((p) => (name === table?.gameChannel || name === table?.teamChannel(p.seatId)) && !hub.listeners.some((l) => l.phone === p && l.name === name)) ?? null;

export interface Phone {
  seatId: string;
  api: CrowdSourcedApi;
  /** False: requests fail and messages don't arrive. */
  online: boolean;
  /** Loses the next answer after the server has acted on the request. */
  loseNextAnswer: boolean;
  /** Extra time the answers take to come back, on top of the server's work. */
  slowAnswersMs: number;
  calls: string[];
}

const NOT_USED = (): never => {
  throw new Error("not used in this test");
};

export interface Table {
  state: GameState;
  phones: Phone[];
  gameChannel: string;
  teamChannel: (seatId: string) => string;
  now: () => number;
  send: (event: GameEvent) => string | undefined;
  say: (seatId: string, text: string) => void;
  payload: (seatId: string) => GamePayload;
  answers: () => string[];
  commits: number;
  /** What a read of the finished game answers; undefined while it can't be paid. */
  award: Award | null | undefined;
  /** Seats each player hid, and what was reported (Phase 12.1). */
  hidden: Record<string, string[]>;
  reports: { by: string; seatId: string; texts: readonly string[] }[];
  /** The server looks at who is still there. */
  close: () => void;
}

export interface TableOptions {
  sizes: [number, number];
  /** Server clock minus the phones'. */
  skewMs?: number;
  latencyMs?: number;
  judgeMs?: number;
  people?: number[];
}

/** A typed word's verdict: a hidden answer's own words match, and three magic words do what they say. */
const verdictOf = (board: Board, text: string): Verdict => {
  if (text === "UNSAFE") return { kind: "unsafe" };
  if (text === "AI DOWN") return { kind: "none", degraded: true };
  const answer = board.answers.find((a) => a.label === text);
  return answer ? { kind: "match", answerId: answer.id } : { kind: "none" };
};

export const openTable = ({ sizes, skewMs = 0, latencyMs = 30, judgeMs = 400, people = [40, 25, 15, 8] }: TableOptions): Table => {
  hub.listeners = [];
  const now = (): number => Date.now() + skewMs;
  let state = createGame({ seed: 7, nowMs: now() });
  let log: SuggestionLog = EMPTY_SUGGESTIONS;
  const seen: Record<string, number> = {};

  const broadcast = (name: string, event: string, payload: unknown): void => {
    const body = JSON.parse(JSON.stringify(payload)) as unknown;
    for (const l of hub.listeners.filter((x) => x.name === name && x.event === event)) {
      setTimeout(() => {
        if (l.phone?.online !== false && hub.listeners.includes(l)) l.handler({ payload: body });
      }, latencyMs);
    }
  };

  const peopleOf = () => Object.fromEntries(state.seats.map((s) => [s.id, { name: s.id.toUpperCase() }]));
  const message = (): GameBroadcast => ({ view: publicView(state), people: peopleOf(), serverNowMs: now() });
  const boardOf = (id: string): Board => [...state.boards, ...state.closingBoards].find((b) => b.id === id) as Board;

  const send = (event: GameEvent): string | undefined => {
    const result = reduce(state, { ...event, seen: { ...seen } }, now());
    if (result.reason) return result.reason;
    state = result.state;
    t.state = state;
    t.commits += 1;
    broadcast(t.gameChannel, GAME_EVENT, message());
    const effect = result.effects.find((e) => e.type === "judge");
    if (effect?.type === "judge") {
      const { judging } = effect;
      const verdicts = Object.fromEntries(judging.submissions.map((s) => [s.id, verdictOf(boardOf(judging.boardId), s.text)]));
      setTimeout(() => void send({ type: "verdict", judgingId: judging.id, verdicts }), judgeMs);
    }
    return undefined;
  };

  const payload = (seatId: string): GamePayload => JSON.parse(JSON.stringify({
    ok: true,
    gameId: "g1",
    code: "KRVT",
    ...message(),
    me: seatView(state, seatId, log),
    channels: { game: t.gameChannel, team: state.phase === "lobby" ? null : t.teamChannel(seatId) },
    changed: true,
    blocked: { any: (t.hidden[seatId] ?? []).length > 0, seats: t.hidden[seatId] ?? [] },
  })) as GamePayload;

  const tick = (): TickPayload => ({ ok: true, changed: false, version: state.version, phaseKey: phaseKey(state), serverNowMs: now() });

  const phoneOf = (seatId: string): Phone => {
    const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const call = async <T>(name: string, run: () => ApiResult<T>): Promise<ApiResult<T>> => {
      phone.calls.push(name);
      await wait(latencyMs);
      const cut: ApiFailure = { ok: false, status: 0, code: "network", payload: null };
      if (!phone.online) return cut;
      seen[seatId] = now();
      const answer = run();
      const losing = phone.loseNextAnswer;
      phone.loseNextAnswer = false;
      await wait(latencyMs + phone.slowAnswersMs);
      return losing || !phone.online ? cut : answer;
    };
    const settled = (reason: string | undefined): ApiResult<GamePayload> =>
      !reason || reason === "no_change"
        ? { ok: true, body: payload(seatId) }
        : { ok: false, status: 409, code: reason, game: payload(seatId), payload: { code: reason } };
    const phone: Phone = {
      seatId,
      online: true,
      loseNextAnswer: false,
      slowAnswersMs: 0,
      calls: [],
      api: {
        lobbies: NOT_USED,
        create: NOT_USED,
        join: NOT_USED,
        view: () => call("view", () => ({ ok: true, body: { ...payload(seatId), ...(state.phase === "complete" && t.award !== undefined ? { award: t.award } : {}) } })),
        act: (_id, action) =>
          call(action.type, () => {
            if (action.type === "report") t.reports.push({ by: seatId, seatId: action.seatId, texts: action.texts });
            if (action.type === "block") {
              t.hidden[seatId] = [...(t.hidden[seatId] ?? []).filter((s) => s !== action.seatId), ...(action.block ? [action.seatId] : [])];
            }
            if (action.type === "report" || action.type === "block") return settled(undefined);
            return settled(
              action.type === "return"
                ? send({ type: "join", seatId, team: state.seats.find((s) => s.id === seatId)?.team as TeamId })
                : action.type === "leave"
                  ? send({ type: "leave", seatId })
                  : NOT_USED(),
            );
          }),
        submit: (_id, { phaseKey: key, submissionId, text }) =>
          call(`submit ${text}`, () => settled(send({ type: "submit", seatId, phaseKey: key, submissionId, text }))),
        suggest: (_id, idea) =>
          call(`suggest ${idea.text}`, () => {
            if (idea.text === "BLOCKED") return settled("blocked");
            const added = addSuggestion(state, log, { ...idea, seatId }, now());
            if (added.reason === "already_answered") return { ok: true, body: payload(seatId) };
            if (added.reason) return settled(added.reason);
            log = added.log;
            const mine = log.items[log.items.length - 1];
            const news: SuggestionBroadcast = { turnKey: log.turnKey, suggestion: { id: mine.id, seatId, text: mine.text } };
            broadcast(t.teamChannel(seatId), TEAM_EVENT, news);
            return { ok: true, body: payload(seatId) };
          }),
        advance: (_id, key?: string) =>
          call<GamePayload | TickPayload>(key ? "deadline" : "heartbeat", () => {
            const due = key !== undefined && key === phaseKey(state) && state.deadlineAt !== null && now() >= state.deadlineAt;
            if (isOver(state) || (!due && state.phase !== "lobby")) return { ok: true, body: tick() };
            send(due ? { type: "deadline", phaseKey: key } : { type: "presence" });
            return { ok: true, body: payload(seatId) };
          }),
      },
    };
    return phone;
  };

  const t: Table = {
    state,
    phones: [],
    gameChannel: "game",
    teamChannel: (seatId) => `team:${seatId[0]}`,
    now,
    send,
    say: (seatId, text) => void send({ type: "submit", seatId, phaseKey: phaseKey(state), submissionId: `x${t.commits}`, text }),
    payload,
    answers: () => {
      const b = state.closing ? state.closingBoards[state.closing.index] : state.board && state.boards[state.board.index];
      return b ? b.answers.filter((a) => !state.board?.revealed.some((r) => r.answerId === a.id)).map((a) => a.label) : [];
    },
    commits: 0, award: { points: 20, reason: "win" }, hidden: {}, reports: [],
    close: () => void send({ type: "presence" }),
  };
  table = t;
  sizes.forEach((size, side) => {
    for (let i = 1; i <= size; i += 1) {
      const seatId = `${side ? "w" : "r"}${i}`;
      send({ type: "join", seatId, team: side ? "walk_ins" : "regulars" });
      t.phones.push(phoneOf(seatId));
    }
  });
  const boards = Array.from({ length: 9 }, (_, i) => makeBoard(`b${i + 1}`, people));
  for (const p of t.phones) seen[p.seatId] = now();
  send({ type: "start", seatId: "r1", boards: boards.slice(0, 5), closingBoards: boards.slice(5) });
  return t;
};
