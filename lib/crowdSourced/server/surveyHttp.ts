import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isCrowdSurveyEnabled } from "@/lib/crowdSourced/flags";
import { readBody } from "@/lib/crowdSourced/server/http";
import { StoreUnavailable } from "@/lib/crowdSourced/server/store";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";

// Every /api/ask route (docs/crowd-sourced-plan.md S1): 404 while switched off, signed out, never cached. A person is a
// random cookie; the database keeps only an HMAC of it, so a leaked table can't be matched back to a browser.

const HEADERS = { "Cache-Control": "private, no-store" };

const COOKIE_VALUE = /^[A-Za-z0-9_-]{43}$/;
const CODE = /^[2-9A-HJKMNP-Z]{6}$/;
const SOURCE = /^[a-z0-9][a-z0-9_-]*$/;
const QUESTION_ID = /^cs-\d{3,6}$/;

// Never change CROWD_SURVEY_SECRET (or SESSION_SECRET) while the survey runs: every respondent becomes new.
export const surveySecret = (
  env: Partial<Record<"CROWD_SURVEY_SECRET" | "SESSION_SECRET" | "NODE_ENV", string>> = process.env,
): string | null => {
  const value = env.CROWD_SURVEY_SECRET?.trim() || env.SESSION_SECRET?.trim();
  if (value) return value;
  // Production always has it (checked 2026-12-05 with `vercel env ls`); without it nothing is saved.
  return env.NODE_ENV === "production" ? null : "crowd-survey-dev-secret";
};

const hmac = (key: string, text: string): Buffer => createHmac("sha256", key).update(text).digest();

export const newCookieValue = (): string => randomBytes(32).toString("base64url");

/** The cookie the person already has, if it's one we could have set. */
export const cookieValue = (request: Request): string | null => {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === RULES.cookieName) {
      const value = rest.join("=");
      return COOKIE_VALUE.test(value) ? value : null;
    }
  }
  return null;
};

export const respondentHash = (value: string, key: string): string => hmac(key, `crowd-survey:respondent:${value}`).toString("hex");

// A sitting: the questions served, when, to whom. Signed rather than stored, so serving costs no write. The person isn't
// in the token itself, only in its signature, so one person's token is no use to another.
const sittingSignature = (key: string, hash: string, at: number, ids: readonly string[]): Buffer =>
  hmac(key, `crowd-survey:sitting:${hash}:${at}:${ids.join("~")}`).subarray(0, 24);

export const signSitting = (key: string, hash: string, at: number, ids: readonly string[]): string =>
  `${at}.${ids.join("~")}.${sittingSignature(key, hash, at, ids).toString("base64url")}`;

export const readSitting = (key: string, hash: string, token: unknown, now: number): { at: number; ids: string[] } | null => {
  if (typeof token !== "string" || token.length > 400) return null;
  const [atText, idsText, signature, extra] = token.split(".");
  if (extra !== undefined || !atText || !idsText || !signature || !/^\d{13}$/.test(atText)) return null;
  const at = Number(atText);
  const ids = idsText.split("~");
  if (ids.length > RULES.sitting || !ids.every((id) => QUESTION_ID.test(id))) return null;
  const expected = sittingSignature(key, hash, at, ids);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  if (at > now + 60_000 || now - at > RULES.sittingTtlMs) return null;
  return { at, ids };
};

/** The `s` link tag (`?s=reddit-samplesize`), or nothing. */
export const cleanSource = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const source = value.trim().toLowerCase();
  return source.length <= RULES.sourceMax && SOURCE.test(source) ? source : null;
};

/** The `r` share code someone arrived with, or nothing. */
export const cleanCode = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return CODE.test(code) ? code : null;
};

export const cleanQuestionId = (value: unknown): string | null => (typeof value === "string" && QUESTION_ID.test(value) ? value : null);

/** Anything in the hidden field: a form-filling bot. Answered as if all went well, and nothing is kept. */
export const isHoneypot = (body: Record<string, unknown>): boolean => typeof body.website === "string" && body.website.trim() !== "";

export const respond = (status: number, body: object, cookie?: string): Response => {
  const response = NextResponse.json(body, { status, headers: HEADERS });
  if (cookie) {
    response.cookies.set(RULES.cookieName, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/ask",
      maxAge: RULES.cookieMaxAgeSeconds,
    });
  }
  return response;
};

export interface SurveyRequest {
  body: Record<string, unknown>;
  key: string;
  now: number;
}

export const handleSurvey = async (request: Request, run: (input: SurveyRequest) => Promise<Response>): Promise<Response> => {
  if (!isCrowdSurveyEnabled()) return respond(404, { ok: false, code: "not_available" });
  // JSON only: a form on another site can't send it without asking first, and nothing here answers that.
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return respond(415, { ok: false, code: "json_only" });
  }
  const key = surveySecret();
  if (!key) {
    console.error("[CrowdSurvey] CROWD_SURVEY_SECRET or SESSION_SECRET is not set");
    return respond(503, { ok: false, code: "unavailable" });
  }
  try {
    return await run({ body: await readBody(request), key, now: Date.now() });
  } catch (error) {
    if (!(error instanceof StoreUnavailable)) {
      console.error("[CrowdSurvey] unexpected", { message: error instanceof Error ? error.message : String(error) });
    }
    return respond(503, { ok: false, code: "unavailable" });
  }
};
