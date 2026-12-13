import { beforeEach, describe, expect, it, vi } from "vitest";

// Question Review → Answers route (docs/admin-simplification-plan.md Phase 13 step 3): admin only; Andrew's call is
// saved only for a well-formed ruling key.
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ auth: vi.fn(), read: vi.fn(), decide: vi.fn() }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: mocks.auth }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
vi.mock("@/lib/liveTriviaVerdicts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/liveTriviaVerdicts")>()),
  readAnswerDisagreements: mocks.read,
  decideAnswer: mocks.decide,
}));
import { GET, POST } from "@/app/api/admin/trivia/live-answers/route";

const KEY = { questionSlug: "pompeii-volcano", keyHash: "b".repeat(32), normalizedAnswer: "vesuvio", promptVersion: 2 };
const post = (body: unknown) => POST(new Request("https://example.invalid/api/admin/trivia/live-answers", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ ok: true });
  mocks.read.mockResolvedValue([]);
  mocks.decide.mockResolvedValue(true);
});

describe("live-answers route", () => {
  it("requires an admin", async () => {
    mocks.auth.mockResolvedValue({ ok: false, error: "Unauthorized", status: 401 });
    expect((await GET(new Request("https://example.invalid/api/admin/trivia/live-answers"))).status).toBe(401);
    expect((await post({ action: "accept", key: KEY })).status).toBe(401);
    expect(mocks.decide).not.toHaveBeenCalled();
  });

  it("saves accept and reject for a well-formed key only, with nothing extra passed through", async () => {
    expect(await (await post({ action: "accept", key: { ...KEY, extra: "x" } })).json()).toEqual({ ok: true, decided: true });
    expect(mocks.decide).toHaveBeenCalledWith(KEY, true);
    await post({ action: "reject", key: KEY });
    expect(mocks.decide).toHaveBeenLastCalledWith(KEY, false);
    for (const bad of [{ action: "keep", key: KEY }, { action: "accept", key: { ...KEY, keyHash: "x" } }, { action: "accept", key: { ...KEY, promptVersion: 0 } },
      { action: "accept", key: { ...KEY, normalizedAnswer: "" } }, { action: "accept" }]) {
      expect((await post(bad)).status).toBe(400);
    }
    expect(mocks.decide).toHaveBeenCalledTimes(2);
  });

  // F-D6 (CR-D.3): the ruling was already decided (the tab open twice), so nothing was saved; never say "Saved.".
  it("refuses a ruling that was already decided", async () => {
    mocks.decide.mockResolvedValue(false);
    const response = await post({ action: "accept", key: KEY });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ ok: false, error: "Already decided." });
  });
});
