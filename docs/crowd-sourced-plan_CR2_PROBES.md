# Crowd Sourced: the tests CR2 used

Evidence for the CR2 findings in `docs/crowd-sourced-plan.md` §11, kept so that CR2.1–CR2.5 don't have to rebuild it. They print
what happens instead of asserting it. To run one, save it in `tests/_cr2/` (the imports need that depth), run
`npx vitest run tests/_cr2/<file> --disable-console-intercept --testTimeout=60000`, and delete the folder afterwards. Each phase
turns its own scenario into a real test. Delete this file when the last of CR2.1–CR2.5 is done.

Which finding each test shows: A, K2 = F15 · B, B2, C = F14 · D = F16 · V = F17 · Y, E, F = F18 · U, U2, U3 = F19 · J, R, S, T = F20 ·
G = F21 · H = F22 · I = F23 · L, M, Q = F24 · X = F25 · O = F26 · W = F27 · CONTROL, N, P = nothing wrong (K is F15's
same-date case: a night that is over).

**CR2.1 (2026-12-02):** A, B, B2, C, D, K2 and X are now real tests (`tests/night-prize-awards.test.ts` "a partner's change while players are
there", `tests/api.crowd-sourced-nights.test.ts`). After the fix the probes print: A paid next week, B/B2/C refused and paid, K2 sits again. The D
and X probes here bypass the new paths (a raw update, a flag flip), so they still print the old outcome; the real tests use the real ones.

**CR2.3 (2026-12-02):** U, U2, U3 and W are now real tests (`tests/lib.crowdSourced.night.test.ts` "a quiet room", and the same names in
`tests/api.crowd-sourced-nights.test.ts`). After the fix the U probes play on, and U3 ends after 170 s. The W probe here leaves the phone unseen
for 5 minutes, longer than `seatWithinMs`, so it still sits out (as it should); the real W test locks it for one minute.

**CR2.4 (2026-12-02):** V, I, L, M and Q are now real tests (`tests/night-prize-awards.test.ts` "one sweep that sees two nights…", "a night
that can't be ended", "the wizard's nights" and "the hourly look"). After the fix V pays one person; I settles the other bar's night and the
partner's change goes through; L and M are retired by the hourly look (these probes don't run it: it needs `hourly: true`); Q offers 1, 0, 0, 0.

**CR2.2 (2026-12-02):** E, F, G, H and Y are now real tests (`tests/night-prize-awards.test.ts` "only people who answer count"). These probes
write summaries without `answers`, so after the fix they print nobody paid for every night; the real tests write each player's count.

The real start of each night is "now", so the date and weekday printed depend on the day they are run.

## nights.test.ts

```ts
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { NightPayload } from "@/lib/crowdSourced/nights/live";
import type { NightState } from "@/lib/crowdSourced/nights/shapes";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID } from "@/lib/crowdSourcedPrizes";
import type { OwnerSchedule } from "@/types";
import { advanceClock, api, closeWorld, openWorld, query, serverNow, uid, world } from "../helpers/crowdSourcedServer";

// Whole nights on the real routes, the real night SQL, the real sweep and the real award_cycle_winner. Only the campaigns
// are stubbed, and a game is ended by writing its summary (as tests/api.crowd-sourced-nights.test.ts does).
const eng = vi.hoisted(() => ({ prizes: [] as Record<string, unknown>[], updates: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("../helpers/crowdSourcedServer")).fakeAdmin }));
vi.mock("@/lib/challengeCampaigns", () => ({
  getCampaignCloseTimestampMs: () => null,
  listChallengeCampaigns: async () => eng.prizes.filter((p) => p.isActive).map((p) => ({ ...p })),
  updateChallengeCampaign: async (input: Record<string, unknown>) => {
    eng.updates.push(input);
    Object.assign(eng.prizes.find((p) => p.id === input.id) ?? {}, input);
  },
  awardCycleWinner: async (a: { campaign: { id: string }; userId: string; venueId: string; cycleStart: Date; pointsEarned: number; winnerQuota: number }) => {
    const { query: run } = await import("../helpers/crowdSourcedServer");
    return (await run<{ won: boolean; exhausted: boolean }>(
      `select * from award_cycle_winner($1, $2, $3, $4, $5, $6, null, null, now() + interval '7 days')`,
      [a.campaign.id, a.cycleStart.toISOString(), a.userId, a.venueId, a.pointsEarned, a.winnerQuota]))[0];
  },
}));
const { payNightPrizes } = await import("@/lib/nightPrizeAwards");
const { changeNight, previewNightChange } = await import("@/lib/nightPrizeCascade");

const [SCHEDULE, PRIZE, MIN, WEEK] = [uid(9001), uid(9201), 60_000, 7 * 86_400_000];
let start = 0;
const schedule = async (startInMs: number, type = "none"): Promise<void> => {
  start = Math.floor(((await serverNow()) + startInMs) / 1000) * 1000;
  await world.db?.exec(`reset role`);
  await query(`insert into crowd_sourced_schedules (id, venue_id, title, start_time, timezone, recurring_type, window_minutes)
     values ($1, 'v1', 'Game night', to_timestamp($2::bigint / 1000.0), 'America/New_York', $3, $4)`, [SCHEDULE, start, type, NIGHT.windowMinutes]);
  await world.db?.exec(`set role service_role`);
};
const weekday = (ms: number): string => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/New_York" }).format(new Date(ms)).toLowerCase().slice(0, 3);
const owner = (type: "none" | "weekly"): OwnerSchedule => ({
  id: SCHEDULE, venueId: "v1", title: "Night", startTime: new Date(start).toISOString(), endTime: new Date(start + 90 * MIN).toISOString(),
  timezone: "America/New_York", recurringType: type, recurringDays: [], windowMinutes: 90, isActive: true, gameType: "crowd_sourced", createdAt: "", updatedAt: "",
});
/** What PATCH /api/owner/schedule/[id] does once validated. */
const edit = async (type: "none" | "weekly", to: number, between?: () => Promise<void>): Promise<string> => {
  const change = { startTime: new Date(to).toISOString(), timezone: "America/New_York", recurringType: type, recurringDays: [] as string[] };
  const warned = await previewNightChange(owner(type), change);
  try {
    const { report } = await changeNight(owner(type), change, async () => {
      await between?.();
      await query(`update crowd_sourced_schedules set start_time = to_timestamp($2::bigint / 1000.0) where id = $1`, [SCHEDULE, to]);
    });
    return `allowed; warning=${warned}; retired=${report.deactivated.length + report.retiredForRecurrenceChange.length}`;
  } catch (error) {
    return `REFUSED: ${(error as Error).message}`;
  }
};
const prize = async (type: "none" | "weekly", more: Record<string, unknown> = {}): Promise<void> => {
  eng.prizes.push({ id: PRIZE, name: "Crowd Sourced Challenge", createdAt: new Date(start - 86_400_000).toISOString(), venueIds: ["v1"], isActive: true,
    winnerUserId: null, winCondition: "game_winner", rewardDefinitionId: CROWD_SOURCED_PRIZE_DEFINITION_ID, recurringType: type, winnerQuota: 5, minPlayers: null,
    gameWinnerSlots: [{ scheduleId: SCHEDULE, weekday: weekday(start) }], ...more });
};
interface Reply { status: number; body: NightPayload & { code: string } }
const post = async (n: number, body: Record<string, unknown>): Promise<Reply> => {
  const { POST } = await import("@/app/api/crowd-sourced/night/route");
  const r = await POST(api.raw.post({ userId: uid(n), ...body }));
  return { status: r.status, body: await r.json() as Reply["body"] };
};
const sit = (n: number, team: string | null = null): Promise<Reply> => post(n, { type: "sit", team });
const row = async () => (await query<{ id: string; phase: string; state: NightState; result: NightState["result"]; occurrence_date: string }>(`select * from crowd_sourced_nights order by starts_at desc`))[0];
const tick = async (n: number): Promise<Reply> => post(n, { type: "tick", nightId: (await row()).id });
const here = async (only?: number[]): Promise<void> => {
  const ids = only ? only.map(uid) : null;
  await query(`update crowd_sourced_night_members set last_seen_at = public.test_now(), rate_calls = 0 where live and ($1::uuid[] is null or user_id = any($1))`, [ids]);
  await query(`update crowd_sourced_seats set last_seen_at = public.test_now(), rate_calls = 0 where live and ($1::uuid[] is null or user_id = any($1))`, [ids]);
};
const pass = async (ms: number, only?: number[]): Promise<void> => { await advanceClock(ms); await here(only); };
/** The team in `best` gets 500, others 100. */
const endGames = async (best: string, more: Record<string, unknown> = {}): Promise<void> => {
  const games = await query<{ id: string; a: string; state: { seats: unknown[] } }>(`select g.id, n.regulars_team a, g.state from crowd_sourced_games g join crowd_sourced_night_games n on n.game_id = g.id where g.ended_at is null`);
  for (const g of games) {
    const first = g.a === best;
    const s = { phase: "complete", reason: "played", winners: [first ? "regulars" : "walk_ins"], scores: { regulars: first ? 500 : 100, walk_ins: first ? 100 : 500 }, closingPoints: { regulars: 10, walk_ins: 5 }, boardsFinished: 5, seats: g.state.seats, ...more };
    await query(`update crowd_sourced_games set phase = x.p, summary = x.s, ended_at = public.test_now() from (select $2::text p, $3::jsonb s) x where id = $1`, [g.id, s.phase, JSON.stringify(s)]);
    await query(`update crowd_sourced_seats set live = false where game_id = $1`, [g.id]);
  }
};
const nextRound = async (n: number, only?: number[]): Promise<Reply> => {
  let r = await tick(n);
  for (let i = 0; i < 6 && r.body.night?.phase === "break"; i += 1) { await pass(20_000, only); r = await tick(n); }
  return r;
};
const paid = async (): Promise<number[]> => (await query<{ w: string }>(`select winner_user_id::text w from challenge_cycle_winners order by n`)).map((r) => Number(r.w.slice(-12)));

beforeEach(async () => {
  Object.assign(eng, { prizes: [], updates: [] });
  for (const [k, v] of Object.entries({ NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true", NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED: "true", CROWD_SOURCED_REHEARSAL_ENABLED: "", SESSION_SECRET: "", VENUE_PRESENCE_ENFORCEMENT: "", CROWD_SOURCED_AI_JUDGE_OFF: "true" })) vi.stubEnv(k, v);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  await openWorld();
  const award = /create or replace function public\.award_cycle_winner\([\s\S]*?\n\$\$;/.exec(readFileSync("supabase/migrations/20261014010000_live_trivia_ranked_places.sql", "utf8"));
  await world.db?.exec(`reset role;
    alter table challenge_campaigns add win_condition text, add name text, add prize_type text, add prize_gift_certificate_amount numeric, add prize_kind text,
      add prize_menu_item text, add prize_menu_item_name text, add prize_discount_kind text, add prize_discount_value numeric, add prize_pos_value_cents int, add prize_pos_delivery text;
    create table challenge_cycle_winners(n serial, challenge_id uuid, cycle_start timestamptz, winner_user_id uuid references users(id) on delete set null, venue_id text,
      points_earned int, prize_type text, prize_gift_certificate_amount numeric, unique (challenge_id, cycle_start, winner_user_id));
    create table challenge_campaign_redemptions(challenge_id uuid, winner_user_id uuid, venue_id text, cycle_start timestamptz, prize_expires_at timestamptz, reward_name text,
      prize_type text, prize_gift_certificate_amount numeric, prize_kind text, prize_menu_item text, prize_menu_item_name text, prize_discount_kind text, prize_discount_value numeric,
      prize_pos_value_cents int, prize_pos_delivery text, unique (challenge_id, winner_user_id, cycle_start));
    ${award?.[0]}
    insert into challenge_campaigns(id, win_condition, name) values ('${PRIZE}', 'game_winner', 'x');
    grant all on challenge_cycle_winners, challenge_campaign_redemptions, challenge_campaigns to service_role; grant usage on sequence challenge_cycle_winners_n_seq to service_role;
    delete from crowd_sourced_boards;`);
  const { makeBoard } = await import("../helpers/crowdSourcedSim");
  for (let i = 1; i <= 64; i += 1) {
    const b = makeBoard(`b${i}`, [40, 25, 15, 8], { style: i % 2 ? "spicy" : "standard" });
    await query(`insert into crowd_sourced_boards (id, question, style, topic, people, answers) values ($1, $2, $3, $4, $5, $6)`, [b.id, b.question, b.style, b.topic, b.people, JSON.stringify(b.answers)]);
  }
  await world.db?.exec(`set role service_role`);
});
afterEach(async () => { await closeWorld(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

/** Two players, teams of one, first round started. */
const begin = async (type: "none" | "weekly", more: Record<string, unknown> = {}): Promise<[string, string]> => {
  await schedule(5 * MIN, type);
  await prize(type, more);
  const a = (await sit(1)).body.me?.team ?? "";
  const b = (await sit(2)).body.me?.team ?? "";
  await pass(5 * MIN);
  await tick(1);
  return [a, b];
};
const finishNight = async (best: string): Promise<void> => {
  for (let i = 0; i < 4; i += 1) { await endGames(best); await pass(10 * MIN); const r = await nextRound(1); if (r.body.night?.phase === "over") return; }
};

it("CONTROL: a whole night pays the winner", async () => {
  const [a] = await begin("weekly");
  await finishNight(a);
  const n = await row();
  console.log("CONTROL", n.phase, n.result?.reason, JSON.stringify(n.result?.standings), (await payNightPrizes())?.awarded, await paid());
});

it("A: one-off night, one team came, partner moves it a week: the Prize is gone", async () => {
  await schedule(5 * MIN, "none"); await prize("none");
  await sit(1);
  await pass(25 * MIN); await tick(1);
  console.log("A edit:", await edit("none", start + WEEK));
  await tick(1);
  console.log("A night:", (await row()).result?.reason, "sweep:", (await payNightPrizes())?.awarded, "prize active:", eng.prizes[0].isActive);
  // The new date, played by the same two.
  await advanceClock(start + WEEK - 5 * MIN - (await serverNow()));
  const a = (await sit(1)).body.me?.team ?? ""; await sit(2); await pass(5 * MIN); await tick(1);
  await finishNight(a);
  const n = await row();
  console.log("A next week:", n.occurrence_date, n.result?.reason, "paid:", (await payNightPrizes())?.awarded);
});

it("B: weekly, last round being played, partner moves the start date a week on", async () => {
  const [a] = await begin("weekly");
  for (let i = 0; i < 2; i += 1) { await endGames(a); await pass(10 * MIN); await nextRound(1); }
  console.log("B round:", (await row()).state.round, (await row()).phase, "edit:", await edit("weekly", start + WEEK));
  await endGames(a); await pass(1000); await tick(1);
  const n = await row();
  console.log("B after:", n.phase, n.result?.reason, JSON.stringify(n.result?.standings), "paid:", (await payNightPrizes())?.awarded);
});

it("B2: one-off, the same", async () => {
  const [a] = await begin("none");
  for (let i = 0; i < 2; i += 1) { await endGames(a); await pass(10 * MIN); await nextRound(1); }
  console.log("B2 edit:", await edit("none", start + WEEK));
  await endGames(a); await pass(1000); await tick(1);
  console.log("B2 after:", (await row()).result?.reason, "paid:", (await payNightPrizes())?.awarded, "active:", eng.prizes[0].isActive);
});

it("C: weekly, round 2 being played, partner makes it two hours earlier from next week", async () => {
  const [a] = await begin("weekly");
  await endGames(a); await pass(10 * MIN); await nextRound(1);
  console.log("C round:", (await row()).state.round, "edit:", await edit("weekly", start - 2 * 60 * MIN));
  await endGames(a); await pass(10 * MIN); await tick(1);
  const n = await row();
  console.log("C after:", n.phase, n.result?.reason, n.result?.standings.map((s) => s.finished), "paid:", (await payNightPrizes())?.awarded);
});

it("D: the night starts between changeNight's check and its write", async () => {
  await schedule(5 * MIN, "weekly"); await prize("weekly");
  const a = (await sit(1)).body.me?.team ?? ""; await sit(2); await pass(5 * MIN);
  const change = null;
  const r = await changeNight(owner("weekly"), change, async () => {
    await tick(1); // the round starts here
    await query(`update crowd_sourced_schedules set is_active = false where id = $1`, [SCHEDULE]);
  });
  console.log("D retired:", r.report.deactivated.length, "night:", (await row()).phase);
  await endGames(a); await tick(1);
  console.log("D after:", (await row()).result?.reason, "paid:", (await payNightPrizes())?.awarded);
});

it("E: two real players and eight who sat down and shut the page meet a minimum of ten", async () => {
  await schedule(5 * MIN, "weekly"); await prize("weekly", { minPlayers: 10, winnerQuota: 10 });
  const a = (await sit(1)).body.me?.team ?? ""; const b = (await sit(2)).body.me?.team ?? "";
  await pass(4 * MIN);
  for (const n of [3, 4, 5, 6]) await sit(n, a);
  for (const n of [7, 8, 9, 10]) await sit(n, b);
  await pass(MIN, [1, 2]); await tick(1);
  console.log("E started:", (await row()).phase, "seats:", (await query(`select 1 from crowd_sourced_seats`)).length);
  for (let i = 0; i < 4; i += 1) { await endGames(a); await pass(10 * MIN, [1, 2]); const r = await nextRound(1, [1, 2]); if (r.body.night?.phase === "over") break; }
  console.log("E games:", JSON.stringify(await query(`select right(user_id::text, 2) u, games, live from crowd_sourced_night_members order by 1`)));
  console.log("E result:", (await row()).result?.reason, "paid:", (await payNightPrizes())?.awarded, await paid());
});

it("F: gone home after one answer-less minute of round 2, never tapped Leave: paid. Tapped Leave: not", async () => {
  await schedule(5 * MIN, "weekly"); await prize("weekly");
  const a = (await sit(1)).body.me?.team ?? ""; await sit(2); await sit(3, a); await sit(4, a);
  await pass(5 * MIN); await tick(1);
  await endGames(a); await pass(10 * MIN); await nextRound(1);
  await post(4, { type: "leave", nightId: (await row()).id });
  for (let i = 0; i < 3; i += 1) { await endGames(a); await pass(10 * MIN, [1, 2]); const r = await nextRound(1, [1, 2]); if (r.body.night?.phase === "over") break; }
  console.log("F games:", JSON.stringify(await query(`select right(user_id::text, 2) u, games, live from crowd_sourced_night_members order by 1`)), "paid:", (await payNightPrizes()) && (await paid()));
});

it("G: sat down early, played nothing, hopped onto the leaders after round 1: takes the last Prize from a founder", async () => {
  await schedule(5 * MIN, "weekly"); await prize("weekly", { winnerQuota: 2 });
  await sit(9); // makes a team of their own, then goes quiet
  const a = (await sit(1)).body.me?.team ?? ""; await sit(2); await sit(3, a);
  await pass(5 * MIN, [1, 2, 3]); await tick(1);
  await endGames(a); await pass(10 * MIN, [1, 2, 3]);
  console.log("G hop:", (await sit(9, a)).status);
  await here(); await nextRound(1);
  for (let i = 0; i < 3; i += 1) { await endGames(a); await pass(10 * MIN); const r = await nextRound(1); if (r.body.night?.phase === "over") break; }
  console.log("G games:", JSON.stringify(await query(`select right(user_id::text, 2) u, games from crowd_sourced_night_members order by joined_at`)), "paid:", (await payNightPrizes()) && (await paid()));
});

it("H: a loser deletes their account before the sweep: below the minimum, the winners get nothing", async () => {
  const [a] = await begin("weekly", { minPlayers: 2 });
  await finishNight(a);
  await world.db?.exec(`reset role`); await query(`delete from users where id = $1`, [uid(2)]); await world.db?.exec(`set role service_role`);
  console.log("H paid:", (await payNightPrizes())?.awarded);
});

it("I: one bar's night that can't be read stops every other bar's night from ending, and a partner's change elsewhere", async () => {
  const [a] = await begin("weekly");
  await endGames(a);
  await world.db?.exec(`reset role`);
  await query(`insert into crowd_sourced_schedules (id, venue_id, title, start_time, window_minutes) values ($1, 'v2', 'x', public.test_now() - interval '10 hours', 90)`, [uid(9002)]);
  await query(`insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state)
    values ($1, $2, 'v2', '2026-01-01', public.test_now() - interval '10 hours', public.test_now() - interval '9 hours', 'k', 1, 'waiting', '{}')`, [uid(9301), uid(9002)]);
  await world.db?.exec(`set role service_role`);
  await advanceClock(4 * 60 * MIN);
  const r = await payNightPrizes();
  console.log("I sweep:", JSON.stringify(r), "this bar's night:", (await query(`select venue_id, phase from crowd_sourced_nights order by venue_id`)));
  await query(`update crowd_sourced_nights set phase = 'waiting' where venue_id = 'v1'`);
  console.log("I edit at v1:", await edit("weekly", start + 86_400_000));
});

it("J: the bar's Wi-Fi is out for two minutes in round 2: nobody can win the Prize any more", async () => {
  const [a] = await begin("weekly");
  await endGames(a); await pass(10 * MIN); await nextRound(1);
  await endGames(a, { phase: "abandoned", reason: undefined, winners: [] }); await pass(MIN); await nextRound(1);
  for (let i = 0; i < 3; i += 1) { await endGames(a); await pass(10 * MIN); const r = await nextRound(1); if (r.body.night?.phase === "over") break; }
  const n = await row();
  console.log("J", n.result?.reason, JSON.stringify(n.result?.standings), "paid:", (await payNightPrizes())?.awarded);
});

it("K: a night already over today is moved later the same evening: is it offered?", async () => {
  await schedule(5 * MIN, "none"); await prize("none");
  await sit(1); await pass(100 * MIN); await tick(1);
  console.log("K over:", (await row()).result?.reason, "sweep", (await payNightPrizes())?.awarded, "active", eng.prizes[0].isActive);
});

it("L: nobody ever opened the page of a one-off night: the Prize stays", async () => {
  await schedule(5 * MIN, "none"); await prize("none");
  await advanceClock(WEEK);
  await payNightPrizes();
  console.log("L active a week later:", eng.prizes[0].isActive, "nights:", (await query(`select 1 from crowd_sourced_nights`)).length);
});

it("M: a one-off's Prize created after the night began: never paid, never retired", async () => {
  const [a] = await begin("none", { createdAt: new Date(Date.now() + 365 * 86_400_000).toISOString() });
  await finishNight(a);
  console.log("M result:", (await row()).result?.reason, "paid:", (await payNightPrizes())?.awarded, "active:", eng.prizes[0].isActive, "next sweep nights:", (await payNightPrizes())?.nights);
});

it("N: leaving the night during its last game, after three seats", async () => {
  const [a] = await begin("weekly");
  await endGames(a); await pass(10 * MIN); await nextRound(1);
  await endGames(a); await pass(10 * MIN); await nextRound(1);
  await post(1, { type: "leave", nightId: (await row()).id });
  await endGames(a); await tick(2);
  console.log("N", (await row()).phase, (await payNightPrizes())?.awarded, await paid());
  expect(true).toBe(true);
});

it("U: between rounds everybody's phone is away for 2 minutes 10 (Wi-Fi out, or in a pocket); the first one back ends the night", async () => {
  await begin("weekly");
  for (let i = 0; i < 2; i += 1) { await endGames("t1"); await pass(10 * MIN); if (i === 0) await nextRound(1); else await tick(1); }
  console.log("U phase:", (await row()).phase, "round", (await row()).state.round);
  await advanceClock(130_000);
  const back = await tick(1);
  console.log("U first phone back:", back.body.night?.phase, "second, one second later:", (await tick(2)).body.night?.phase, "paid:", (await payNightPrizes())?.awarded);
});

it("U2: the same at 1 minute 50", async () => {
  await begin("weekly");
  for (let i = 0; i < 2; i += 1) { await endGames("t1"); await pass(10 * MIN); if (i === 0) await nextRound(1); else await tick(1); }
  await advanceClock(110_000);
  console.log("U2 first back:", (await tick(1)).body.night?.phase, "second:", (await tick(2)).body.night?.phase);
  await advanceClock(21_000); await tick(2); console.log("U2 later:", (await tick(1)).body.night?.phase);
});

it("U3: one team's phones are in pockets from the end of round 2; the other's is open all along", async () => {
  await begin("weekly");
  for (let i = 0; i < 2; i += 1) { await endGames("t1"); await pass(10 * MIN); if (i === 0) await nextRound(1); else await tick(1); }
  let at = 0; let phase = "break";
  while (phase === "break" && at < 300) { await pass(10_000, [1]); at += 10; phase = (await tick(1)).body.night?.phase ?? ""; }
  console.log("U3 over after s:", at, phase);
});

it("V: one sweep sees two nights of the same one-off Prize", async () => {
  await schedule(5 * MIN, "none"); await prize("none", { winnerQuota: 1 });
  await world.db?.exec(`reset role`);
  const result = JSON.stringify({ reason: "played", winners: ["a"], rounds: 3, standings: [{ team: "a", place: 1, total: 9, closing: 1, games: 3, finished: 3 }] });
  for (const [i, at] of [start, start + WEEK].entries()) {
    const id = uid(9400 + i);
    const date = new Date(at - 5 * 3_600_000).toISOString().slice(0, 10);
    await query(`insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state, result, ended_at)
      values ($1, $2, 'v1', $3, to_timestamp($4::bigint / 1000.0), to_timestamp($4::bigint / 1000.0), 'k', 9, 'over', '{}', $5, public.test_now())`, [id, SCHEDULE, date, at, result]);
    await query(`insert into crowd_sourced_night_members (night_id, member_id, user_id, venue_id, team_id, games) values ($1, 'm', $2, 'v1', 'a', 3)`, [id, uid(1 + i)]);
  }
  await world.db?.exec(`set role service_role`);
  console.log("V awarded:", JSON.stringify(await payNightPrizes()), await paid());
});

it("K2: moved away by mistake while a team waits, then moved back: can it still be played?", async () => {
  await schedule(5 * MIN, "weekly"); await prize("weekly");
  await sit(1);
  const was = start;
  await edit("weekly", was + WEEK); await tick(1);
  await edit("weekly", was);
  console.log("K2 night:", (await row()).result?.reason, "sit again:", (await sit(1)).status, (await sit(2)).body.code);
});

it("W: a one-phone team: their phone is locked for the round's start; they wait out the whole round", async () => {
  await schedule(5 * MIN, "weekly");
  await sit(1); await sit(2); await sit(3);
  await pass(5 * MIN, [1, 2]); await tick(1);
  const s = (await row()).state;
  console.log("W", s.phase, s.games.map((g) => g.teams), s.teams.map((t) => `${t.id} out ${t.outRound} byes ${t.byes}`));
});

it("X: the Prize is ended by the partner after the last game, before the sweep", async () => {
  const [a] = await begin("weekly");
  await finishNight(a);
  Object.assign(eng.prizes[0], { isActive: false }); // deleteChallengeCampaign(id, { mode: "archive" })
  console.log("X paid:", (await payNightPrizes())?.awarded);
});

it("Y: one person, two phones, no minimum: the second phone only stays open. Real games, every question", async () => {
  const { runUntil, secretBoards } = await import("../helpers/crowdSourcedServer");
  await schedule(5 * MIN, "weekly"); await prize("weekly");
  const mine = (await sit(1)).body.me?.team ?? ""; await sit(2); await pass(5 * MIN); await tick(1);
  for (let g = 0; g < 3; g += 1) {
    const [{ id }] = await query<{ id: string }>(`select id::text from crowd_sourced_games where ended_at is null`);
    const t = { id, code: "", players: [{ n: 1, seatId: "", team: "regulars" as const }] };
    const boards = await secretBoards(id);
    for (let guard = 0; guard < 120; guard += 1) {
      const view = await runUntil(t, (v) => ["tip_off", "turn", "swing", "closing", "complete", "abandoned"].includes(v.phase));
      if (view.phase === "complete" || view.phase === "abandoned") break;
      const at = view.phase === "closing" ? 4 + (view.closing?.number ?? 1) : (view.board?.number ?? 1) - 1;
      for (const answer of boards[at].answers) {
        const now = (await api.view(1, id)).body.view;
        if (now.phaseKey !== view.phaseKey) break;
        await api.act(1, id, { type: "submit", phaseKey: now.phaseKey, submissionId: `x${guard}`, text: answer.label });
        const after = (await api.view(1, id)).body.view;
        if (after.phase !== view.phase || after.phaseKey !== view.phaseKey) break;
      }
      await runUntil(t, (v) => v.phaseKey !== view.phaseKey);
    }
    const [s] = await query<{ summary: Record<string, unknown> }>(`select summary from crowd_sourced_games where id = $1`, [id]);
    console.log("Y game", g + 1, s.summary.phase, s.summary.reason, JSON.stringify(s.summary.scores));
    await here(); await nextRound(1);
  }
  const n = await row();
  console.log("Y night:", n.phase, n.result?.reason, n.result?.winners[0] === mine, JSON.stringify(n.result?.standings), "minutes:", (await serverNow() - start) / MIN, "paid:", (await payNightPrizes())?.awarded, await paid());
});
```

