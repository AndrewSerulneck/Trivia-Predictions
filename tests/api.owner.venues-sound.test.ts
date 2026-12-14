import { beforeEach, describe, expect, it, vi } from "vitest";

// docs/crowd-sourced-tv-display-plan.md CR1.2 (F3) — PATCH /api/owner/venues/sound.
// Owner auth and "the venue is theirs" come BEFORE the write.

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  requireOwnerAuth: vi.fn(),
  from: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@/lib/requireOwnerAuth", () => ({ requireOwnerAuth: mocks.requireOwnerAuth }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      mocks.from(table);
      return {
        update: (values: Record<string, unknown>) => {
          mocks.update(values);
          return { eq: mocks.eq };
        },
      };
    },
  },
}));

import { PATCH } from "@/app/api/owner/venues/sound/route";

const patch = (body: unknown) =>
  PATCH(
    new Request("http://localhost/api/owner/venues/sound", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("owner venue sound route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireOwnerAuth.mockResolvedValue({ ownerId: "owner-1", venueIds: ["venue-1"] });
    mocks.eq.mockResolvedValue({ error: null });
  });

  it("no session → 401, nothing written", async () => {
    mocks.requireOwnerAuth.mockRejectedValue(new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }));
    expect((await patch({ venueId: "venue-1", on: true })).status).toBe(401);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([
    ["no venueId", { on: true }],
    ["a blank venueId", { venueId: "  ", on: true }],
    ["no on", { venueId: "venue-1" }],
    ["on as text", { venueId: "venue-1", on: "yes" }],
    ["on as a number", { venueId: "venue-1", on: 1 }],
    ["a body that isn't JSON", "nope"],
  ])("%s → 400, nothing written", async (_name, body) => {
    expect((await patch(body)).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("another owner's venue → 403, nothing written", async () => {
    expect((await patch({ venueId: "venue-2", on: true })).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("a failed update → 500 with a short message", async () => {
    mocks.eq.mockResolvedValue({ error: { message: "boom" } });
    const res = await patch({ venueId: "venue-1", on: true });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "Couldn't save. Try again." });
  });

  it.each([true, false])("saves on=%s for that venue only", async (on) => {
    const res = await patch({ venueId: "venue-1", on });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true, on });
    expect(mocks.from).toHaveBeenCalledWith("venues");
    expect(mocks.update).toHaveBeenCalledWith({ screen_sound_enabled: on });
    expect(mocks.eq).toHaveBeenCalledWith("id", "venue-1");
  });
});
