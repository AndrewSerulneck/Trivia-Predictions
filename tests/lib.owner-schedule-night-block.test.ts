import { beforeEach, describe, expect, it, vi } from "vitest";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import type { AdminLiveShowdownSchedule } from "@/lib/liveShowdownAdmin";
import type { CategoryBlitzSchedule } from "@/types";

// A Crowd Sourced night blocks 3 hours of the bar's calendar (docs/crowd-sourced-plan.md D139): the owner overlap guard
// (lib/ownerSchedule.ts) keeps any other game out of that block, both ways round. Only the stores are stubbed.
const stores = vi.hoisted(() => ({
  nights: [] as CategoryBlitzSchedule[],
  live: [] as AdminLiveShowdownSchedule[],
  createdLive: [] as unknown[],
  createdNights: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/categoryBlitz", () => ({ abandonVenueAutoSession: vi.fn() }));
vi.mock("@/lib/categoryBlitzSchedules", () => ({
  createSchedule: vi.fn(), deleteSchedule: vi.fn(), getSchedule: vi.fn(), listSchedules: vi.fn(async () => []), updateSchedule: vi.fn(),
}));
vi.mock("@/lib/liveShowdownAdmin", () => ({
  createAdminLiveShowdownSchedule: vi.fn(async (input: Record<string, unknown>) => {
    stores.createdLive.push(input);
    return live("new", Date.parse("2026-12-11T04:00:00Z"));
  }),
  deleteAdminLiveShowdownSchedule: vi.fn(),
  listAdminLiveShowdownSchedules: vi.fn(async () => stores.live),
  previewLiveShowdownScheduleChange: vi.fn(),
  updateAdminLiveShowdownSchedule: vi.fn(),
}));
vi.mock("@/lib/crowdSourced/server/schedules", () => ({
  cancelNightSchedule: vi.fn(),
  createNightSchedule: vi.fn(async (_venueId: string, input: Record<string, unknown>) => {
    stores.createdNights.push(input);
    return night(Date.parse(String(input.startTimeIso)));
  }),
  getNightSchedule: vi.fn(),
  listNightSchedules: vi.fn(async () => stores.nights),
  updateNightSchedule: vi.fn(),
}));
vi.mock("@/lib/nightPrizeCascade", () => ({ changeNight: vi.fn(), previewNightChange: vi.fn() }));

const { createOwnerSchedule, OWNER_SCHEDULE_OVERLAP_MESSAGE } = await import("@/lib/ownerSchedule");

const MIN = 60_000;
const START = Date.parse("2026-12-11T01:00:00Z"); // Thursday 8 pm in New York
const iso = (ms: number): string => new Date(ms).toISOString();

/** A night as the store keeps it: its block from the rules (D139). */
function night(startMs: number): CategoryBlitzSchedule {
  return {
    id: "night", venueId: "v1", title: "Crowd Sourced", startTime: iso(startMs), endTime: iso(startMs + NIGHT.windowMinutes * MIN),
    timezone: "America/New_York", recurringType: "none", recurringDays: [], windowMinutes: NIGHT.windowMinutes, isActive: true,
    createdAt: "", updatedAt: "",
  } as CategoryBlitzSchedule;
}
function live(id: string, startMs: number): AdminLiveShowdownSchedule {
  return {
    id, title: "Live Trivia", startTime: iso(startMs), timezone: "America/New_York", recurringType: "none", recurringDays: [], numRounds: 3,
    venueId: "v1", intermissionAdDelaySeconds: 0, lobbyAdEnabled: false, createdAt: "", updatedAt: "",
  };
}

const liveTriviaAt = (startMs: number) =>
  createOwnerSchedule({
    venueId: "v1", title: "Live Trivia", startTimeIso: iso(startMs), endTimeIso: iso(startMs + 90 * MIN), timezone: "America/New_York",
    gameType: "live_trivia", rounds: 3, recurringType: "none", recurringDays: [],
  });
const nightAt = (startMs: number) =>
  createOwnerSchedule({
    // The form's end is ignored: a night's block is ours.
    venueId: "v1", title: "Crowd Sourced", startTimeIso: iso(startMs), endTimeIso: iso(startMs + MIN), timezone: "America/New_York",
    gameType: "crowd_sourced", recurringType: "none", recurringDays: [],
  });

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
  Object.assign(stores, { nights: [], live: [], createdLive: [], createdNights: [] });
});

describe("a Crowd Sourced night's block on the calendar (D139)", () => {
  it("is 3 hours", () => {
    expect(NIGHT.windowMinutes).toBe(180);
  });

  it("keeps a Live Trivia game 2 hours in out, and lets one 3 hours in", async () => {
    stores.nights = [night(START)];
    await expect(liveTriviaAt(START + 120 * MIN)).rejects.toThrow(OWNER_SCHEDULE_OVERLAP_MESSAGE);
    await expect(liveTriviaAt(START + 179 * MIN)).rejects.toThrow(OWNER_SCHEDULE_OVERLAP_MESSAGE);
    expect(stores.createdLive).toEqual([]);
    await expect(liveTriviaAt(START + 180 * MIN)).resolves.toMatchObject({ gameType: "live_trivia" });
    expect(stores.createdLive).toHaveLength(1);
  });

  it("and the other way round: a night can't be put 2 hours before a Live Trivia game, but can 3 hours before", async () => {
    stores.live = [live("lt", START + 120 * MIN)];
    await expect(nightAt(START)).rejects.toThrow(OWNER_SCHEDULE_OVERLAP_MESSAGE);
    stores.live = [live("lt", START + 180 * MIN)];
    await expect(nightAt(START)).resolves.toMatchObject({ gameType: "crowd_sourced", endTime: iso(START + 180 * MIN) });
    expect(stores.createdNights).toHaveLength(1);
  });
});
