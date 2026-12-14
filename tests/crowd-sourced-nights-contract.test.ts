import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { eveningOn, eveningsAt, startingWithin, type NightSchedule } from "@/lib/crowdSourced/nights/calendar";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

// How game nights are wired (docs/crowd-sourced-plan.md §9, Phase 13).
const read = (file: string): string => readFileSync(file, "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const code = ["app", "components", "lib"].flatMap(files).filter((f) => /\.(tsx?|cjs|mjs)$/.test(f));
const containing = (text: RegExp): string[] => code.filter((f) => text.test(read(f))).sort();
const SQL = read("supabase/migrations/20261201150000_crowd_sourced_nights.sql");

describe("the switch", () => {
  it("is read in one place", () => {
    expect(containing(/NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED/)).toEqual(["lib/crowdSourced/flags.ts"]);
  });

  it("stands before every way in", () => {
    const nights = read("lib/crowdSourced/server/nights.ts");
    expect(nights).toMatch(/if \(input\.userId && !areNightsOpenAt\(loaded\)\) return fail\(404/);
    expect(nights).toMatch(/areNightsOpenAt\(found\) \? found : fail\(404/);
    expect(read("lib/push/nightReminders.ts")).toMatch(/if \(!canScheduleCrowdSourced\(\) \|\|/);
    // The phone asks for a night only while they are switched on.
    expect(read("components/crowd-sourced/CrowdSourced.tsx")).toMatch(/isCrowdSourcedPrizesEnabled\(\) \? dynamic\(/);
  });

  it("the night's screens and code are loaded by nothing else", () => {
    for (const f of code.filter((x) => read(x).includes("components/crowd-sourced/night/") && !x.startsWith("components/crowd-sourced/night/"))) {
      expect(f).toBe("components/crowd-sourced/CrowdSourced.tsx");
    }
    const game = ["engine", "view", "seat", "words", "lobby", "judge", "live", "client"].map((n) => `lib/crowdSourced/${n}.ts`);
    for (const f of [...game, "lib/crowdSourced/server/service.ts", "lib/crowdSourced/server/store.ts"]) expect(read(f), f).not.toMatch(/crowdSourced\/(nights|server\/night)/);
  });
});

describe("the database", () => {
  it("has the rules' numbers", () => {
    expect(SQL).toContain(`v_team_max constant integer := ${RULES.teamMax};`);
    expect(SQL).toContain(`v_teams_max constant integer := ${NIGHT.teamsMax};`);
  });

  it("loses a person by cascade, and holds nothing anybody typed", () => {
    const refs = SQL.match(/references public\.(users|venues) \(id\)[^,\n]*/g) ?? [];
    expect(refs).toHaveLength(4);
    for (const ref of refs) expect(ref).toContain("on delete cascade");
  });

  it("changes nothing that was there", () => {
    const sql = SQL.replace(/--.*$/gm, "");
    expect(sql).not.toMatch(/alter table public\.(?!crowd_sourced_(schedules|nights|night_members|night_games))|create or replace|drop |truncate|delete from/i);
    expect(sql).not.toMatch(/update (users|challenge_|crowd_sourced_(games|boards|points))/);
  });

  it("is only ever moved on by a request: no cron, timer or sweep starts anything", () => {
    // Ending a night nobody's phone closed is the Prize sweep's first step (Phase 14); it starts nothing.
    expect(containing(/settleDueNights\b/)).toEqual(["lib/crowdSourced/server/nights.ts", "lib/nightPrizeAwards.ts"]);
    for (const f of code.filter((x) => /crowdSourced\/(nights|server\/night)/.test(x))) expect(read(f), f).not.toMatch(/setInterval|@vercel\/schedules|next\/server/);
    for (const f of code.filter((x) => x.startsWith("app/api/cron/"))) expect(read(f), f).not.toMatch(/crowdSourced\/server\/nights"/);
  });
});

describe("hidden things", () => {
  it("what a phone sees of a night is built only by show.ts, and the seed stays here", () => {
    // The bar's TV takes names and totals from it, with no ids (Phase 15, D124).
    expect(containing(/\bnightView\(/)).toEqual(["lib/crowdSourced/server/nights.ts", "lib/crowdSourced/server/tv.ts"]);
    expect(read("lib/crowdSourced/nights/show.ts")).not.toMatch(/state\.seed|\.\.\.state\b(?!\.)/);
  });

  it("a phone loads only the view's types and words", () => {
    const phone = code.filter((f) => f.startsWith("components/") || (f.startsWith("app/") && !f.startsWith("app/api/")));
    for (const f of phone) expect(read(f), f).not.toMatch(/crowdSourced\/(nights\/(night|pairing|standings|show|calendar|shapes)|server\/)"/);
    for (const [line] of read("lib/crowdSourced/nights/live.ts").matchAll(/^import .*$/gm)) expect(line).toMatch(/^import type /);
  });

  it("pays nobody: points come from the games, prizes from elsewhere", () => {
    for (const f of code.filter((x) => /crowdSourced\/(nights|server\/night)/.test(x))) expect(read(f), f).not.toMatch(/payGame|pay_crowd_sourced|points \+/);
  });

  it("the rules are pure", () => {
    for (const name of ["night", "pairing", "standings", "show", "names", "shapes"]) {
      expect(read(`lib/crowdSourced/nights/${name}.ts`), name).not.toMatch(/Date\.now|new Date|Math\.random|fetch\(|process\.|setTimeout|require\(|crypto/);
    }
  });
});

describe("the calendar", () => {
  const MIN = 60_000;
  const schedule = (more: Partial<NightSchedule> = {}): NightSchedule => ({
    id: "s1", title: "Night", startMs: Date.parse("2026-12-11T01:00:00Z"), timezone: "America/New_York", recurringType: "none", recurringDays: [], windowMinutes: NIGHT.windowMinutes, ...more,
  });
  const at = (iso: string): number => Date.parse(iso);

  it("a date is the bar's own, from the start, past midnight too", () => {
    const late = schedule({ startMs: at("2026-12-11T04:30:00Z") }); // Thu 11:30 PM
    expect(eveningOn(late, "2026-12-10", late.startMs)).toMatchObject({ date: "2026-12-10", endsAt: late.startMs + NIGHT.windowMinutes * MIN });
    expect(eveningsAt([late], at("2026-12-11T05:30:00Z"), []).open).toMatchObject({ date: "2026-12-10" });
  });

  it("a weekly night keeps its wall-clock time across the clock change", () => {
    const weekly = schedule({ startMs: at("2026-10-29T00:00:00Z"), recurringType: "weekly", recurringDays: ["wed"] }); // Wed 8 PM EDT
    expect(eveningOn(weekly, "2026-10-28", at("2026-10-28T12:00:00Z"))?.startsAt).toBe(at("2026-10-29T00:00:00Z"));
    expect(eveningOn(weekly, "2026-11-04", at("2026-11-04T12:00:00Z"))?.startsAt).toBe(at("2026-11-05T01:00:00Z"));
  });

  it("doors: from ten minutes before until the end", () => {
    const s = schedule();
    const open = (ms: number) => eveningsAt([s], s.startMs + ms, []).open !== null;
    expect([open(-NIGHT.opensBeforeMs - 1), open(-NIGHT.opensBeforeMs), open(0), open(NIGHT.windowMinutes * MIN - 1), open(NIGHT.windowMinutes * MIN)]).toEqual([false, true, true, true, false]);
  });

  it("one that is over isn't open again, and the next takes its place", () => {
    const daily = schedule({ recurringType: "daily" });
    const done = [{ scheduleId: "s1", date: "2026-12-10" }];
    const { open, next } = eveningsAt([daily], daily.startMs + MIN, done);
    expect([open, next?.date]).toEqual([null, "2026-12-11"]);
  });

  it("off the calendar: cancelled, moved to another day, or a day it doesn't repeat on", () => {
    expect(eveningOn(null, "2026-12-10", 0)).toBeNull();
    expect(eveningOn(schedule(), "2026-12-11", schedule().startMs)).toBeNull();
    expect(eveningOn(schedule({ recurringType: "weekly", recurringDays: ["fri"] }), "2026-12-10", schedule().startMs)).toBeNull();
  });

  it("starting soon", () => {
    const s = schedule();
    expect(startingWithin(s, s.startMs - 29 * MIN, 30 * MIN)).toHaveLength(1);
    expect(startingWithin(s, s.startMs - 31 * MIN, 30 * MIN)).toEqual([]);
    expect(startingWithin(s, s.startMs, 30 * MIN)).toEqual([]);
  });
});
