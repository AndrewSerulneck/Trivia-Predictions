import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import type { AdminResult } from "@/lib/crowdSourced/server/admin";
import {
  changeSurveyStatus, changeSurveyWindow, getSurveyAnswers, getSurveyOverview, getSurveyRoundsReady, getSurveyTranche,
  parseStatusChange, parseWindowChange,
} from "@/lib/crowdSourced/server/surveyAdmin";

// Admin panel for the survey page (lib/crowdSourced/server/surveyAdmin.ts). Admin-only and deliberately NOT behind the
// survey's switch, so answers can be checked while it is off. It shows what people typed: never open it to anyone else.

export const dynamic = "force-dynamic";

const reply = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

const send = <T>(name: string, result: AdminResult<T>) =>
  result.ok ? reply({ ok: true, [name]: result.value }) : reply({ ok: false, error: result.error }, result.status);

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return reply({ ok: false, error: auth.error }, auth.status);
  const query = new URL(request.url).searchParams;
  const question = query.get("question");
  if (question !== null) return send("answers", await getSurveyAnswers(question, Number(query.get("page") ?? 1)));
  if (query.has("tranche")) return send("questions", await getSurveyTranche(Number(query.get("tranche"))));
  if (query.has("ready")) return send("ready", await getSurveyRoundsReady());
  return send("overview", await getSurveyOverview());
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return reply({ ok: false, error: auth.error }, auth.status);
  const body: unknown = await request.json().catch(() => null);
  // Everyone who arrived in a time window (a preview only counts), or one person, or one whole link tag.
  const window = parseWindowChange(body);
  if (window) return send("window", await changeSurveyWindow(window, auth.adminUsername));
  const change = parseStatusChange(body);
  if (!change) return reply({ ok: false, error: "Nothing to change." }, 400);
  return send("changed", await changeSurveyStatus(change, auth.adminUsername));
}
