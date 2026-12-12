// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bestAnswerWords, wonBy, type GameNow } from "@/lib/crowdSourced/words";
import { devGame } from "@/components/crowd-sourced/fx/devGames";

// What other screens show of a finished Crowd Sourced game (docs/crowd-sourced-plan.md Phase 10).
const career = vi.hoisted(() => ({ value: null as null | { games: number; wins: number; bestRound: number; points: number } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/crowdSourced/server/points", () => ({ readCareer: async () => career.value }));
vi.mock("@/lib/supabaseAdmin", () => {
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "not", "range"]) query[name] = () => query;
  query.maybeSingle = async () => ({ data: { venue_id: "v1" } });
  query.then = (done: (value: unknown) => unknown) => Promise.resolve({ data: [], count: 0, error: null }).then(done);
  return { supabaseAdmin: { from: () => query } };
});
vi.mock("@/lib/storage", () => ({ getUserId: () => "u1" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = async (): Promise<string> => {
  const { getCareerStatsForUser } = await import("@/lib/careerStats");
  const stats = await getCareerStatsForUser("u1");
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ok: true, stats })));
  const { CareerStatsPanel } = await import("@/components/activity/CareerStatsPanel");
  const { container } = render(createElement(CareerStatsPanel));
  await screen.findByText("All-Time Points");
  return container.textContent ?? "";
};

describe("the career page", () => {
  it("shows games, wins, the best round and points, and counts the points in the total", async () => {
    career.value = { games: 7, wins: 4, bestRound: 141, points: 85 };
    const text = await open();
    expect(text).toContain("Crowd SourcedGames7Won4Best round141Points85");
    expect(text).toContain("85All-Time Points");
  });

  it("has no trace of the game while it is off", async () => {
    career.value = null;
    const text = await open();
    expect(text).not.toContain("Crowd Sourced");
    expect(text).toContain("0All-Time Points");
  });
});

describe("the finish", () => {
  const ended = (winners: ("regulars" | "walk_ins")[], over: Partial<GameNow["view"]["seats"][number]> = {}): GameNow => {
    const game = devGame({ phase: "complete", result: { reason: "played", winners } });
    return { ...game, view: { ...game.view, seats: game.view.seats.map((s) => (s.id === game.me?.seatId ? { ...s, ...over } : s)) } };
  };

  it("a win is for whoever was there at the end, on a side that won", () => {
    expect(wonBy(ended(["regulars"]))).toBe(true);
    expect(wonBy(ended(["regulars", "walk_ins"]))).toBe(true);
    expect(wonBy(ended(["walk_ins"]))).toBe(false);
    expect(wonBy(ended(["regulars"], { here: false }))).toBe(false);
    const unplayed = ended(["regulars"]);
    expect(wonBy({ ...unplayed, view: { ...unplayed.view, boardsFinished: 0 } }), "the other team left before a round was over").toBe(false);
    expect(wonBy({ ...ended(["regulars"]), me: null })).toBe(false);
  });

  it("names the best answer and who found it, or nothing", () => {
    expect(bestAnswerWords(ended(["regulars"]))).toEqual({ answer: "“Check my phone”", who: "Dre" });
    const none = ended(["regulars"]);
    expect(bestAnswerWords({ ...none, view: { ...none.view, best: null } })).toBeNull();
  });
});
