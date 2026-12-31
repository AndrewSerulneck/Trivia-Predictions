import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { puzzleListOf, validateSnatchphrasePuzzles } from "@/lib/snatchphrasePuzzleRules";
import type { SnatchphraseGuessResult, SnatchphrasePublicState } from "@/types";
import { preparedDb } from "./preparedDb";

// The real Snatchphrase routes on the real SQL (both migrations), in an isolated PostgreSQL (PGlite) whose clock the
// test sets. Nothing here contacts Supabase. The test file mocks "@/lib/supabaseAdmin" with `fakeAdmin`.
const require = createRequire(import.meta.url);
const sql = require("../../scripts/test-snatchphrase-sql.cjs") as { setup: (db: PGlite) => Promise<void> };

export const T0 = Date.parse("2026-12-07T20:00:00Z");
export const S = 1000;

export interface Sent { topic: string; event: string; payload: Record<string, unknown> }

interface World {
  db: PGlite | null;
  nowMs: number;
  sent: Sent[];
  calls: string[];
  /** Overrides one function's answer (an error, say). Return null to let it run. */
  rpcOverride: ((name: string, args: Record<string, unknown>) => { data: unknown; error: unknown } | null) | null;
  presence: { status: string; expires_at: string } | null;
}

export const world: World = { db: null, nowMs: T0, sent: [], calls: [], rpcOverride: null, presence: null };

const db = (): PGlite => world.db as PGlite;

export const fakeAdmin = {
  rpc: async (name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> => {
    world.calls.push(name);
    const override = world.rpcOverride?.(name, args);
    if (override) return override;
    try {
      // As PostgREST does: everything crosses as JSON.
      const plain = JSON.parse(JSON.stringify(args ?? {})) as Record<string, unknown>;
      const keys = Object.keys(plain);
      const { rows } = await db().query<{ r: unknown }>(
        `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`,
        Object.values(plain),
      );
      return { data: JSON.parse(JSON.stringify(rows[0].r)), error: null };
    } catch (error) {
      return { data: null, error: { message: String(error), code: "XX000" } };
    }
  },
  channel: (topic: string) => ({
    send: async ({ event, payload }: { type: string; event: string; payload: Record<string, unknown> }) => {
      world.sent.push({ topic, event, payload: JSON.parse(JSON.stringify(payload)) as Record<string, unknown> });
      return "ok";
    },
  }),
  removeChannel: async () => "ok",
  // lib/venuePresence.ts (presence row, god-mode lookups) when enforcement is on.
  from: (table: string) => {
    world.calls.push(`from:${table}`);
    const answer = { data: table === "venue_presence_sessions" ? world.presence : null, error: null };
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => answer, upsert: async () => answer, insert: async () => answer };
    return chain;
  },
};

export const uid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const query = async <T>(text: string, params: unknown[] = []): Promise<T[]> => (await db().query<T>(text, params)).rows;

export const setClock = async (ms: number): Promise<void> => {
  world.nowMs = ms;
  await db().query(`update test_clock set at = $1`, [new Date(ms).toISOString()]);
};
export const advance = (ms: number): Promise<void> => setClock(world.nowMs + ms);

const FIXTURES = validateSnatchphrasePuzzles(
  puzzleListOf(JSON.parse(readFileSync(path.resolve(__dirname, "../fixtures/snatchphrase-puzzles.json"), "utf8"))) ?? [],
).puzzles;

/** Players 1–9 at v1, 10–19 at v2. The bank holds the 30 made-up fixture puzzles. */
const freshDb = preparedDb(async (fresh) => {
  await sql.setup(fresh);
  await fresh.exec(`insert into venues values ('v1'), ('v2')`);
  for (let n = 1; n < 20; n += 1) {
    await fresh.query(`insert into users (id, venue_id, username) values ($1, $2, $3)`, [uid(n), n < 10 ? "v1" : "v2", `player${n}`]);
  }
  for (const p of FIXTURES) {
    await fresh.query(
      `insert into snatchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, status, layout, source)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'fixture')`,
      [p.slug, p.category, p.phrase, p.answer_normalized, p.letter_count, p.word_count, p.status, JSON.stringify(p.layout)],
    );
  }
  await fresh.exec(`grant select, update on test_clock to service_role; grant select on venues, users to service_role;`);
});

/** A fresh copy for one test, where every query runs as service_role. */
export const openWorld = async (): Promise<void> => {
  const fresh = await freshDb();
  await fresh.exec(`set role service_role`);
  Object.assign(world, { db: fresh, nowMs: T0, sent: [], calls: [], rpcOverride: null, presence: null });
  await setClock(T0);
};

export const closeWorld = async (): Promise<void> => {
  await world.db?.close();
  world.db = null;
};

/** The answer to the room's current puzzle (read straight from the secrets table, as only a test may). */
export const answerOf = async (puzzleId: string): Promise<{ phrase: string; answer: string; order: number[] }> => {
  const [row] = await query<{ phrase: string; answer_normalized: string; reveal_order: number[] }>(
    `select phrase, answer_normalized, reveal_order from snatchphrase_puzzle_secrets where puzzle_id = $1`,
    [puzzleId],
  );
  return { phrase: row.phrase, answer: row.answer_normalized, order: row.reveal_order };
};

/** Any wrong guess of the right length. */
export const wrongFor = (answer: string): string => answer.split("").map((c) => (c === "Z" ? "Y" : "Z")).join("");

export const SECRET = "test-secret";
export const cookieFor = (n: number): Record<string, string> => {
  const payload = Buffer.from(JSON.stringify({ uid: uid(n) })).toString("base64url");
  return { cookie: `tp_sess=${payload}.${createHmac("sha256", SECRET).update(payload).digest("base64url")}` };
};

export interface Reply<T> { status: number; body: T & { ok: boolean; error?: string }; headers: Headers }

const read = async <T>(response: Response): Promise<Reply<T>> => ({
  status: response.status,
  body: (await response.json()) as Reply<T>["body"],
  headers: response.headers,
});

const post = (body: unknown, headers: Record<string, string> = {}): Request =>
  new Request("http://test/api", { method: "POST", body: JSON.stringify(body), headers });

type StateBody = { state: SnatchphrasePublicState };

export const api = {
  state: async (n: number | null, opts: { peek?: boolean; venueId?: string; headers?: Record<string, string> } = {}) => {
    const { GET } = await import("@/app/api/snatchphrase/state/route");
    const params = new URLSearchParams({ venueId: opts.venueId ?? "v1" });
    if (n !== null) params.set("userId", uid(n));
    if (opts.peek) params.set("peek", "1");
    return read<StateBody>(await GET(new Request(`http://test/api?${params}`, { headers: opts.headers })));
  },
  kick: async (n: number | null, opts: { venueId?: string; headers?: Record<string, string> } = {}) => {
    const { POST } = await import("@/app/api/snatchphrase/kick/route");
    return read<StateBody>(await POST(post({ venueId: opts.venueId ?? "v1", ...(n === null ? {} : { userId: uid(n) }) }, opts.headers)));
  },
  guess: async (n: number, puzzleId: string, guess: string, opts: { venueId?: string; headers?: Record<string, string> } = {}) => {
    const { POST } = await import("@/app/api/snatchphrase/guess/route");
    return read<SnatchphraseGuessResult>(await POST(post({ venueId: opts.venueId ?? "v1", userId: uid(n), puzzleId, guess }, opts.headers)));
  },
};

export const eventsSent = (event?: string): Sent[] => world.sent.filter((s) => !event || s.event === event);
