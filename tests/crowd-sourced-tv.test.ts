import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceClock, api, closeWorld, openWorld, passTime, query, runUntil, secretBoards, seatPlayers, serverNow, startGame, uid, world,
} from "./helpers/crowdSourcedServer";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import { getCrowdSourcedTv, tvChannelOf } from "@/lib/crowdSourced/server/tv";
import { TV_EVENT } from "@/lib/crowdSourced/live";
import { tvPollMs, tvScreenKey, type CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { PublicView } from "@/lib/crowdSourced/view";
import { endShot } from "@/lib/venueScreenCrowdSourcedFinale";

// Crowd Sourced on the bar's TV (docs/crowd-sourced-plan.md Phase 15): the real read on the real SQL.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));

const game = async (venue = "v1"): Promise<CrowdSourcedTvGame | null> => {
  const tv = await getCrowdSourcedTv(venue);
  if (tv && tv.kind !== "game") throw new Error("expected a game");
  return tv;
};

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("which game the TV shows", () => {
  it("never another bar's", async () => {
    const table = await seatPlayers([1], [2]);
    expect(await game("v2")).toBeNull();
    await startGame(table);
    expect((await game())?.gameId).toBe(table.id);
    expect(await game("v2")).toBeNull();
  });

  it("the oldest started game keeps the screen until it is done", async () => {
    const first = await seatPlayers([1], [2]);
    const second = await seatPlayers([3], [4]);
    await startGame(second);
    await advanceClock(1_000);
    await startGame(first);
    await passTime(first, 1_000);
    await passTime(second, 0);
    expect((await game())?.gameId).toBe(second.id);
  });

  it("not a game everybody walked away from", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    await advanceClock(TV.seenWithinMs - 1_000);
    expect((await game())?.gameId).toBe(table.id);
    await advanceClock(2_000);
    expect(await game()).toBeNull();
  });

  it("a finished game keeps the screen for its result, then lets it go", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    await runUntil(table, (v) => v.phase === "complete");
    await query(`update crowd_sourced_seats set live = false where game_id = $1`, [table.id]);
    const over = await game();
    expect(over?.view.phase).toBe("complete");
    expect(endShot(over!.view)?.title).toMatch(/ win$/);
    await advanceClock(TV.finalMs + 1_000);
    expect(await game()).toBeNull();
  });

  it("a game called off is never shown", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    await query(`update crowd_sourced_games set phase = 'abandoned', ended_at = public.test_now() where id = $1`, [table.id]);
    expect(await game()).toBeNull();
  });
});

describe("a lobby on the TV (TV plan Phase 3, D8)", () => {
  it("shows while no game is in play, with its join code", async () => {
    const table = await seatPlayers([1], [2]);
    const tv = await game();
    expect(tv?.gameId).toBe(table.id);
    expect(tv?.view.phase).toBe("lobby");
    expect(tv?.joinCode).toBe(table.code);
  });

  it("the oldest open lobby", async () => {
    const first = await seatPlayers([1], [2]);
    await advanceClock(1_000);
    await seatPlayers([3], [4]);
    expect((await game())?.gameId).toBe(first.id);
  });

  it("never one with Show on TV off, nor one everybody walked away from", async () => {
    const off = await seatPlayers([1], [2]);
    await api.act(1, off.id, { type: "tv", show: false });
    expect(await game()).toBeNull();
    const table = await seatPlayers([3], [4]);
    expect((await game())?.gameId).toBe(table.id);
    await advanceClock(TV.seenWithinMs + 1_000);
    expect(await game()).toBeNull();
  });

  it("a game in play comes first, even a newer one; its result, then the lobby", async () => {
    const lobby = await seatPlayers([1], [2]);
    await advanceClock(1_000);
    const played = await seatPlayers([3], [4]);
    await startGame(played);
    expect((await game())?.gameId).toBe(played.id);
    await runUntil(played, (v) => v.phase === "complete");
    await passTime(lobby, 0);
    expect((await game())?.gameId).toBe(played.id);
    await passTime(lobby, TV.finalMs + 1_000);
    expect((await game())?.gameId).toBe(lobby.id);
  });

  it("follows a rematch's lobby once the winner has had the screen (D14)", async () => {
    const played = await seatPlayers([3], [4]);
    await startGame(played);
    await runUntil(played, (v) => v.phase === "complete");
    await query(`update crowd_sourced_seats set live = false where game_id = $1`, [played.id]);
    expect((await game())?.gameId).toBe(played.id);
    const lobby = await seatPlayers([1], [2]);
    expect((await game())?.gameId).toBe(played.id);
    await passTime(lobby, TV.celebrateMs + 1_000);
    const tv = await game();
    expect([tv?.gameId, tv?.joinCode]).toEqual([lobby.id, lobby.code]);
  });

  it("stays with a rematch that has started, instead of going back to the old result (D14)", async () => {
    const played = await seatPlayers([3], [4]);
    await startGame(played);
    await runUntil(played, (v) => v.phase === "complete");
    await query(`update crowd_sourced_seats set live = false where game_id = $1`, [played.id]);
    await advanceClock(5_000);
    const rematch = await seatPlayers([1], [2]);
    await startGame(rematch);
    expect((await game())?.gameId).toBe(rematch.id);
  });

  it("a game already being played doesn't cut the winner short", async () => {
    const first = await seatPlayers([3], [4]);
    await startGame(first);
    await advanceClock(1_000);
    const other = await seatPlayers([1], [2]);
    await startGame(other);
    await runUntil(first, (v) => v.phase === "complete");
    await passTime(other, 0);
    expect((await game())?.gameId).toBe(first.id);
  });

  it("the join code leaves the TV once the game starts", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const tv = await game();
    expect(tv?.joinCode).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(table.code);
  });
});

