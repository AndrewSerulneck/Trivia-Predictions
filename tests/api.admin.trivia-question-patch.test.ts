import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ find: vi.fn(), write: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: vi.fn() } }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: async () => ({ ok: true }) }));
vi.mock("@/lib/liveShowdownAdmin", () => ({ replaceSessionQuestion: vi.fn() }));
vi.mock("@/lib/speedTriviaAdmission", () => ({
  findTriviaAdmissionRow: mocks.find,
  writeSpeedTrivia: mocks.write,
  speedTriviaError: () => ({ status: 503, code: "x", conflicts: [] }),
}));
import { PATCH } from "@/app/api/admin/trivia/questions/[id]/route";

const row = { id: "r1", question_pool: "anytime_blitz", options: ["A", "B", "C", "D"], correct_answer: 2 };
const call = (body: unknown) =>
  PATCH(new Request("https://example.invalid/x", { method: "PATCH", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: row.id }),
  });

describe("Speed edit with blank options", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.find.mockResolvedValue(row);
    mocks.write.mockResolvedValue(row);
  });
  it("moves the correct index with the kept options", async () => {
    const response = await call({ options: ["A", "", "C", "D"], correctAnswer: 2 });
    expect(response.status).toBe(200);
    expect(mocks.write).toHaveBeenCalledWith({ options: ["A", "C", "D"], correct_answer: 1 }, row);
  });
  it("refuses a blank correct option", async () => {
    const response = await call({ options: ["A", "B", "", ""], correctAnswer: 2 });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "The correct option can't be blank." });
    expect(mocks.write).not.toHaveBeenCalled();
  });
});
