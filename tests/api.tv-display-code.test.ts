import { beforeEach, describe, expect, it, vi } from "vitest";

// docs/live-trivia-pregame-and-display-cleanup-plan.md Phase 4 — GET /tv/<code>, the short
// display link. Known code → that venue's display; anything else → /info. A malformed code
// never reaches the database.

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => {
  const chain = {
    select: (columns: string) => {
      mocks.select(columns);
      return chain;
    },
    eq: (column: string, value: string) => {
      mocks.eq(column, value);
      return chain;
    },
    maybeSingle: () => mocks.maybeSingle(),
  };
  return {
    supabaseAdmin: {
      from: (table: string) => {
        mocks.from(table);
        return chain;
      },
    },
  };
});

import { GET } from "@/app/tv/[code]/route";
import { findVenueByDisplayCode } from "@/lib/displayCodeLookup";
import { gameUrl, marketingUrl } from "@/lib/domainSplit";

const call = (code: string) =>
  GET(new Request(`https://hightopchallenge.com/tv/${code}`) as never, { params: Promise.resolve({ code }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.maybeSingle.mockResolvedValue({ data: { id: "venue-abc" }, error: null });
});

describe("GET /tv/<code>", () => {
  it("redirects a known code to the venue's display (307, no-store)", async () => {
    const res = await call("K7M2");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(gameUrl("/venue/venue-abc/screen"));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.from).toHaveBeenCalledWith("venues");
    expect(mocks.select).toHaveBeenCalledWith("id");
    expect(mocks.eq).toHaveBeenCalledWith("display_code", "K7M2");
  });

  it("is case-insensitive", async () => {
    await call("k7m2");
    expect(mocks.eq).toHaveBeenCalledWith("display_code", "K7M2");
  });

  // docs/tv-remote-control-plan.md D14: the keyboard test flag survives the redirect in development only.
  it("forwards ?tvtest=1 in development, never in production", async () => {
    const open = async () =>
      (
        await GET(new Request("https://hightopchallenge.com/tv/K7M2?tvtest=1&x=1") as never, {
          params: Promise.resolve({ code: "K7M2" }),
        })
      ).headers.get("location");
    expect(await open()).toBe(gameUrl("/venue/venue-abc/screen?tvtest=1"));
    vi.stubEnv("NODE_ENV", "production");
    expect(await open()).toBe(gameUrl("/venue/venue-abc/screen"));
    vi.unstubAllEnvs();
  });

  it("sends an unknown code to /info", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    const res = await call("ZZZZ");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(marketingUrl("/info"));
  });

  it("sends a database error to /info", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: { message: "down" } });
    const res = await call("K7M2");
    expect(res.headers.get("location")).toBe(marketingUrl("/info"));
  });

  it.each(["K7M", "K7M22", "IL0U", "K7M%", "help", ""])("sends malformed %j to /info without a read", async (code) => {
    const res = await call(code);
    expect(res.headers.get("location")).toBe(marketingUrl("/info"));
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

// docs/tv-remote-control-plan.md Phase 7: the typed code's lookup also answers the name the display shows.
describe("findVenueByDisplayCode", () => {
  it("answers the id and the display name, else the venue name, in the same one read", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { id: "venue-abc", name: "Murphys LLC", display_name: "Murphy's Taproom" }, error: null });
    expect(await findVenueByDisplayCode("k7m2")).toEqual({ id: "venue-abc", name: "Murphy's Taproom" });
    expect(mocks.select).toHaveBeenCalledWith("id, name, display_name, screen_enabled");
    expect(mocks.eq).toHaveBeenCalledWith("display_code", "K7M2");
    mocks.maybeSingle.mockResolvedValue({ data: { id: "venue-abc", name: "Murphy's", display_name: " " }, error: null });
    expect(await findVenueByDisplayCode("K7M2")).toEqual({ id: "venue-abc", name: "Murphy's" });
  });

  // Phase 9.1: connecting to a display that is off would leave the TV on a 404.
  it("answers a venue whose display is off like an unknown code; null counts as on", async () => {
    const row = { id: "venue-abc", name: "Murphy's", display_name: null };
    mocks.maybeSingle.mockResolvedValue({ data: { ...row, screen_enabled: false }, error: null });
    expect(await findVenueByDisplayCode("K7M2")).toBeNull();
    mocks.maybeSingle.mockResolvedValue({ data: { ...row, screen_enabled: null }, error: null });
    expect(await findVenueByDisplayCode("K7M2")).toEqual({ id: "venue-abc", name: "Murphy's" });
  });

  it("is null for an unknown or malformed code, or a failed read", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await findVenueByDisplayCode("ZZZZ")).toBeNull();
    mocks.maybeSingle.mockResolvedValue({ data: null, error: { message: "down" } });
    expect(await findVenueByDisplayCode("K7M2")).toBeNull();
    vi.clearAllMocks();
    expect(await findVenueByDisplayCode("K7")).toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
