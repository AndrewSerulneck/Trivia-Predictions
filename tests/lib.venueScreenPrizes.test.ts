// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let rows: Array<Record<string, unknown>> = [];
vi.mock("@/lib/supabaseAdmin", () => {
  const chain: Record<string, unknown> = {};
  for (const name of ["from", "select", "eq", "is", "or", "order"]) chain[name] = () => chain;
  chain.limit = () => chain;
  chain.returns = () => Promise.resolve({ data: rows, error: null });
  return { supabaseAdmin: chain };
});

import { SQUARES_PRIZE_DEFINITION_ID } from "@/lib/squaresPrizes";
import { readPrizes } from "@/lib/venueScreenCarousel";

const prize = (over: Record<string, unknown>) => ({
  id: "p1",
  name: "Prize",
  reward_definition_id: null,
  venue_ids: [],
  prize_type: null,
  prize_kind: "menu_item",
  prize_menu_item: "appetizer",
  prize_menu_item_name: null,
  prize_discount_kind: "free",
  prize_discount_value: null,
  prize_gift_certificate_amount: null,
  points_required_to_win: 1,
  challenge_mode: "progress",
  win_condition: "points_threshold",
  schedule_type: "recurring",
  recurring_type: "none",
  start_date: null,
  start_time: null,
  end_date: null,
  end_time: null,
  ...over,
});

describe("readPrizes (CR1.1)", () => {
  beforeEach(() => {
    rows = [];
  });
  it("hides the placeholder target of game-winner and leaderboard prizes", async () => {
    rows = [
      prize({ id: "a", win_condition: "game_winner", points_required_to_win: 1 }),
      prize({ id: "b", challenge_mode: "leaderboard", points_required_to_win: 100 }),
      prize({ id: "c", points_required_to_win: 500 }),
    ];
    const out = await readPrizes("v1");
    expect(out?.prizes.map((p) => p.pointsRequired)).toEqual([null, null, 500]);
  });
  it("drops a one-time prize whose end date has passed", async () => {
    rows = [prize({ id: "old", schedule_type: "one_time", start_date: "2020-01-01", end_date: "2020-01-02" }), prize({ id: "ok" })];
    const out = await readPrizes("v1");
    expect(out?.prizes.map((p) => p.id)).toEqual(["ok"]);
  });
  it("says there are none only when the bar has no open prize (docs/tv-live-game-polish-plan.md G8)", async () => {
    expect(await readPrizes("v1")).toEqual({ prizes: [], none: true });
    const closed = { schedule_type: "one_time", start_date: "2020-01-01", end_date: "2020-01-02" };
    rows = [prize(closed)];
    expect(await readPrizes("v1")).toEqual({ prizes: [], none: true });
    rows = [prize({})];
    expect((await readPrizes("v1"))?.none).toBe(false);
    // Open, but not shown here: a Squares prize, and one with no prize to name.
    rows = [prize({ reward_definition_id: SQUARES_PRIZE_DEFINITION_ID })];
    expect(await readPrizes("v1")).toEqual({ prizes: [], none: false });
    rows = [prize({ prize_kind: null, prize_menu_item: null })];
    expect(await readPrizes("v1")).toEqual({ prizes: [], none: false });
    // As many as one read brings: there may be more.
    rows = Array.from({ length: 12 }, () => prize(closed));
    expect(await readPrizes("v1")).toEqual({ prizes: [], none: false });
  });
});
