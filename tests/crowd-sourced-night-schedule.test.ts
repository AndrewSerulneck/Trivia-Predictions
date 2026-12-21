import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";

// Partners schedule game nights like any Group Game, and players are told (docs/crowd-sourced-plan.md Phase 13).
vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  from: vi.fn(), rpc: vi.fn(), rows: [] as Record<string, unknown>[], log: [] as [string, ...unknown[]][], error: null as { message: string } | null,
  underWay: false, refuse: false,
  auth: vi.fn(), prizes: [] as Record<string, unknown>[], retire: vi.fn(), pay: vi.fn(), cbList: vi.fn(), cbGet: vi.fn(), ltList: vi.fn(), announce: vi.fn(), send: vi.fn(), disable: vi.fn(),
}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: db.from, rpc: db.rpc } }));
vi.mock("@/lib/requireOwnerAuth", () => ({ requireOwnerAuth: db.auth }));
vi.mock("@/lib/categoryBlitzSchedules", () => ({ listSchedules: db.cbList, getSchedule: db.cbGet, createSchedule: vi.fn(), updateSchedule: vi.fn(), deleteSchedule: vi.fn() }));
vi.mock("@/lib/categoryBlitz", () => ({ abandonVenueAutoSession: vi.fn() }));
vi.mock("@/lib/liveShowdownAdmin", () => ({ listAdminLiveShowdownSchedules: db.ltList, createAdminLiveShowdownSchedule: vi.fn(), updateAdminLiveShowdownSchedule: vi.fn(), deleteAdminLiveShowdownSchedule: vi.fn() }));
// What a change does to the Prize pinned to the night is tests/night-prize-awards.test.ts.
vi.mock("@/lib/challengeCampaigns", () => ({ listChallengeCampaigns: async () => db.prizes, updateChallengeCampaign: db.retire }));
vi.mock("@/lib/nightPrizeAwards", () => ({ payNightPrizes: db.pay }));
vi.mock("@/lib/push/fcm", () => ({ isPushSendingConfigured: () => true, sendPushMessages: db.send }));
vi.mock("@/lib/push/devices", () => ({ disablePushDevices: db.disable }));
vi.mock("@/lib/venueDisplayName", () => ({ getVenueDisplayName: async () => "Pacific Street" }));
vi.mock("@/lib/liveShowdownEngine", () => ({ findStartingOccurrences: vi.fn(async () => []) }));

const { GET, POST } = await import("@/app/api/owner/schedule/route");
const { PATCH, DELETE } = await import("@/app/api/owner/schedule/[id]/route");
const { sendNightStartPushes } = await import("@/lib/push/nightReminders");
const impact = await import("@/app/api/owner/schedule/[id]/cancel-impact/route");
const { listOwnerSchedules } = await import("@/lib/ownerSchedule");

const START = "2026-12-11T01:00:00.000Z"; // Thu Dec 10, 8 PM in New York
const row = (more: Record<string, unknown> = {}) => ({
  id: "n1", venue_id: "v1", title: "Crowd Sourced", start_time: START, timezone: "America/New_York", recurring_type: "none",
  recurring_days: [], window_minutes: NIGHT.windowMinutes, is_active: true, created_at: START, updated_at: START, ...more,
});
/** A stand-in for the query builder: remembers what was asked, answers `db.rows`. */
const builder = (table: string) => {
  const answer = () => ({ data: db.rows, error: db.error });
  const single = async () => ({ data: db.rows[0] ?? null, error: db.error });
  const chain: Record<string, unknown> = { then: (done: (a: unknown) => unknown) => Promise.resolve(answer()).then(done) };
  for (const verb of ["select", "insert", "update", "eq", "order", "in", "is", "gte"]) {
    chain[verb] = (...args: unknown[]) => { db.log.push([`${table}.${verb}`, ...args]); return chain; };
  }
  return Object.assign(chain, { single, maybeSingle: single });
};
/** The database's answers to the night functions: one being played, and a change it refuses under its lock. */
const nightRpc = async (name: string, args: Record<string, unknown>) => {
  db.log.push([`rpc.${name}`, args]);
  if (name === "crowd_sourced_night_under_way") return { data: db.underWay, error: null };
  if (name !== "crowd_sourced_schedule_change") return { data: null, error: null };
  if (db.refuse && args.p_protect) return { data: { outcome: "under_way" }, error: null };
  return { data: { outcome: "changed", schedule: { ...row(), ...((args.p_change as Record<string, unknown> | null) ?? { is_active: false }) } }, error: null };
};
const changes = () => db.log.filter(([name]) => name === "rpc.crowd_sourced_schedule_change").map(([, args]) => args as { p_change: Record<string, unknown> | null; p_protect: boolean });
const asked = (verb: string) => db.log.filter(([name]) => name === `crowd_sourced_schedules.${verb}`).map(([, ...args]) => args);
const on = (value = "true") => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", value);
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", value);
};
const body = { venueId: "v1", title: "Game night", startTime: "2026-12-10T20:00", endTime: "2026-12-10T20:10", timezone: "America/New_York", gameType: "crowd_sourced", recurringType: "weekly", recurringDays: ["thu"] };
const send = async (handler: typeof POST, payload: unknown) => {
  const res = await handler(new Request("http://t/api/owner/schedule", { method: "POST", body: JSON.stringify(payload) }));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
const one = { params: Promise.resolve({ id: "n1" }) };

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(db, { rows: [], log: [], error: null, prizes: [], underWay: false, refuse: false });
  db.from.mockImplementation(builder);
  db.rpc.mockImplementation(nightRpc);
  db.auth.mockResolvedValue({ ownerId: "o1", venueIds: ["v1"] });
  db.cbList.mockResolvedValue([]);
  db.cbGet.mockResolvedValue(null);
  db.ltList.mockResolvedValue([]);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  on();
});
afterEach(() => vi.unstubAllEnvs());