describe("the TV channel (D3)", () => {
  const toTv = () => world.tvSent;
  const toPhones = () => world.sent.filter((s) => s.topic.startsWith("crowd-sourced:game:"));
  const withoutClock = (value: unknown): unknown => ({ ...(value as object), serverNowMs: 0 });

  it("every change to a game on TV is sent on a private channel, as the TV's own read", async () => {
    const table = await seatPlayers([1], [2]);
    const lobby = await game();
    expect(toTv().at(-1)?.payload).toEqual({ ...lobby, serverNowMs: toTv().at(-1)?.payload.serverNowMs });
    await startGame(table);
    const read = await game();
    const last = toTv().at(-1);
    expect(last?.isPrivate).toBe(true);
    expect(last?.event).toBe(TV_EVENT);
    expect(last?.topic).toBe(read?.channel);
    expect(withoutClock(last?.payload)).toEqual(withoutClock(read));
  });

  it("its name fits the listen policy and gives nothing away", async () => {
    const table = await seatPlayers([1], [2]);
    const tv = await game();
    const [row] = await query<{ channel_key: string; team_channel_keys: Record<string, string> }>(
      `select channel_key, team_channel_keys from crowd_sourced_games where id = $1`, [table.id],
    );
    expect(tv?.channel).toMatch(/^crowd-sourced:tv:[A-Za-z0-9_-]{24}$/);
    for (const secret of [table.id, row.channel_key, ...Object.values(row.team_channel_keys)]) {
      expect(tv?.channel).not.toContain(secret);
    }
  });

  it("follows a whole game: one send per change, never a key, the code only in the lobby", async () => {
    const table = await seatPlayers([1, 3], [2, 4]);
    world.sent = [];
    world.tvSent = [];
    await startGame(table);
    await runUntil(table, (v) => v.phase === "complete");
    const [row] = await query<{ channel_key: string; team_channel_keys: Record<string, string> }>(
      `select channel_key, team_channel_keys from crowd_sourced_games where id = $1`, [table.id],
    );
    const sends = toTv();
    expect(sends.length).toBeGreaterThan(20);
    expect(sends.length).toBe(toPhones().length);
    for (const send of sends) {
      const text = JSON.stringify(send.payload);
      for (const secret of [row.channel_key, ...Object.values(row.team_channel_keys)]) expect(text).not.toContain(secret);
      expect(text).not.toMatch(/SECRETSOURCE|suggestions|seed/);
      expect(send.payload.joinCode).toBeNull();
    }
    expect((sends.at(-1)?.payload.view as PublicView).phase).toBe("complete");
  });

  it("nothing while Show on TV is off; turning it off tells the TV to look again", async () => {
    const table = await seatPlayers([1], [2]);
    world.tvSent = [];
    await api.act(1, table.id, { type: "tv", show: false });
    expect(toTv()).toEqual([{ topic: tvChannelOf(table.id), event: TV_EVENT, payload: { kind: "off", gameId: table.id }, isPrivate: true }]);
    world.sent = [];
    world.tvSent = [];
    await startGame(table);
    await runUntil(table, (v) => v.phase === "tip_off");
    expect(toPhones().length).toBeGreaterThan(0);
    expect(toTv()).toEqual([]);
  });
});

describe("Show on TV", () => {
  it("is on unless the host turns it off, in the lobby", async () => {
    const table = await seatPlayers([1], [2]);
    expect((await api.view(1, table.id)).body.showOnTv).toBe(true);
    expect((await api.act(2, table.id, { type: "tv", show: false })).body.code).toBe("not_host");
    const off = await api.act(1, table.id, { type: "tv", show: false });
    expect(off.status).toBe(200);
    expect(off.body.showOnTv).toBe(false);
    expect((await api.view(2, table.id)).body.showOnTv).toBe(false);
    await startGame(table);
    expect(await game()).toBeNull();
    expect((await api.act(1, table.id, { type: "tv", show: true })).body.code).toBe("started");
  });

  it("is refused without a yes or no", async () => {
    const table = await seatPlayers([1], [2]);
    expect((await api.act(1, table.id, { type: "tv", show: "yes" })).status).toBe(400);
  });
});