## pure.test.ts

```ts
import { describe, it, vi } from "vitest";
import { eveningsAt, type NightSchedule } from "@/lib/crowdSourced/nights/calendar";
import { nightSlots } from "@/lib/nightPrizeSlots";
import { decideNightPrize, type PrizeMember } from "@/lib/crowdSourcedPrizes";
import { standings, winnersOf } from "@/lib/crowdSourced/nights/standings";
import type { NightGame, NightTeam } from "@/lib/crowdSourced/nights/shapes";
import { scheduleRunWeekdays, weekdayForOccurrenceDate } from "@/lib/rewardGameSlots";
import { listScheduleWindowOccurrences } from "@/lib/categoryBlitzScheduleTime";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/crowdSourced/server/schedules", () => ({ listNightSchedules: async () => [] }));
const MIN = 60_000;

describe("time zones", () => {
  const daily = (hhmm: string, tz: string): NightSchedule => ({
    id: "s", title: "x", startMs: Date.parse(`2026-06-01T${hhmm}:00Z`), timezone: tz, recurringType: "daily", recurringDays: [], windowMinutes: 90,
  });
  it("O: the weeks the clocks change and one ordinary week, five zones, daily nights at 8 PM, 11 PM and 11:30 PM: is the night that is on offered?", () => {
    for (const [tz, offset] of [["America/New_York", 4], ["America/Chicago", 5], ["America/Denver", 6], ["America/Los_Angeles", 7], ["America/Phoenix", 7]] as const) {
      for (const [h, m] of [[20, 0], [23, 0], [23, 30], [0, 0]] as const) {
        const utc = new Date(Date.UTC(2026, 5, 1, h + offset, m));
        const s: NightSchedule = { ...daily("00:00", tz), startMs: utc.getTime() };
        const missing: string[] = [];
        // Truth: each start, found with the night's own start as the anchor.
        // From June 1, 2026: Nov 1, 2026 is day 153, Mar 14, 2027 is day 286.
        for (const day of [...Array.from({ length: 7 }, (_, i) => i), ...Array.from({ length: 7 }, (_, i) => 150 + i), ...Array.from({ length: 7 }, (_, i) => 283 + i)]) {
          const anchor = utc.getTime() + day * 86_400_000;
          const truth = listScheduleWindowOccurrences({ startTime: utc.toISOString(), endTime: "", timezone: tz, recurringType: "daily", recurringDays: [], windowMinutes: 90 }, new Date(anchor));
          for (const t of truth.filter((o) => Math.abs(o.windowStart.getTime() - anchor) < 2 * 3_600_000)) {
            for (const at of [-9, 1, 25, 35, 65, 89]) {
              const now = t.windowStart.getTime() + at * MIN;
              if (eveningsAt([s], now, []).open?.startsAt !== t.windowStart.getTime()) missing.push(`${t.occurrenceDate} ${at >= 0 ? "+" : ""}${at}m`);
            }
          }
        }
        if (missing.length) console.log("O", tz, `${h}:${m}`, [...new Set(missing)].join(", "));
      }
    }
  });

  it("P: the slot's day is the night's day, in every zone, at every hour, weekly and one-off", () => {
    let checked = 0; const wrong: string[] = [];
    for (const tz of ["America/New_York", "America/Los_Angeles", "Pacific/Honolulu", "America/Anchorage"]) {
      for (let h = 0; h < 24 * 400; h += 61) {
        const startTime = new Date(Date.UTC(2026, 9, 1, h)).toISOString();
        for (const recurringType of ["none", "weekly"] as const) {
          const sched = { startTime, endTime: new Date(Date.parse(startTime) + 90 * MIN).toISOString(), timezone: tz, recurringType, recurringDays: [] as string[], windowMinutes: 90 };
          const days = scheduleRunWeekdays(sched);
          for (const o of listScheduleWindowOccurrences(sched, new Date(startTime))) {
            checked += 1;
            if (!days.includes(weekdayForOccurrenceDate(o.occurrenceDate) as never)) wrong.push(`${tz} ${startTime} ${recurringType}`);
          }
        }
      }
    }
    console.log("P checked", checked, "wrong", wrong.length, wrong.slice(0, 3));
  });

  it("Q: is a one-off night that has begun still offered to the wizard?", () => {
    const start = Date.parse("2026-12-11T01:00:00Z");
    const s = { id: "s", venueId: "v1", title: "x", startTime: new Date(start).toISOString(), endTime: new Date(start + 90 * MIN).toISOString(), timezone: "America/New_York",
      recurringType: "none" as const, recurringDays: [], windowMinutes: 90, isActive: true, createdAt: "", updatedAt: "" };
    for (const at of [-5, 10, 89, 91]) console.log("Q", at, "min:", nightSlots([s], new Date(start + at * MIN)).length);
  });
});

describe("who", () => {
  const team = (id: string, name: number): NightTeam => ({ id, name, target: 3, byes: 0, outRound: 0 });
  const game = (id: string, round: number, a: string, b: string, x: number, y: number, more: Partial<NonNullable<NightGame["result"]>> = {}): NightGame =>
    ({ id, round, teams: [a, b], extraFor: null, result: { reason: "played", scores: [x, y], closing: [0, 0], stayed: null, ...more } });
  const members = (t: string): PrizeMember[] => [1, 2].map((n) => ({ userId: `${t}${n}`, team: t, games: 3, live: true, joinedAtMs: n }));
  const decide = (games: NightGame[], teams: NightTeam[]) => {
    const rows = standings({ games, teams });
    return { rows: rows.map((r) => `${r.team}:${r.total}/${r.finished}`).join(" "), d: decideNightPrize({ reason: "played", winners: winnersOf(rows), standings: rows }, teams.flatMap((t) => members(t.id)), { maxWinners: 5, minPlayers: null }) };
  };
  const four = [team("a", 0), team("b", 1), team("c", 2), team("d", 3)];
  it("R: c's friends d walk out of round 3; c's average puts it first; a, who finished all three, gets nothing", () => {
    const g = [game("1", 1, "a", "b", 300, 200), game("2", 1, "c", "d", 320, 100), game("3", 2, "a", "c", 300, 320), game("4", 2, "b", "d", 200, 100),
      game("5", 3, "a", "d", 300, 100), game("6", 3, "c", "b", 40, 20, { reason: "forfeit", stayed: "c" })];
    console.log("R", JSON.stringify(decide(g, four)));
  });
  it("S: a team that came late can't collect, and blocks who could", () => {
    const g = [game("1", 1, "a", "b", 100, 90), game("2", 2, "a", "c", 100, 400), game("3", 3, "b", "c", 80, 400)];
    console.log("S", JSON.stringify(decide(g, [team("a", 0), team("b", 1), { ...team("c", 2), target: 2 }])));
  });
  it("T: the winners' last opponent shuts their phone in the last Closing Time question", () => {
    const g = [game("1", 1, "a", "b", 300, 200), game("2", 2, "a", "c", 300, 100), game("3", 3, "a", "d", 290, 100, { reason: "forfeit", stayed: "a" }), game("4", 3, "b", "c", 100, 90)];
    console.log("T", JSON.stringify(decide(g, four)));
  });
});
```
