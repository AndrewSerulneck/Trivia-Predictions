import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ from: vi.fn(), find: vi.fn(), write: vi.fn(), approve: vi.fn(), open: vi.fn(), replace: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: async () => ({ ok: true }) }));
vi.mock("@/lib/liveShowdownAdmin", () => ({ replaceSessionQuestion: mocks.replace }));
vi.mock("@/lib/speedTriviaAdmission", () => ({ findTriviaAdmissionRow: mocks.find, writeSpeedTrivia: mocks.write, approveSpeedTrivia: mocks.approve, openSpeedTriviaAdmission: mocks.open, speedTriviaError: (e: { code?: string }) => ({ status: e.code === "duplicate" || e.code === "retired" ? 409 : 503, code: e.code, conflicts: [] }) }));
import { PATCH, DELETE } from "@/app/api/admin/trivia/questions/[id]/route";
const row = { id: "10000000-0000-4000-8000-000000000001", slug: "fixture", status: "pending_review", question_pool: "anytime_blitz", answer_format: "multiple_choice", question: "Fixture question?", options: ["A", "B", "C", "D"], correct_answer: 0, category: "Science" };
const request = (method: string, body: unknown) => new Request("https://example.invalid/api/admin/trivia/questions", { method, body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const params = { params: Promise.resolve({ id: row.id }) };
describe("admin review admission behavior", () => {
 beforeEach(() => { vi.clearAllMocks(); mocks.find.mockResolvedValue(row); mocks.open.mockResolvedValue({ budget: { assertTime: vi.fn() } }); mocks.write.mockResolvedValue(row); mocks.approve.mockResolvedValue(row); });
 it("checks final edited Speed content and refuses write-in answer conversion", async () => {
  const edited = await PATCH(request("PATCH", { question: "Edited question?", options: row.options, correctAnswer: 2 }), params);
  expect(edited.status).toBe(200); expect(mocks.write).toHaveBeenCalledWith({ question: "Edited question?", options: row.options, correct_answer: 2 }, row);
  expect(mocks.from).not.toHaveBeenCalled();
  const refused = await PATCH(request("PATCH", { answer: "Single write-in answer" }), params);
  expect(refused.status).toBe(400); expect(mocks.write).toHaveBeenCalledTimes(1);
 });
 it("keeps Speed deletion out of Live replacement helpers", async () => {
  const query = { eq: vi.fn(), select: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn() };
  query.eq.mockReturnValue(query); query.select.mockReturnValue(query); query.limit.mockReturnValue(query); query.maybeSingle.mockResolvedValue({ data: row, error: null });
  mocks.from.mockReturnValue({ update: () => query });
  expect((await DELETE(request("DELETE", {}), params)).status).toBe(200);
  expect(mocks.replace).not.toHaveBeenCalled(); expect(mocks.from).toHaveBeenCalledTimes(1);
 });
 it("preserves Live PATCH behavior without requiring Speed verification", async () => {
  mocks.find.mockResolvedValue({ ...row, question_pool: "live_showdown", answer_format: "write_in" });
  const query = { eq: vi.fn(), select: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn() };
  query.eq.mockReturnValue(query); query.select.mockReturnValue(query); query.limit.mockReturnValue(query); query.maybeSingle.mockResolvedValue({ data: { ...row, question_pool: "live_showdown" }, error: null });
  const update = vi.fn(() => query); mocks.from.mockReturnValue({ update });
  expect((await PATCH(request("PATCH", { answer: "Canonical answer", acceptableAnswers: ["Alias"] }), params)).status).toBe(200);
  expect(update).toHaveBeenCalledWith({ options: ["Canonical answer", "Alias"], correct_answer: 0 }); expect(mocks.write).not.toHaveBeenCalled(); expect(mocks.open).not.toHaveBeenCalled();
 });
});
