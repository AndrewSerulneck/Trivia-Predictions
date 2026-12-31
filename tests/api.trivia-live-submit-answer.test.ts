import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// An answer is saved for the player whose signed session sent it. The real serverSession runs here, with a secret set.

const mocks = vi.hoisted(() => ({ submit: vi.fn(), presence: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/liveShowdownSubmission", () => ({ submitLiveShowdownAnswer: mocks.submit }));
vi.mock("@/lib/venuePresence", () => ({
  maybeRequireActiveVenuePresence: mocks.presence,
  venuePresenceErrorResponse: () => null,
}));

import { POST } from "@/app/api/trivia/live/submit-answer/route";
import { createSessionCookie } from "@/lib/serverSession";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

const cookieFor = (userId: string) => createSessionCookie(userId).split(";")[0];

const submit = (over: Record<string, unknown> = {}, cookie?: string) =>
  POST(
    new Request("http://localhost/api/trivia/live/submit-answer", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
      body: JSON.stringify({ userId: ME, venueId: "v1", scheduleId: "s1", roundNumber: 1, questionIndex: 1, submittedAnswer: "Paris", ...over }),
    })
  );

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", "test-session-secret");
  mocks.presence.mockReset().mockResolvedValue(undefined);
  mocks.submit.mockReset().mockResolvedValue({ isCorrect: true });
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/trivia/live/submit-answer", () => {
  it("saves your own answer", async () => {
    expect((await submit({}, cookieFor(ME))).status).toBe(200);
    expect(mocks.presence).toHaveBeenCalledWith({ userId: ME, venueId: "v1" });
    expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({ userId: ME, submittedAnswer: "Paris" }));
  });

  it("uses the session's player when the body names nobody", async () => {
    expect((await submit({ userId: undefined }, cookieFor(ME))).status).toBe(200);
    expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({ userId: ME }));
  });

  const forged = `${cookieFor(OTHER).split(".")[0]}.${cookieFor(ME).split(".")[1]}`;
  it.each([
    ["another player's id", { userId: OTHER }, cookieFor(ME)],
    ["another player's forfeit", { userId: OTHER, submittedAnswer: "__FORFEIT__" }, cookieFor(ME)],
    ["no cookie", {}, undefined],
    ["no cookie and no id", { userId: undefined }, undefined],
    ["a changed cookie", { userId: OTHER }, forged],
    ["an unsigned cookie", {}, cookieFor(ME).split(".")[0]],
  ])("refuses %s and saves nothing", async (_name, body, cookie) => {
    const response = await submit(body, cookie);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, error: "Rejoin your venue to play." });
    expect(mocks.presence).not.toHaveBeenCalled();
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("tells the phone the question is over when the answer was for an earlier one", async () => {
    mocks.submit.mockRejectedValue(new Error("This question has ended."));
    const response = await submit({}, cookieFor(ME));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ ok: false, code: "question_ended" });
  });

  it("without a secret (local dev) still takes the id it is given", async () => {
    vi.stubEnv("SESSION_SECRET", "");
    expect((await submit()).status).toBe(200);
    expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({ userId: ME }));
  });
});
