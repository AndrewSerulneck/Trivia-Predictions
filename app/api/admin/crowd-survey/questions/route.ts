import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  QUESTION_ID, type QuestionResult, addQuestion, deleteQuestion, editQuestion, listQuestions, parseQuestionFields,
  parseQuestionFilter,
} from "@/lib/crowdSourced/server/surveyQuestions";

// The survey questions' admin (lib/crowdSourced/server/surveyQuestions.ts; docs/crowd-survey-question-admin-plan.md
// Phase 3). Admin-only and deliberately NOT behind the survey's switch.
//   GET    ?tranche=&search=&page=                    one page of questions
//   POST   { question, topic, style, tranche? }       add; returns the new id (no tranche: the server picks)
//   PATCH  { id, question, topic, style, tranche?, ask } edit or switch on/off; the answers stay (D111)
//   DELETE { id, answers }                            delete with its answers (D112); `answers` is the count shown

export const dynamic = "force-dynamic";

const reply = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

const send = <T extends object>(result: QuestionResult<T>) => {
  if (result.ok) return reply({ ok: true, ...result.value });
  const { status, ...refusal } = result;
  return reply(refusal, status);
};

const admin = async (request: Request) => {
  const auth = await requireAdminAuth(request);
  return auth.ok ? { by: auth.adminUsername, denied: null } : { by: "", denied: reply({ ok: false, error: auth.error }, auth.status) };
};

const bodyOf = async (request: Request): Promise<Record<string, unknown>> => {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
};

const idOf = (body: Record<string, unknown>): string | null =>
  typeof body.id === "string" && QUESTION_ID.test(body.id) ? body.id : null;

const invalid = (problems: string[]) => reply({ ok: false, error: "Check the question.", problems }, 400);

export async function GET(request: Request) {
  const { denied } = await admin(request);
  if (denied) return denied;
  return send(await listQuestions(parseQuestionFilter(new URL(request.url).searchParams)));
}

export async function POST(request: Request) {
  const { by, denied } = await admin(request);
  if (denied) return denied;
  const parsed = parseQuestionFields(await bodyOf(request));
  if (!parsed.ok) return invalid(parsed.problems);
  return send(await addQuestion(parsed.fields, by));
}

export async function PATCH(request: Request) {
  const { by, denied } = await admin(request);
  if (denied) return denied;
  const body = await bodyOf(request);
  const id = idOf(body);
  if (!id) return reply({ ok: false, error: "Question not found." }, 404);
  const parsed = parseQuestionFields(body);
  if (!parsed.ok) return invalid(parsed.problems);
  if (typeof body.ask !== "boolean") return invalid(["ask must be true or false"]);
  return send(await editQuestion(id, { ...parsed.fields, ask: body.ask }, by));
}

export async function DELETE(request: Request) {
  const { by, denied } = await admin(request);
  if (denied) return denied;
  const body = await bodyOf(request);
  const id = idOf(body);
  if (!id) return reply({ ok: false, error: "Question not found." }, 404);
  // The count the admin was shown, always: without it a stale screen could delete more than it said.
  if (!Number.isInteger(body.answers) || (body.answers as number) < 0) {
    return reply({ ok: false, error: "Answers changed. Check again." }, 400);
  }
  return send(await deleteQuestion(id, body.answers as number, by));
}
