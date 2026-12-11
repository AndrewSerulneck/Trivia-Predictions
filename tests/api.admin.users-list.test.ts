import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdminAuth: vi.fn(),
  listAdminUsersByVenue: vi.fn(),
  listAdminAccounts: vi.fn(),
}));

vi.mock("@/lib/adminAuth", () => ({
  requireAdminAuth: mocks.requireAdminAuth,
}));

vi.mock("@/lib/admin", () => ({
  listAdminUsersByVenue: mocks.listAdminUsersByVenue,
  listAdminAccounts: mocks.listAdminAccounts,
}));

import { GET } from "@/app/api/admin/users/route";

describe("GET /api/admin/users", () => {
  beforeEach(() => {
    mocks.requireAdminAuth.mockReset();
    mocks.listAdminUsersByVenue.mockReset();
    mocks.listAdminAccounts.mockReset();
  });

  it("returns auth error for non-admin caller", async () => {
    mocks.requireAdminAuth.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Unauthorized",
    });

    const response = await GET(new Request("http://localhost/api/admin/users?venueId=v1"));
    const body = (await response.json()) as { ok: boolean; error: string };

    expect(response.status).toBe(401);
    expect(body).toEqual({ ok: false, error: "Unauthorized" });
    expect(mocks.listAdminUsersByVenue).not.toHaveBeenCalled();
    expect(mocks.listAdminAccounts).not.toHaveBeenCalled();
  });

  it("returns users for valid venue", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ ok: true, status: 200 });
    mocks.listAdminUsersByVenue.mockResolvedValue({
      items: [
        {
          id: "u1",
          username: "player_one",
          venueId: "v1",
          points: 120,
          isAdmin: false,
          createdAt: "2026-02-16T10:00:00.000Z",
          accountId: "a1",
          godMode: false,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
      totalPages: 1,
    });

    const response = await GET(new Request("http://localhost/api/admin/users?venueId=v1"));
    const body = (await response.json()) as { ok: boolean; items: Array<{ id: string; username: string }> };

    expect(response.status).toBe(200);
    expect(mocks.listAdminUsersByVenue).toHaveBeenCalledWith("v1", { page: 1, pageSize: 25, search: "" });
    expect(mocks.listAdminAccounts).not.toHaveBeenCalled();
    expect(body.ok).toBe(true);
    expect(body.items[0]?.username).toBe("player_one");
  });

  it("passes the username search for one venue", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ ok: true, status: 200 });
    mocks.listAdminUsersByVenue.mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 25, totalPages: 1 });

    await GET(new Request("http://localhost/api/admin/users?venueId=v1&search=%20mac%20&page=2"));

    expect(mocks.listAdminUsersByVenue).toHaveBeenCalledWith("v1", { page: 2, pageSize: 25, search: "mac" });
  });

  it("without venueId lists every account, including one with no venue", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ ok: true, status: 200 });
    mocks.listAdminAccounts.mockResolvedValue({
      items: [
        { id: "a1", username: "regular", godMode: false, createdAt: "2026-02-16T10:00:00.000Z", venues: ["Bar One"] },
        { id: "a2", username: "drifter", godMode: true, createdAt: "2026-03-01T10:00:00.000Z", venues: [] },
      ],
      total: 2,
      page: 1,
      pageSize: 25,
      totalPages: 1,
    });

    const response = await GET(new Request("http://localhost/api/admin/users"));
    const body = (await response.json()) as { ok: boolean; total: number; items: Array<{ username: string; venues: string[] }> };

    expect(response.status).toBe(200);
    expect(mocks.listAdminAccounts).toHaveBeenCalledWith({ page: 1, pageSize: 25, search: "" });
    expect(mocks.listAdminUsersByVenue).not.toHaveBeenCalled();
    expect(body.total).toBe(2);
    expect(body.items.find((a) => a.username === "drifter")?.venues).toEqual([]);
  });

  it("all venues: searches and caps the page at 50", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ ok: true, status: 200 });
    mocks.listAdminAccounts.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 50, totalPages: 1 });

    await GET(new Request("http://localhost/api/admin/users?search=ron&pageSize=500"));

    expect(mocks.listAdminAccounts).toHaveBeenCalledWith({ page: 1, pageSize: 50, search: "ron" });
  });

  it("returns 500 with the error message when the read fails", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ ok: true, status: 200 });
    mocks.listAdminAccounts.mockRejectedValue(new Error("db down"));

    const response = await GET(new Request("http://localhost/api/admin/users"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: "db down" });
  });
});
