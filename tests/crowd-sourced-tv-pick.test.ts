import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceClock, api, closeWorld, openWorld, passTime, query, runUntil, seatPlayers, serverNow, startGame, uid, world, type Table,
} from "./helpers/crowdSourcedServer";
import { CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import { getCrowdSourcedTv, readCrowdSourcedChannel } from "@/lib/crowdSourced/server/tv";
import { NO_GROUP_GAMES } from "@/lib/tvGroupGames";

// The Crowd Sourced channel: which games it lists, and the one somebody picked (docs/tv-channels-plan.md Phase 5), on the
// real SQL.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));

const channel = async (pick: Table | string | null = null, venue = "v1") => {
  const read = await readCrowdSourcedChannel(venue, pick === null || typeof pick === "string" ? pick : pick.id);
  const groups = read.groupGames ?? NO_GROUP_GAMES;
  return { ...read, ...groups, ids: groups.games.map((g) => g.id) };
};
/** Shown and picked, the pair the TV follows. */
const follow = async (pick: Table | string | null, venue?: string) => {
  const { shownId, pickedId } = await channel(pick, venue);
  return [shownId, pickedId];
};
const play = async (regulars: number[], walkIns: number[]): Promise<Table> => {
  const table = await seatPlayers(regulars, walkIns);
  await startGame(table);
  await advanceClock(1_000);
  return table;
};
/** Everyone at these tables is still there, `ms` later. */
const later = async (ms: number, ...tables: Table[]) => {
  await advanceClock(ms);
  for (const table of tables) await passTime(table, 0);
};
const finish = (table: Table) => runUntil(table, (v) => v.phase === "complete");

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

describe("the list (C9)", () => {
  it("every game and lobby here, oldest first, by team and player names", async () => {
    const first = await seatPlayers([1, 2], [3]);
    await api.act(1, first.id, { type: "name_team", name: "Corner Booth" });
    await advanceClock(1_000);
    const second = await play([4], [5]);
    await play([20], [21]);
    const { games, shownId, pickedId } = await channel();
    expect(games).toEqual([
      { id: first.id, status: "lobby", teams: [{ name: "Corner Booth", players: ["Player 1", "Player 2"] }, { name: "Walk-Ins", players: ["Player 3"] }] },
      { id: second.id, status: "playing", teams: [{ name: "Regulars", players: ["Player 4"] }, { name: "Walk-Ins", players: ["Player 5"] }] },
    ]);
    // No pick: today's rule, a game in play before a lobby (C7).
    expect([shownId, pickedId]).toEqual([second.id, null]);
    // A lobby that starts keeps its place.
    await startGame(first);
    expect((await channel()).ids).toEqual([first.id, second.id]);
  });

  it("carries no code, key, answer or player id", async () => {
    const lobby = await seatPlayers([1], [2]);
    const playing = await play([3], [4]);
    const { groupGames } = await channel(playing);
    const sent = JSON.stringify(groupGames);
    const keys = await query<{ code: string; channel_key: string }>(`select code, channel_key from crowd_sourced_games`);
    for (const { code, channel_key } of keys) {
      expect(sent).not.toContain(`"${code}"`);
      expect(sent).not.toContain(channel_key);
    }
    expect(sent).not.toContain(lobby.code);
    for (const n of [1, 2, 3, 4]) expect(sent).not.toContain(uid(n));
    const { data } = await (await import("./helpers/crowdSourcedServer")).fakeAdmin.rpc("crowd_sourced_tv_pick", {
      p_venue_id: "v1", p_away_ms: 45_000, p_final_ms: 60_000, p_nights: false, p_game_id: null, p_pick_away_ms: 120_000,
    });
    for (const game of (data as { games: object[] }).games) expect(Object.keys(game).sort()).toEqual(["id", "phase", "seats", "team_names"]);
  });

  it("at most 8", async () => {
    for (let n = 1; n <= 9; n += 1) {
      expect((await api.create(n)).status).toBeLessThan(300);
      await advanceClock(10);
    }
    expect((await channel()).games).toHaveLength(8);
  });

  it("drops a finished game, but shows its result; nothing on is an empty list", async () => {
    expect(await channel()).toMatchObject({ tv: null, openHere: true, ...NO_GROUP_GAMES });
    const table = await play([1], [2]);
    await finish(table);
    expect(await channel()).toMatchObject({ games: [], shownId: table.id, pickedId: null });
  });

  it("with no pick, the channel shows what Auto's read does", async () => {
    const lobby = await seatPlayers([1], [2]);
    expect((await channel()).tv).toMatchObject({ gameId: lobby.id, joinCode: lobby.code });
    const playing = await play([3], [4]);
    const { tv } = await channel();
    const auto = await getCrowdSourcedTv("v1");
    expect({ ...tv, serverNowMs: 0 }).toEqual({ ...auto, serverNowMs: 0 });
    expect((await channel()).shownId).toBe(playing.id);
  });
});

describe("a pick (C10, C14, C15)", () => {
  it("shows the later game, or a lobby while another group plays", async () => {
    const first = await play([1], [2]);
    const second = await play([3], [4]);
    const lobby = await seatPlayers([5], [6]);
    expect(await follow(null)).toEqual([first.id, null]);
    expect(await follow(second)).toEqual([second.id, second.id]);
    const picked = await channel(lobby);
    expect([picked.shownId, picked.pickedId]).toEqual([lobby.id, lobby.id]);
    expect(picked.tv).toMatchObject({ joinCode: lobby.code });
    // Its lobby starts: the same game, still picked, and the code is off the TV.
    await startGame(lobby);
    const started = await channel(lobby);
    expect([started.shownId, started.pickedId]).toEqual([lobby.id, lobby.id]);
    expect(started.tv).toMatchObject({ joinCode: null });
  });

  it("never a hidden game, by list or by id", async () => {
    const shown = await play([1], [2]);
    const hidden = await seatPlayers([3], [4]);
    await api.act(3, hidden.id, { type: "tv", show: false });
    for (const step of ["lobby", "playing", "complete"]) {
      if (step === "playing") await startGame(hidden);
      if (step === "complete") await finish(hidden);
      await later(0, shown);
      const read = await channel(hidden);
      expect([read.shownId, read.pickedId], step).toEqual([shown.id, null]);
      expect(JSON.stringify(read), step).not.toMatch(new RegExp(`${hidden.id}|Player 3|Player 4`));
    }
  });

  it("never another bar's game, a random id or a game called off", async () => {
    const here = await play([1], [2]);
    const there = await play([20], [21]);
    expect(await follow(there)).toEqual([here.id, null]);
    expect(await follow(uid(12345))).toEqual([here.id, null]);
    const off = await play([3], [4]);
    await query(`update crowd_sourced_games set phase = 'abandoned', ended_at = public.test_now() where id = $1`, [off.id]);
    expect(await follow(off)).toEqual([here.id, null]);
  });

  it("outlives 46 s of silence, unlike one nobody picked, but not 121 s", async () => {
    const quiet = await play([3], [4]);
    const other = await play([1], [2]);
    await passTime(quiet, 0);
    await later(46_000, other);
    expect((await channel()).ids).toEqual([other.id]);
    const picked = await channel(quiet);
    expect([picked.shownId, picked.pickedId, picked.ids]).toEqual([quiet.id, quiet.id, [quiet.id, other.id]]);
    await later(75_000, other);
    const gone = await channel(quiet);
    expect([gone.shownId, gone.pickedId, gone.ids]).toEqual([other.id, null, [other.id]]);
  });
});

describe("after the picked game (C8)", () => {
  /** A picked game that has just finished while another group plays on. */
  const finished = async () => {
    const other = await play([1], [2]);
    const picked = await play([3], [4]);
    await finish(picked);
    await later(0, other);
    return { other, picked };
  };
  const endedAgo = async (table: Table): Promise<number> => {
    const [{ ms }] = await query<{ ms: string }>(`select crowd_sourced_ms(ended_at) ms from crowd_sourced_games where id = $1`, [table.id]);
    return (await serverNow()) - Number(ms);
  };

  it("its result keeps the screen to 59 s, then the pick ends", async () => {
    const { other, picked } = await finished();
    await later(59_000 - (await endedAgo(picked)), other);
    expect(await follow(picked)).toEqual([picked.id, picked.id]);
    await later(2_000, other);
    expect(await follow(picked)).toEqual([other.id, null]);
  });

  it("the winner first, then the rematch's lobby, which becomes the pick", async () => {
    const { other, picked } = await finished();
    const rematch = await seatPlayers([4], [5]);
    // The TV is told to keep asking for the finished game, so the lobby can't cut the winner short on the next poll.
    expect(await follow(picked)).toEqual([picked.id, picked.id]);
    await later(TV.celebrateMs + 1_000, other, rematch);
    expect(await follow(picked)).toEqual([rematch.id, rematch.id]);
    expect(await follow(rematch)).toEqual([rematch.id, rematch.id]);
    await startGame(rematch);
    expect(await follow(rematch)).toEqual([rematch.id, rematch.id]);
  });

  it("a rematch that has started takes over at once", async () => {
    const { picked } = await finished();
    const rematch = await play([3], [4]);
    expect(await follow(picked)).toEqual([rematch.id, rematch.id]);
  });

  it("a new game with nobody from it, or hidden, is not followed", async () => {
    const { other, picked } = await finished();
    const strangers = await seatPlayers([5], [6]);
    const hidden = await seatPlayers([3], [4]);
    await api.act(3, hidden.id, { type: "tv", show: false });
    await later(TV.celebrateMs + 1_000, other, strangers, hidden);
    expect(await follow(picked)).toEqual([picked.id, picked.id]);
    await startGame(strangers);
    expect(await follow(picked)).toEqual([picked.id, picked.id]);
  });
});

describe("game nights and the switches", () => {
  it("a night's own game is never listed or picked, and a night on screen lists nothing (C13)", async () => {
    const pickup = await play([1], [2]);
    const nights = await play([3], [4]);
    await world.db?.exec(`reset role`);
    const start = Math.floor((await serverNow()) / 1000) * 1000;
    await query(
      `insert into crowd_sourced_schedules (id, venue_id, title, start_time, timezone, recurring_type, window_minutes)
       values ($1, 'v1', 'Game night', to_timestamp($2::bigint / 1000.0), 'America/New_York', 'none', 120)`,
      [uid(9001), start],
    );
    await world.db?.exec(`set role service_role`);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
    const { POST } = await import("@/app/api/crowd-sourced/night/route");
    for (const n of [5, 6]) await POST(api.raw.post({ userId: uid(n), type: "sit", team: null }));
    const [night] = await query<{ id: string; state: { teams: { id: string }[] } }>(`select id, state from crowd_sourced_nights`);
    await query(
      `insert into crowd_sourced_night_games (game_id, night_id, round, regulars_team, walk_ins_team) values ($1, $2, 1, $3, $4)`,
      [nights.id, night.id, night.state.teams[0].id, night.state.teams[1].id],
    );
    const on = await channel(pickup);
    expect(on.tv?.kind).toBe("night");
    expect(on.groupGames).toEqual(NO_GROUP_GAMES);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
    const off = await channel(nights);
    expect([off.shownId, off.pickedId, off.ids]).toEqual([pickup.id, null, [pickup.id]]);
  });

  it("off everywhere reads nothing; off at this bar lists nothing", async () => {
    const table = await play([1], [2]);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    world.calls = [];
    expect(await channel(table)).toMatchObject({ tv: null, openHere: false, ...NO_GROUP_GAMES });
    expect(world.calls).toEqual([]);
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "true");
    expect(await channel(table)).toMatchObject({ tv: null, openHere: false, ...NO_GROUP_GAMES });
    expect(world.calls).toEqual(["crowd_sourced_tv_pick"]);
  });

  it("marks nobody present and changes nothing", async () => {
    const table = await play([1], [2]);
    const all = `select g.version, s.last_seen_at from crowd_sourced_games g join crowd_sourced_seats s on s.game_id = g.id order by s.seat_id`;
    const before = await query(all);
    await advanceClock(5_000);
    await channel(table);
    expect(await query(all)).toEqual(before);
  });
});