describe("switched off", () => {
  for (const flag of ["NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED"]) {
    it(`${flag}: the game type doesn't exist, and its table is never read`, async () => {
      vi.stubEnv(flag, "");
      expect(await send(POST, body)).toEqual({ status: 400, body: { ok: false, error: "Invalid gameType." } });
      const list = await GET(new Request("http://t/api/owner/schedule?venueId=v1&gameType=crowd_sourced"));
      expect([list.status, await list.json()]).toEqual([400, { ok: false, error: "Invalid gameType." }]);
      await listOwnerSchedules("v1");
      expect((await PATCH(new Request("http://t", { method: "PATCH", body: "{}" }), one)).status).toBe(404);
      expect((await DELETE(new Request("http://t"), one)).status).toBe(404);
      expect(await sendNightStartPushes(Date.parse(START) - 60_000)).toBeNull();
      expect([db.from.mock.calls, db.rpc.mock.calls]).toEqual([[], []]);
    });
  }

  it("rehearsal alone shows partners nothing", async () => {
    on("");
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
    expect((await send(POST, body)).status).toBe(400);
  });
});

describe("scheduling one", () => {
  it("saves it at our length, whatever end the form sent", async () => {
    db.rows = [];
    db.from.mockImplementationOnce(builder).mockImplementation((table: string) => { db.rows = [row({ recurring_type: "weekly", recurring_days: ["thu"] })]; return builder(table); });
    const reply = await send(POST, body);
    expect(reply).toMatchObject({ status: 200, body: { schedule: { gameType: "crowd_sourced", endTime: new Date(Date.parse(START) + NIGHT.windowMinutes * 60_000).toISOString(), recurringType: "weekly" } } });
    expect(asked("insert")).toEqual([[{ venue_id: "v1", title: "Game night", start_time: START, timezone: "America/New_York", recurring_type: "weekly", recurring_days: ["thu"], window_minutes: NIGHT.windowMinutes }]]);
  });

  it("asks for days, refuses another owner's bar, and an end before its start", async () => {
    expect(await send(POST, { ...body, recurringDays: [] })).toMatchObject({ status: 400, body: { error: "Select at least one day for weekly recurring schedules." } });
    expect((await send(POST, { ...body, venueId: "v2" })).status).toBe(403);
    expect((await send(POST, { ...body, endTime: "2026-12-10T19:00" })).status).toBe(400);
    expect(asked("insert")).toEqual([]);
  });

  it("never over another game: our full length counts, not the form's", async () => {
    // A Category Blitz game an hour in.
    db.cbList.mockResolvedValue([{ id: "cb", venueId: "v1", title: "x", startTime: "2026-12-11T02:00:00.000Z", endTime: "2026-12-11T03:00:00.000Z", timezone: "America/New_York", recurringType: "none", recurringDays: [], windowMinutes: 60, isActive: true, createdAt: "", updatedAt: "" }]);
    expect((await send(POST, { ...body, recurringType: "none" })).status).toBe(409);
    expect(asked("insert")).toEqual([]);
  });

  it("and nothing else over it", async () => {
    db.rows = [row()];
    expect((await send(POST, { ...body, gameType: "category_blitz", startTime: "2026-12-10T21:00", endTime: "2026-12-10T22:00" })).status).toBe(409);
  });

  it("is on the partner's calendar with the others, in order", async () => {
    db.rows = [row()];
    db.cbList.mockResolvedValue([{ id: "cb", startTime: "2026-12-12T00:00:00.000Z" }]);
    expect((await listOwnerSchedules("v1")).map((s) => [s.id, s.gameType])).toEqual([["n1", "crowd_sourced"], ["cb", "category_blitz"]]);
    expect(asked("eq")).toContainEqual(["venue_id", "v1"]);
    expect((await listOwnerSchedules("v1", "crowd_sourced")).map((s) => s.id)).toEqual(["n1"]);
    expect((await listOwnerSchedules("v1", "live_trivia")).map((s) => s.id)).toEqual([]);
  });

  it("can be changed, and cancelled without being deleted", async () => {
    db.rows = [row()];
    const patch = await PATCH(new Request("http://t", { method: "PATCH", body: JSON.stringify({ ...body, gameType: "live_trivia", startTime: "2026-12-10T21:00", endTime: "2026-12-10T22:00" }) }), one);
    expect([patch.status, ((await patch.json()) as { schedule: { gameType: string } }).schedule.gameType]).toEqual([200, "crowd_sourced"]);
    expect(changes()[0]).toMatchObject({ p_change: { start_time: "2026-12-11T02:00:00.000Z", window_minutes: NIGHT.windowMinutes }, p_protect: false });
    expect(asked("update")).toEqual([]);
    db.log = [];
    const gone = await DELETE(new Request("http://t"), one);
    expect([gone.status, await gone.json()]).toEqual([200, { ok: true, rewardNotice: null }]);
    expect(changes()).toEqual([{ p_schedule_id: "n1", p_change: null, p_protect: false }]);
    db.rows = [row({ venue_id: "v2" })];
    expect((await DELETE(new Request("http://t"), one)).status).toBe(403);
  });

  describe("with a Prize pinned to it", () => {
    const patch = (more: Record<string, unknown> = {}) =>
      PATCH(new Request("http://t", { method: "PATCH", body: JSON.stringify({ ...body, recurringDays: ["thu"], ...more }) }), one);
    beforeEach(() => {
      db.rows = [row({ recurring_type: "weekly", recurring_days: ["thu"] })];
      db.prizes = [{ id: "p1", name: "Crowd Sourced Challenge", rewardDefinitionId: "crowd_sourced_challenge", isActive: true, winnerUserId: null, gameWinnerSlots: [{ scheduleId: "n1", weekday: "thu" }] }];
      db.pay.mockResolvedValue({ nights: 0, awarded: 0, errors: [] });
    });

    it("cancelling pays first, retires it, and tells the partner", async () => {
      const res = await DELETE(new Request("http://t"), one);
      expect([res.status, await res.json()]).toEqual([200, { ok: true, rewardNotice: "1 prize pinned to this game was retired because the game no longer runs." }]);
      expect(db.pay).toHaveBeenCalledWith({ venueId: "v1" });
      expect(db.retire.mock.calls).toEqual([[{ id: "p1", isActive: false }]]);
    });

    it("another day ends it; another time doesn't", async () => {
      expect(await (await patch({ startTime: "2026-12-10T21:00", endTime: "2026-12-10T22:00" })).json()).toMatchObject({ ok: true, rewardNotice: null });
      expect(db.retire).not.toHaveBeenCalled();
      expect(await (await patch({ recurringDays: ["fri"] })).json()).toMatchObject({ ok: true, rewardNotice: expect.stringContaining("1 prize pinned to this game was retired") });
      expect(db.retire.mock.calls).toEqual([[{ id: "p1", isActive: false }]]);
    });

    it("nothing changes while it is being played, or while it can't be paid", async () => {
      db.underWay = true;
      for (const res of [await DELETE(new Request("http://t"), one), await patch({ recurringDays: ["fri"] })]) {
        expect([res.status, await res.json()]).toEqual([409, { ok: false, error: "This game night has a prize and is being played. Try again when it's over." }]);
      }
      db.underWay = false;
      db.pay.mockResolvedValue({ nights: 1, awarded: 0, errors: [{ scope: "x", message: "y" }] });
      expect((await DELETE(new Request("http://t"), one)).status).toBe(409);
      expect([changes(), db.retire.mock.calls]).toEqual([[], []]);
    });

    it("the database refuses too, if the night began after the look: nothing is retired (F16)", async () => {
      db.refuse = true;
      for (const res of [await DELETE(new Request("http://t"), one), await patch({ startTime: "2026-12-10T21:00", endTime: "2026-12-10T22:00" })]) {
        expect([res.status, await res.json()]).toEqual([409, { ok: false, error: "This game night has a prize and is being played. Try again when it's over." }]);
      }
      expect(changes().map((c) => c.p_protect)).toEqual([true, true]);
      expect(db.retire).not.toHaveBeenCalled();
    });

    it("its title can change while it is played; without a Prize, anything can (F14)", async () => {
      db.underWay = true;
      expect((await patch({ title: "Quiz night" })).status).toBe(200);
      expect(changes()[0]).toMatchObject({ p_change: { title: "Quiz night" }, p_protect: true });
      db.prizes = [];
      db.log = [];
      expect((await patch({ startTime: "2026-12-10T21:00", endTime: "2026-12-10T22:00" })).status).toBe(200);
      expect(changes()[0].p_protect).toBe(false);
    });

    it("the partner is warned before either", async () => {
      const notice = async (res: Response) => ((await res.json()) as { notice: string | null }).notice;
      expect(await notice(await impact.GET(new Request("http://t"), one))).toBe("Also ends: Crowd Sourced Challenge.");
      const edit = (more: Record<string, unknown>) => impact.POST(new Request("http://t", { method: "POST", body: JSON.stringify({ ...body, ...more }) }), one);
      expect(await notice(await edit({ recurringDays: ["fri"] }))).toBe("Also ends: Crowd Sourced Challenge.");
      expect(await notice(await edit({ recurringDays: ["thu"] }))).toBeNull();
      expect([changes(), db.retire.mock.calls, db.pay.mock.calls]).toEqual([[], [], []]);
    });
  });
});

