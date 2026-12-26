import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: mocks.from } }));

import { POST } from "@/app/api/analytics/events/route";
import { flushAnalytics, trackStoryShareCompleted, trackStoryShareOpened } from "@/lib/analytics";

/**
 * A share from the tap to `story_share_events` (docs/instagram-growth-plan.md Phase A1). The phone keeps events in a
 * queue and sends them in batches: nothing recorded may be lost on the way, and one bad event may not block the rest.
 */

const USER_ID = "00000000-0000-4000-8000-000000000001";
const QUEUE_KEY = "tp:analytics-queue:v1";

const createStorage = (): Storage => {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    removeItem: (key: string) => void values.delete(key),
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

type SavedRow = { event_id: string; event_type: string; game_type: string; picture_kind: string | null };
type WriteError = { message: string; code?: string };

let saved: SavedRow[];
let nextError: (row: SavedRow) => WriteError | null;
let memberError: WriteError | null;

const queued = (): Array<{ requestId: string; type: string }> =>
  JSON.parse(window.sessionStorage.getItem(QUEUE_KEY) ?? "[]") as Array<{ requestId: string; type: string }>;

const share = (storyShareId: string) => ({ storyShareId, gameType: "live-trivia" as const });

/** fetch → the real route, as production does. */
const send = async (_url: string, init: RequestInit): Promise<Response> =>
  POST(new Request("http://localhost/api/analytics/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: init.body }));

beforeEach(() => {
  saved = [];
  nextError = () => null;
  memberError = null;
  const localStorage = createStorage();
  vi.stubGlobal("window", { localStorage, sessionStorage: createStorage() });
  localStorage.setItem("tp:user-id", USER_ID);
  localStorage.setItem("tp:venue-id", "venue-a");
  vi.stubGlobal("fetch", vi.fn(send));
  vi.spyOn(console, "error").mockImplementation(() => {});

  mocks.from.mockReset();
  mocks.from.mockImplementation((table: string) => {
    if (table === "users") {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: memberError ? null : { id: USER_ID }, error: memberError }) };
      return query;
    }
    return {
      upsert: async (row: SavedRow) => {
        const error = nextError(row);
        if (!error) saved.push(row);
        return { error };
      },
    };
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("share events reach the database", () => {
  it("saves a share from the tap to the table", async () => {
    trackStoryShareOpened(share("a"));
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await flushAnalytics();
    expect(saved.map((row) => row.event_type)).toEqual(["story_share_opened", "story_share_completed"]);
    expect(queued()).toEqual([]);
  });

  it("says whether it was a selfie, a chosen photo or a design; anything else is saved as unknown", async () => {
    for (const pictureKind of ["selfie", "photo", "design", null, "video" as "photo"] as const) {
      trackStoryShareOpened({ ...share("a"), pictureKind });
    }
    trackStoryShareOpened(share("a"));
    await flushAnalytics();
    expect(saved.map((row) => row.picture_kind)).toEqual(["selfie", "photo", "design", null, null, null]);
  });

  it("keeps an event recorded while a send is under way", async () => {
    trackStoryShareOpened(share("a"));
    const sending = flushAnalytics();
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await sending;
    expect(queued().map((event) => event.type)).toEqual(["story_share_completed"]);
    await flushAnalytics();
    expect(saved.map((row) => row.event_type)).toEqual(["story_share_opened", "story_share_completed"]);
  });

  it("keeps an event recorded while a send fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    trackStoryShareOpened(share("a"));
    const sending = flushAnalytics();
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await sending;
    expect(queued().map((event) => event.type)).toEqual(["story_share_opened", "story_share_completed"]);
  });

  it("saves an event on the retry after the database was briefly down", async () => {
    nextError = () => ({ message: "connection reset", code: "08006" });
    trackStoryShareOpened(share("a"));
    await flushAnalytics();
    expect(queued()).toHaveLength(1);

    nextError = () => null;
    await flushAnalytics();
    expect(saved).toHaveLength(1);
    expect(queued()).toEqual([]);
  });

  it("one event the database will never take does not hold back the others", async () => {
    nextError = (row) => (row.event_type === "story_share_opened" ? { message: "violates check constraint", code: "23514" } : null);
    trackStoryShareOpened(share("a"));
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await flushAnalytics();
    expect(saved.map((row) => row.event_type)).toEqual(["story_share_completed"]);
    expect(queued()).toEqual([]);
  });

  const sendTimes = async (times: number) => {
    for (let send = 0; send < times; send += 1) await flushAnalytics();
  };
  const refuseOpened = (row: SavedRow) =>
    row.event_type === "story_share_opened" ? { message: "column does not exist", code: "PGRST204" } : null;

  it("gives up on an event the database keeps refusing, so the ones behind it are saved", async () => {
    nextError = refuseOpened;
    trackStoryShareOpened(share("a"));
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await sendTimes(5);
    expect(queued()).toHaveLength(2);
    await sendTimes(2);
    expect(saved.map((row) => row.event_type)).toEqual(["story_share_completed"]);
    expect(queued()).toEqual([]);
  });

  it("loses nothing while the database is down, however long", async () => {
    nextError = () => ({ message: "connection failure", code: "08006" });
    trackStoryShareOpened(share("a"));
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await sendTimes(10);
    nextError = () => null;
    await flushAnalytics();
    expect(saved.map((row) => row.event_type)).toEqual(["story_share_opened", "story_share_completed"]);
    expect(queued()).toEqual([]);
  });

  it("sends the events saved before a failure only once", async () => {
    nextError = (row) => (row.event_type === "story_share_completed" ? { message: "permission denied", code: "42501" } : null);
    trackStoryShareOpened(share("a"));
    trackStoryShareCompleted({ ...share("a"), shareStatus: "shared" });
    await flushAnalytics();
    expect(queued().map((event) => event.type)).toEqual(["story_share_completed"]);
    nextError = () => null;
    await flushAnalytics();
    expect(saved.map((row) => row.event_type)).toEqual(["story_share_opened", "story_share_completed"]);
  });

  it("keeps a game start when the player check itself cannot reach the database", async () => {
    memberError = { message: "connection failure", code: "08006" };
    window.sessionStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([
        {
          requestId: "00000000-0000-4000-8000-0000000000aa",
          type: "game_start",
          gameSessionId: "00000000-0000-4000-8000-0000000000bb",
          gameType: "bingo",
          userId: USER_ID,
          venueId: "venue-a",
          event_type: "game_start",
        },
      ])
    );
    await sendTimes(10);
    expect(queued()).toHaveLength(1);
    memberError = null;
    await flushAnalytics();
    expect(saved).toHaveLength(1);
    expect(queued()).toEqual([]);
  });
});
