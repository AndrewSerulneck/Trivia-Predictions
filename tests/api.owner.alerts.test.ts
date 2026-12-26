import { alertSentence } from "@/lib/partnerAlerts/display";
import { beforeEach, describe, expect, it, vi } from "vitest";

// GET /api/owner/alerts and POST /api/owner/alerts/seen (docs/partner-dashboard-cleanup-plan.md Phase 7).

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), requireOwnerAuth: vi.fn(), listOwnerVenues: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
vi.mock("@/lib/requireOwnerAuth", () => ({ requireOwnerAuth: mocks.requireOwnerAuth }));
vi.mock("@/lib/ownerVenueList", () => ({ listOwnerVenues: mocks.listOwnerVenues }));

import { GET } from "@/app/api/owner/alerts/route";
import { POST } from "@/app/api/owner/alerts/seen/route";
import type { PartnerAlert } from "@/lib/partnerAlerts/types";

const AT = "2026-12-20T02:00:00.123456+00:00";
const alertId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (over: Record<string, unknown> = {}) => ({
  id: alertId(1), venue_id: "bar", kind: "prize_won", created_at: AT, is_new: true, details: {}, usernames: ["kate99"],
  reward_name: "Live Trivia Challenge",
  prize: { prize_kind: "menu_item", prize_menu_item: "appetizer", prize_discount_kind: "percent", prize_discount_value: 100 },
  ...over,
});
const get = (search = "") => GET(new Request(`http://localhost/api/owner/alerts${search}`));
const list = async (search = "") => (await (await get(search)).json()) as { ok: boolean; alerts: PartnerAlert[]; nextBefore: string | null };
const seen = (body: unknown) =>
  POST(new Request("http://localhost/api/owner/alerts/seen", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  mocks.requireOwnerAuth.mockReset().mockResolvedValue({ ownerId: "owner-1", venueIds: ["bar"] });
  mocks.listOwnerVenues.mockReset().mockResolvedValue([{ id: "bar", name: "The Hightop" }, { id: "second", name: "Second Spot" }]);
  mocks.rpc.mockReset().mockResolvedValue({ data: [row()], error: null });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("GET /api/owner/alerts", () => {
  it("is the signed-in partner's own venues only, whatever the request says", async () => {
    const res = await get("?venueId=someone-elses");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("partner_alerts_page", {
      p_owner_id: "owner-1", p_venue_ids: ["bar"], p_before_at: null, p_before_id: null, p_limit: 51,
    });
    mocks.requireOwnerAuth.mockRejectedValue(new Response(null, { status: 401 }));
    expect([(await get()).status, (await seen({ seenAt: AT })).status, mocks.rpc.mock.calls.length]).toEqual([401, 401, 1]);
  });

  it("sends the parts of each sentence: the prize as won, the game, the team, a deleted player", async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        row(),
        row({ kind: "prize_redeemed", prize: { prize_kind: "gift_card", prize_gift_certificate_amount: 20 }, usernames: [null], is_new: false }),
        row({ kind: "prize_won", prize: null }),
        row({ kind: "contest_won", prize: null, details: { competition_id: "live_trivia" }, usernames: ["bobby_t", "ana"] }),
        row({ kind: "contest_won", prize: null, details: { competition_id: "crowd_sourced", team_names: ["The Regulars"] }, usernames: [] }),
      ],
      error: null,
    });
    const { alerts } = await list();
    expect(alerts.map(({ kind, winners, game, prize, isNew }) => ({ kind, winners, game, prize, isNew }))).toEqual([
      { kind: "prize_won", winners: ["kate99"], game: null, prize: "Free Appetizer", isNew: true },
      { kind: "prize_redeemed", winners: ["Deleted player"], game: null, prize: "$20.00 gift card", isNew: false },
      { kind: "prize_won", winners: ["kate99"], game: null, prize: "Live Trivia Challenge", isNew: true },
      { kind: "contest_won", winners: ["bobby_t", "ana"], game: "Live Trivia", prize: null, isNew: true },
      { kind: "contest_won", winners: ["The Regulars"], game: "Crowd Sourced", prize: null, isNew: true },
    ]);
    // One venue: no name, and no read for one.
    expect([alerts[0].venueName, mocks.listOwnerVenues.mock.calls.length]).toEqual([null, 0]);
  });

  it("names a March Madness bracket by its own title", async () => {
    const bracket = (game_title: string) => row({ kind: "contest_won", prize: null, details: { competition_id: "bracket", game_title }, usernames: ["ana"] });
    mocks.rpc.mockResolvedValue({ data: [bracket("Men's bracket 2027"), bracket("Women's bracket 2027")], error: null });
    const { alerts } = await list();
    expect(alerts.map(alertSentence)).toEqual(["ana won Men's bracket 2027.", "ana won Women's bracket 2027."]);
  });

  it("sends the day access ends as plain text, so no time zone can move it", async () => {
    mocks.rpc.mockResolvedValue({
      data: [row({ kind: "access_ending", prize: null, usernames: [], details: { ends_on: "2027-01-25", by_check: true } }), row()],
      error: null,
    });
    expect((await list()).alerts.map(({ endsOn, byCheck }) => [endsOn, byCheck])).toEqual([["2027-01-25", true], [null, false]]);
  });

  it("names the venue once the partner has two", async () => {
    mocks.requireOwnerAuth.mockResolvedValue({ ownerId: "owner-1", venueIds: ["bar", "second"] });
    mocks.rpc.mockResolvedValue({ data: [row(), row({ venue_id: "second" })], error: null });
    expect((await list()).alerts.map((alert) => alert.venueName)).toEqual(["The Hightop", "Second Spot"]);
  });

  it("pages by a cursor that keeps the microseconds, and refuses one it didn't write", async () => {
    mocks.rpc.mockResolvedValue({ data: Array.from({ length: 51 }, (_, i) => row({ id: alertId(i) })), error: null });
    const first = await list();
    expect(first.alerts).toHaveLength(50);
    mocks.rpc.mockResolvedValue({ data: [row({ id: alertId(50) })], error: null });
    const second = await list(`?before=${first.nextBefore}`);
    expect(mocks.rpc.mock.lastCall?.[1]).toMatchObject({ p_before_at: AT, p_before_id: alertId(49) });
    expect(second.nextBefore).toBeNull();
    for (const bad of ["x", Buffer.from("2026-12-20 1").toString("base64url"), Buffer.from(`${AT} ${alertId(1)} x`).toString("base64url")]) {
      expect((await get(`?before=${bad}`)).status).toBe(400);
    }
  });

  it("answers a plain error, never the database's words", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "relation partner_alerts does not exist" } });
    const res = await get();
    expect([res.status, await res.json()]).toEqual([500, { ok: false, error: "Couldn't load your alerts." }]);
  });
});

describe("POST /api/owner/alerts/seen", () => {
  it("passes the time on exactly as the list gave it", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect((await seen({ seenAt: AT })).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("partner_alerts_mark_seen", { p_owner_id: "owner-1", p_seen_at: AT });
  });

  it.each([[{}], [{ seenAt: 5 }], [{ seenAt: "now" }], [{ seenAt: "2026-12-20" }], [null], ["not json"]])("refuses %j", async (body) => {
    expect((await seen(body)).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
