// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Venue } from "@/types";

// Admin Players page (docs/admin-simplification-plan.md Phase 2, D3): opens on
// All venues (accounts), switching to a venue lists its players with points, and
// bulk Reset points uses the existing PUT /api/admin/users/[id]. createElement,
// not JSX (*.test.ts glob).

vi.mock("@/components/admin/AdminShell", () => ({
  PaginationBar: () => null,
  TH: "th",
  TD: "td",
  TR: "tr",
}));

const { PlayersSection } = await import("@/components/admin/sections/PlayersSection");

const venues = [{ id: "v1", name: "Bar One" }] as unknown as Venue[];

const accountsPage = {
  ok: true,
  items: [
    { id: "a1", username: "regular", godMode: false, createdAt: "2026-02-16T10:00:00.000Z", venues: ["Bar One"] },
    { id: "a2", username: "drifter", godMode: false, createdAt: "2026-03-01T10:00:00.000Z", venues: [] },
  ],
  total: 2,
  totalPages: 1,
};

const venuePage = {
  ok: true,
  items: [
    {
      id: "u1",
      username: "regular",
      venueId: "v1",
      points: 120,
      isAdmin: true,
      createdAt: "2026-02-16T10:00:00.000Z",
      accountId: "a1",
      godMode: false,
    },
    {
      id: "u2",
      username: "legacy",
      venueId: "v1",
      points: 40,
      isAdmin: false,
      createdAt: "2026-02-17T10:00:00.000Z",
      accountId: null,
      godMode: false,
    },
  ],
  total: 2,
  totalPages: 1,
};

const json = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

describe("PlayersSection", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return json({ ok: true });
      if (url.startsWith("/api/admin/users?") && url.includes("venueId=v1")) return json(venuePage);
      if (url.startsWith("/api/admin/users?")) return json(accountsPage);
      return json({ ok: false, error: "unexpected" }, false);
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("opens on All venues and lists accounts, including one with no venue", async () => {
    render(createElement(PlayersSection, { venues }));
    expect(await screen.findByText("drifter")).toBeTruthy();
    expect((screen.getByLabelText("Venue") as HTMLSelectElement).value).toBe("");
    expect(fetchMock.mock.calls[0]?.[0]).not.toContain("venueId");
    expect(screen.queryByText("Reset points")).toBeNull();
    expect(screen.queryByText("Edit")).toBeNull();
  });

  it("switching to a venue lists its players with points; bulk Reset points uses the existing PUT", async () => {
    render(createElement(PlayersSection, { venues }));
    await screen.findByText("drifter");

    fireEvent.change(screen.getByLabelText("Venue"), { target: { value: "v1" } });
    expect(await screen.findByText("legacy")).toBeTruthy();
    expect(screen.getByText("120")).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
    // A legacy profile with no account has no God Mode or Delete.
    expect(screen.getAllByText("Delete")).toHaveLength(1);

    fireEvent.click(screen.getByLabelText("Select all"));
    fireEvent.click(screen.getByText("Reset points"));

    await waitFor(() => expect(screen.getByText("Saved.")).toBeTruthy());
    const puts = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT");
    expect(puts.map(([url]) => url).sort()).toEqual(["/api/admin/users/u1", "/api/admin/users/u2"]);
    for (const [, init] of puts) {
      expect(JSON.parse(String((init as RequestInit).body))).toEqual({ points: 0 });
    }
  });

  it("God Mode goes through the existing accounts action", async () => {
    render(createElement(PlayersSection, { venues }));
    await screen.findByText("drifter");
    fetchMock.mockImplementationOnce(() => json({ ok: true }));
    fireEvent.click(screen.getAllByText("Off")[1]!);
    await waitFor(() => expect(screen.getByText("On")).toBeTruthy());
    const post = fetchMock.mock.calls.find(([url, init]) => url === "/api/admin" && (init as RequestInit)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toEqual({
      resource: "accounts",
      action: "set-god-mode",
      accountId: "a2",
      godMode: true,
    });
  });

  it("ignores an older reply that lands after a newer request (CR-A.1)", async () => {
    let releaseAll: (r: Response) => void = () => {};
    const slowAll = new Promise<Response>((resolve) => {
      releaseAll = resolve;
    });
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("venueId=v1")) return json(venuePage);
      return slowAll;
    });
    render(createElement(PlayersSection, { venues }));
    fireEvent.change(screen.getByLabelText("Venue"), { target: { value: "v1" } });
    expect(await screen.findByText("legacy")).toBeTruthy();
    releaseAll({ ok: true, json: () => Promise.resolve(accountsPage) } as Response);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText("legacy")).toBeTruthy();
    expect(screen.queryByText("drifter")).toBeNull();
    expect(screen.queryByText("No players.")).toBeNull();
  });
});