describe("Crowd Sourced starts soon", () => {
  const NOW = Date.parse(START) - 20 * 60_000;
  const token = { id: "d1", token: "tok", venue_id: "v1" };
  const phones = () => db.from.mockImplementation((table: string) => { const b = builder(table); const rows = table === "push_devices" ? [token] : [row()]; return Object.assign(b, { then: (done: (a: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done) }); });

  it("goes once to the bar's phones that want game pushes", async () => {
    phones();
    db.rpc.mockResolvedValue({ data: ["n1"], error: null });
    db.send.mockResolvedValue([{ ok: true }]);
    expect(await sendNightStartPushes(NOW)).toEqual({ upcoming: 1, claimed: 1, sent: 1, failed: 0 });
    expect(db.rpc).toHaveBeenCalledWith("crowd_sourced_claim_reminders", { p_ids: ["n1"], p_dates: ["2026-12-10"] });
    expect(db.send.mock.calls[0][0]).toEqual([{ deviceId: "d1", token: "tok", title: "Crowd Sourced starts soon", body: "8:00 PM at Pacific Street.", path: "/venue/v1?panel=games" }]);
    expect(db.log).toContainEqual(["push_devices.eq", "notify_games", true]);
  });

  it("not again, not early, not once it has begun", async () => {
    phones();
    db.rpc.mockResolvedValue({ data: [], error: null });
    expect(await sendNightStartPushes(NOW)).toEqual({ upcoming: 1, claimed: 0, sent: 0, failed: 0 });
    db.rpc.mockClear();
    expect(await sendNightStartPushes(Date.parse(START) - 31 * 60_000)).toMatchObject({ upcoming: 0 });
    expect(await sendNightStartPushes(Date.parse(START) + 1000)).toMatchObject({ upcoming: 0 });
    expect([db.rpc.mock.calls, db.send.mock.calls]).toEqual([[], []]);
  });

  it("forgets a phone that is gone", async () => {
    phones();
    db.rpc.mockResolvedValue({ data: ["n1"], error: null });
    db.send.mockResolvedValue([{ ok: false, dead: true }]);
    expect(await sendNightStartPushes(NOW)).toMatchObject({ sent: 0, failed: 1 });
    expect(db.disable).toHaveBeenCalledWith(["d1"], "fcm-dead-token");
  });

  it("a trouble is the sweep's to report: it throws", async () => {
    phones();
    db.rpc.mockResolvedValue({ data: null, error: { code: "X", message: "no" } });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(sendNightStartPushes(NOW)).rejects.toThrow();
    expect(db.send).not.toHaveBeenCalled();
  });
});
