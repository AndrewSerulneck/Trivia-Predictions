import { createRequire } from "node:module";
import type { PGlite } from "@electric-sql/pglite";
import { endGraceMs } from "@/lib/crowdSourced/rules";
import type { GamePayload } from "@/lib/crowdSourced/live";
import type { TeamId } from "@/lib/crowdSourced/types";
import type { PublicView } from "@/lib/crowdSourced/view";
import { makeBoard } from "./crowdSourcedSim";
import { preparedDb } from "./preparedDb";

// The real Crowd Sourced routes on the real SQL, in an isolated PostgreSQL (PGlite) with a clock the test moves. Nothing
// here contacts Supabase. The test file mocks "@/lib/supabaseAdmin" with `fakeAdmin`.
const require = createRequire(import.meta.url);
const sql = require("../../scripts/test-crowd-sourced-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  call: (db: PGlite, name: string, args: Record<string, unknown>) => Promise<unknown>;
  advanceClock: (db: PGlite, ms: number) => Promise<unknown>;
};

export interface Sent { topic: string; event: string; payload: Record<string, unknown>; isPrivate: boolean }

interface World {
  db: PGlite | null;
  /** What phones were sent. */
  sent: Sent[];
  /** What bars' TVs were sent (TV display plan D3), kept apart so `sent` stays the phones'. */
  tvSent: Sent[];
  /** Overrides one function's answer, e.g. an error. */
  rpcOverride: ((name: string, args: Record<string, unknown>) => { data: unknown; error: unknown } | null) | null;
  /** Runs just before a commit reaches the database: another phone getting there first. */
  beforeCommit: (() => Promise<void>) | null;
  /** The same, for a game night's commit. */
  beforeNightCommit: (() => Promise<void>) | null;
  calls: string[];
  /** One way to the database. Requests really overlap, as they do on the network. */
  latencyMs: number;
  limited: boolean;
  presence: { status: string; expires_at: string } | null;
}

export const world: World = { db: null, sent: [], tvSent: [], rpcOverride: null, beforeCommit: null, beforeNightCommit: null, calls: [], latencyMs: 0, limited: false, presence: null };

const travel = async (): Promise<void> => {
  if (world.latencyMs > 0) await new Promise((resolve) => setTimeout(resolve, world.latencyMs));
};

const isPlain = (value: unknown): boolean => typeof value === "object" && value !== null;

export const fakeAdmin = {
  rpc: async (name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> => {
    world.calls.push(name);
    await travel();
    const override = world.rpcOverride?.(name, args);
    if (override) return override;
    if (name === "claim_signup_attempt") return { data: [{ allowed: !world.limited, retry_after_seconds: 1 }], error: null };
    if (name === "crowd_sourced_commit" && world.beforeCommit) {
      const hook = world.beforeCommit;
      world.beforeCommit = null;
      await hook();
    }
    if (name === "crowd_sourced_night_commit" && world.beforeNightCommit) {
      const hook = world.beforeNightCommit;
      world.beforeNightCommit = null;
      await hook();
    }
    try {
      // As PostgREST does: everything crosses as JSON.
      const plain = JSON.parse(JSON.stringify(args ?? {})) as Record<string, unknown>;
      const data = await sql.call(world.db as PGlite, name, plain);
      await travel();
      return { data: isPlain(data) ? JSON.parse(JSON.stringify(data)) : data, error: null };
    } catch (error) {
      return { data: null, error: { message: String(error), code: "XX000" } };
    }
  },
  channel: (topic: string, options?: { config?: { private?: boolean } }) => ({
    httpSend: async (event: string, payload: Record<string, unknown>) => {
      const sent = { topic, event, payload: JSON.parse(JSON.stringify(payload)) as Record<string, unknown>, isPrivate: options?.config?.private === true };
      (topic.startsWith("crowd-sourced:tv:") ? world.tvSent : world.sent).push(sent);
      return { success: true };
    },
  }),
  removeChannel: async () => "ok",
  // lib/venuePresence.ts, when enforcement is on; and readPrizeSchedules' one read, as PostgREST would answer it.
  from: (table: string) => {
    if (table === "crowd_sourced_schedules") return prizeSchedules();
    const answer = { data: table === "venue_presence_sessions" ? world.presence : null, error: null };
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => answer, upsert: async () => answer, insert: async () => answer };
    return chain;
  },
};

/**
 * `select(…, crowd_sourced_nights(id)).in("id", ids).or("ended_at.is.null,prize_checked_at.is.null", { referencedTable })`:
 * the schedules asked for, each with only its open nights embedded. Anything else is refused, so a changed query fails here.
 */