describe("what the TV is told", () => {
  it("the public view and names only: no hidden answer, source, code or channel", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await startGame(table);
    const tv = await game();
    const sent = JSON.stringify(tv);
    // The TV view: the round's guesses (none yet) and the MVP (only at the end), TV plan Phase 2.
    expect(tv?.view.log).toEqual([]);
    expect(tv?.view.mvp).toBeNull();
    for (const board of await secretBoards(table.id)) {
      for (const answer of board.answers) expect(sent).not.toContain(`"${answer.label}"`);
    }
    const [row] = await query<{ code: string; channel_key: string }>(`select code, channel_key from crowd_sourced_games where id = $1`, [table.id]);
    expect(sent).not.toContain(row.code);
    expect(sent).not.toContain(row.channel_key);
    expect(sent).not.toMatch(/SECRETSOURCE|suggestions|seed/);
    expect(Object.values(tv?.people ?? {}).map((p) => p.name).sort()).toEqual(["Player 1", "Player 2", "Player 3"]);
  });

  it("marks nobody present and changes nothing", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const before = await query(`select g.version, s.last_seen_at from crowd_sourced_games g join crowd_sourced_seats s on s.game_id = g.id order by s.seat_id`);
    await advanceClock(5_000);
    await game();
    expect(await query(`select g.version, s.last_seen_at from crowd_sourced_games g join crowd_sourced_seats s on s.game_id = g.id order by s.seat_id`)).toEqual(before);
  });

  it("keys and polls a whole game without the turn or the clock", async () => {
    const table = await seatPlayers([1, 3], [2, 4]);
    await startGame(table);
    let polled = 0;
    let view: PublicView = (await api.view(1, table.id)).body.view;
    for (let guard = 0; guard < 120 && view.phase !== "complete"; guard += 1) {
      const tv = await game();
      if (tv) {
        polled += 1;
        expect(tvScreenKey(tv)).not.toContain(tv.view.phaseKey);
        expect(tvPollMs(tv)).toBeGreaterThanOrEqual(TV.pollMs);
      }
      view = await runUntil(table, (v) => v.version > view.version);
    }
    expect(polled).toBeGreaterThan(20);
  });
});

describe("the switches", () => {
  it("off everywhere: the TV reads nothing", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    const table = await seatPlayers([1], [2]).catch(() => null);
    expect(table).toBeTruthy();
    world.calls = [];
    expect(await getCrowdSourcedTv("v1")).toBeNull();
    expect(world.calls).toEqual([]);
  });

  it("a hidden bar shows it only on rehearsal, like its phones", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "true");
    const table = await seatPlayers([30], [31]);
    await startGame(table);
    expect((await game("hidden"))?.gameId).toBe(table.id);
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
    expect(await game("hidden")).toBeNull();
  });
});

describe("a game night", () => {
  const MIN = 60_000;
  const schedule = async (startInMs: number): Promise<void> => {
    const start = Math.floor(((await serverNow()) + startInMs) / 1000) * 1000;
    await world.db?.exec(`reset role`);
    await query(
      `insert into crowd_sourced_schedules (id, venue_id, title, start_time, timezone, recurring_type, window_minutes)
       values ($1, 'v1', 'Game night', to_timestamp($2::bigint / 1000.0), 'America/New_York', 'none', $3)`,
      [uid(9001), start, NIGHT.windowMinutes],
    );
    await world.db?.exec(`set role service_role`);
  };
  const sit = async (n: number): Promise<void> => {
    const { POST } = await import("@/app/api/crowd-sourced/night/route");
    await POST(api.raw.post({ userId: uid(n), type: "sit", team: null }));
  };

  it("comes first, as names and totals; only with the prize switch", async () => {
    const pickup = await seatPlayers([1], [2]);
    await startGame(pickup);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
    await schedule(5 * MIN);
    await sit(5);
    await sit(6);
    const tv = await getCrowdSourcedTv("v1");
    expect(tv?.kind).toBe("night");
    if (tv?.kind !== "night") return;
    expect(tv.phase).toBe("waiting");
    expect(tv.teams.map((t) => t.players)).toEqual([["Player 5"], ["Player 6"]]);
    expect(JSON.stringify(tv)).not.toMatch(/memberId|gameId|seed|channel/);
    // A team's chosen name, never who chose it (D144).
    const { POST } = await import("@/app/api/crowd-sourced/night/route");
    const [{ id }] = await query<{ id: string }>(`select id from crowd_sourced_nights`);
    expect((await POST(api.raw.post({ userId: uid(5), type: "name", nightId: id, name: "Back Row" }))).status).toBe(200);
    const named = await getCrowdSourcedTv("v1");
    expect(named?.kind === "night" && named.teams.map((t) => t.name)).toContain("Back Row");
    expect(JSON.stringify(named)).not.toMatch(/namer|named/);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
    expect((await game())?.gameId).toBe(pickup.id);
  });
});
