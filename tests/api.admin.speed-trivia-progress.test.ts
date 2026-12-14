import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBudget } from "@/lib/speed-trivia-uniqueness/runtime.cjs";
import { consumeTriviaReviewStream } from "@/lib/triviaReviewParser";
import type { TriviaReviewRecord } from "@/types/triviaReview";
const mocks = vi.hoisted(() => ({ from: vi.fn(), open: vi.fn(), approve: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: mocks.auth }));
vi.mock("@/lib/speedTriviaAdmission", () => ({ openSpeedTriviaAdmission: mocks.open, approveSpeedTrivia: mocks.approve,
  speedTriviaError: (error: { code?: string; conflicts?: string[] }) => ({ code: error.code ?? "write_failed", status: 503, conflicts: error.conflicts ?? [] }) }));
import { POST as diagnostic } from "@/app/api/admin/trivia/review-diagnostic/route";
const row = (id: string) => ({ id, question: `Question ${id}?`, options: ["Ångström", "B", "C", "D"], correct_answer: 0, status: "pending_review", question_pool: "anytime_blitz", answer_format: "multiple_choice" });
const request = (body: unknown, signal?: AbortSignal) => new Request("https://example.invalid/api/admin/trivia/questions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
describe("free authenticated transport diagnostic", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); mocks.auth.mockResolvedValue({ ok: true }); });
  afterEach(() => vi.useRealTimers());
  it("streams for a fixed 45 seconds with a distinct diagnostic conclusion and no question/provider work", async () => {
    const response = await diagnostic(request({})); const records: TriviaReviewRecord[] = [];
    const result = consumeTriviaReviewStream(response, "diagnostic", record => records.push(record));
    await vi.advanceTimersByTimeAsync(0); expect(records[0]).toMatchObject({ type: "start", mode: "diagnostic", durationMs: 45_000 });
    await vi.advanceTimersByTimeAsync(40_000); expect(records.at(-1)).toMatchObject({ type: "heartbeat", elapsedMs: 40_000 });
    await vi.advanceTimersByTimeAsync(5_000); expect(await result).toEqual({ type: "diagnostic_complete", elapsedMs: 45_000, questionReads: 0, questionWrites: 0, providerCalls: 0 });
    expect(mocks.from).not.toHaveBeenCalled(); expect(mocks.open).not.toHaveBeenCalled(); expect(mocks.approve).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
  });
  it("requires admin auth and rejects IDs or caller-specified duration", async () => {
    mocks.auth.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await diagnostic(request({}))).status).toBe(401);
    for (const body of [{ ids: ["a"] }, { durationMs: 300_000 }, null, []]) expect((await diagnostic(request(body))).status).toBe(400);
    expect(mocks.from).not.toHaveBeenCalled(); expect(mocks.open).not.toHaveBeenCalled();
  });
});