const prizeSchedules = () => {
  let ids: string[] = [];
  const asked: string[] = [];
  const chain = {
    select: (columns: string) => { asked.push(`select ${columns}`); return chain; },
    in: (column: string, values: string[]) => { asked.push(`in ${column}`); ids = values; return chain; },
    or: (filter: string, options?: { referencedTable?: string }) => { asked.push(`or ${filter} ${options?.referencedTable}`); return chain; },
    then: <R>(resolve: (answer: { data: unknown; error: unknown }) => R) => {
      world.calls.push("from:crowd_sourced_schedules");
      const expected = ["in id", "or ended_at.is.null,prize_checked_at.is.null crowd_sourced_nights"];
      if (!asked[0]?.endsWith(", crowd_sourced_nights(id)") || JSON.stringify(asked.slice(1)) !== JSON.stringify(expected)) {
        return Promise.resolve(resolve({ data: null, error: { message: `unexpected query: ${asked.join(" | ")}` } }));
      }
      return (world.db as PGlite).query(
        `select s.id, s.venue_id, s.title, s.start_time, s.timezone, s.recurring_type, s.recurring_days, s.window_minutes, s.is_active,
           s.created_at, s.updated_at,
           coalesce(jsonb_agg(jsonb_build_object('id', n.id)) filter (where n.id is not null), '[]'::jsonb) crowd_sourced_nights
         from crowd_sourced_schedules s
         left join crowd_sourced_nights n on n.schedule_id = s.id and (n.ended_at is null or n.prize_checked_at is null)
         where s.id = any($1::uuid[]) group by s.id`,
        [ids],
      ).then(({ rows }) => resolve({ data: JSON.parse(JSON.stringify(rows)), error: null }));
    },
  };
  return chain;
};

export const uid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const advanceClock = async (ms: number): Promise<void> => { await sql.advanceClock(world.db as PGlite, ms); };
export const query = async <T>(text: string, params: unknown[] = []): Promise<T[]> =>
  (await (world.db as PGlite).query<T>(text, params)).rows;

export const PLAYABLE = [40, 25, 15, 8];

/** Players 1–19 are at v1, 20–29 at v2, 30–39 at the hidden bar. */
const freshDb = preparedDb(async (db) => {
  await sql.setup(db);
  await db.exec(`insert into venues values ('v1', false), ('v2', false), ('hidden', true)`);
  for (let n = 1; n < 40; n += 1) {
    await db.query(`insert into users values ($1, $2, $3, null)`, [uid(n), n < 20 ? "v1" : n < 30 ? "v2" : "hidden", `Player ${n}`]);
  }
  const boards = Array.from({ length: 12 }, (_, i) => ({ ...makeBoard(`b${i + 1}`, PLAYABLE, { style: i % 2 ? "spicy" : "standard" }), sources: "SECRETSOURCE" }));
  await sql.call(db, "crowd_sourced_import_boards", { p_boards: boards });
  await db.exec(`grant usage on schema public to service_role; grant select, update on test_clock to service_role;
    grant select on venues, users, notifications to service_role;`);
});

export const openWorld = async (): Promise<void> => {
  const db = await freshDb();
  await db.exec(`set role service_role`);
  Object.assign(world, { db, sent: [], tvSent: [], rpcOverride: null, beforeCommit: null, beforeNightCommit: null, calls: [], latencyMs: 0, limited: false, presence: null });
};

export const closeWorld = async (): Promise<void> => { await world.db?.close(); world.db = null; };

export interface Reply { status: number; body: GamePayload & { code: string; game?: GamePayload; other?: { gameId: string; code: string } } & Record<string, unknown>; headers: Headers; text: string }

type Route = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

const read = async (response: Response): Promise<Reply> => {
  const text = await response.text();
  return { status: response.status, body: JSON.parse(text) as Reply["body"], headers: response.headers, text };
};

const params = (value: Record<string, string>): { params: Promise<Record<string, string>> } => ({ params: Promise.resolve(value) });

const post = (body: unknown, headers: Record<string, string> = {}): Request =>
  new Request("http://test/api", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });

export const api = {
  list: async (n: number): Promise<Reply> => {
    const { GET } = await import("@/app/api/crowd-sourced/lobbies/route");
    return read(await GET(new Request(`http://test/api?userId=${uid(n)}`)));
  },
  create: async (n: number, team: unknown = "regulars", headers?: Record<string, string>): Promise<Reply> => {
    const { POST } = await import("@/app/api/crowd-sourced/lobbies/route");
    return read(await POST(post({ userId: uid(n), team }, headers)));
  },
  join: async (n: number, code: string, team: unknown = "walk_ins"): Promise<Reply> => {
    const { POST } = await import("@/app/api/crowd-sourced/lobbies/[code]/join/route");
    return read(await (POST as Route)(post({ userId: uid(n), team }), params({ code })));
  },
  view: async (n: number, id: string, headers?: Record<string, string>): Promise<Reply> => {
    const { GET } = await import("@/app/api/crowd-sourced/games/[id]/route");
    return read(await (GET as Route)(new Request(`http://test/api?userId=${uid(n)}`, { headers }), params({ id })));
  },
  act: async (n: number, id: string, body: Record<string, unknown>): Promise<Reply> => {
    const { POST } = await import("@/app/api/crowd-sourced/games/[id]/action/route");
    return read(await (POST as Route)(post({ userId: uid(n), ...body }), params({ id })));
  },
  suggest: async (n: number, id: string, body: Record<string, unknown>): Promise<Reply> => {
    const { POST } = await import("@/app/api/crowd-sourced/games/[id]/suggest/route");
    return read(await (POST as Route)(post({ userId: uid(n), ...body }), params({ id })));
  },
  advance: async (n: number, id: string, phaseKey?: string): Promise<Reply> => {
    const { POST } = await import("@/app/api/crowd-sourced/games/[id]/advance/route");
    return read(await (POST as Route)(post({ userId: uid(n), phaseKey }), params({ id })));
  },
  raw: { post, params, read },
};

export interface Table { id: string; code: string; players: { n: number; seatId: string; team: TeamId }[] }

/** A lobby with the given players a side. */
export const seatPlayers = async (regulars: number[], walkIns: number[]): Promise<Table> => {
  const first = await api.create(regulars[0]);
  const table: Table = {
    id: first.body.gameId,
    code: first.body.code,
    players: [{ n: regulars[0], seatId: first.body.me?.seatId ?? "", team: "regulars" }],
  };
  for (const [team, list] of [["regulars", regulars.slice(1)], ["walk_ins", walkIns]] as const) {
    for (const n of list) {
      const { body } = await api.join(n, table.code, team);
      table.players.push({ n, seatId: body.me?.seatId ?? "", team });
    }
  }
  return table;
};

export const startGame = async (table: Table): Promise<PublicView> => {
  const { body } = await api.act(table.players[0].n, table.id, { type: "start" });
  return body.view;
};

/** Everyone's phones are open: keep all seats present while the clock moves. */
export const passTime = async (table: Table, ms: number): Promise<void> => {
  await advanceClock(ms);
  await query(`update crowd_sourced_seats set last_seen_at = public.test_now(), rate_calls = 0 where game_id = $1 and live`, [table.id]);
};

/** Lets the clock run out on whatever is on screen, until `stop` says so. */
export const runUntil = async (table: Table, stop: (view: PublicView) => boolean): Promise<PublicView> => {
  const n = table.players[0].n;
  let { view } = (await api.view(n, table.id)).body;
  for (let guard = 0; guard < 200 && !stop(view); guard += 1) {
    await passTime(table, Math.max(0, (view.deadlineAt ?? 0) - (await serverNow())) + endGraceMs(view.phase) + 50);
    view = (await api.advance(n, table.id, view.phaseKey)).body.view;
  }
  return view;
};

export const serverNow = async (): Promise<number> =>
  Number((await query<{ ms: string }>(`select floor(extract(epoch from public.test_now()) * 1000)::bigint as ms`))[0].ms);

/** The game's own copy of its boards, hidden answers and all. */
export const secretBoards = async (id: string): Promise<{ id: string; answers: { label: string; people: number }[] }[]> => {
  const [{ content }] = await query<{ content: { boards: never[]; closingBoards: never[] } }>(`select content from crowd_sourced_games where id = $1`, [id]);
  return [...content.boards, ...content.closingBoards];
};

/** The phone's `fetch`, answered by the route files themselves. */
export const routeFetch = (async (input: string, init?: RequestInit) => {
  const request = new Request(`http://test${input}`, { method: init?.method, headers: init?.headers, body: init?.body });
  const [first, second, third] = new URL(request.url).pathname.replace("/api/crowd-sourced/", "").split("/");
  const method = init?.method === "POST" ? "POST" : "GET";
  const route = async (): Promise<[Record<string, unknown>, Record<string, string>]> => {
    if (first === "night") return [await import("@/app/api/crowd-sourced/night/route"), {}];
    if (first === "lobbies" && !second) return [await import("@/app/api/crowd-sourced/lobbies/route"), {}];
    if (first === "lobbies") return [await import("@/app/api/crowd-sourced/lobbies/[code]/join/route"), { code: second }];
    if (!third) return [await import("@/app/api/crowd-sourced/games/[id]/route"), { id: second }];
    if (third === "action") return [await import("@/app/api/crowd-sourced/games/[id]/action/route"), { id: second }];
    if (third === "suggest") return [await import("@/app/api/crowd-sourced/games/[id]/suggest/route"), { id: second }];
    return [await import("@/app/api/crowd-sourced/games/[id]/advance/route"), { id: second }];
  };
  const [handlers, params] = await route();
  return (handlers[method] as Route)(request, { params: Promise.resolve(params) });
}) as unknown as typeof fetch;
