import "server-only";

import { randomBytes } from "node:crypto";
import { checkBotId } from "botid/server";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { findRespondent, newShareCode, readSurveyCounts, readSurveyQuestions, saveAnswer } from "@/lib/crowdSourced/server/survey";
import {
  type SurveyRequest, cleanCode, cleanQuestionId, cleanSource, cookieValue, isHoneypot, newCookieValue, readSitting, respond,
  respondentHash, signSitting,
} from "@/lib/crowdSourced/server/surveyHttp";
import { pickSitting } from "@/lib/crowdSourced/survey/pick";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { type RateLimitBucket, rateLimit } from "@/lib/rateLimit";

// What /api/ask/start, /answer and /next do (docs/crowd-sourced-plan.md S1 steps 5–7; D92, D93, D96, D97, D100).
//
// Never sent: any other person's answer, or anything about others, before or after this person answers (D93, D116). A
// saved answer gets back only `{ saved: true }`, so the page can count it toward 25 / 50 / 100; no count of any kind.

/** One sitting's questions, as the page shows them. */
export interface ServedQuestion { id: string; question: string }

const serve = async (key: string, hash: string, done: readonly string[], now: number): Promise<{ questions: ServedQuestion[]; sitting: string }> => {
  const [questions, counts] = await Promise.all([readSurveyQuestions(now), readSurveyCounts(now)]);
  const picked = pickSitting({ questions, counts, done: new Set(done), seed: randomBytes(4).readUInt32BE(0) });
  const ids = picked.map((q) => q.id);
  return { questions: picked.map((q) => ({ id: q.id, question: q.question })), sitting: ids.length ? signSitting(key, hash, now, ids) : "" };
};

const limited = async (request: Request, buckets: RateLimitBucket[]): Promise<Response | null> => {
  for (const bucket of buckets) {
    const result = await rateLimit(request, bucket);
    if (!result.allowed) {
      return result.unavailable ? respond(503, { ok: false, code: "unavailable" }) : respond(429, { ok: false, code: "limited" });
    }
  }
  return null;
};

/** POST /api/ask/start `{ adult, s?, r? }`: the person (made if new, after "I'm 18 or older"), their code, 10 questions. */
// Only a new person is checked: one check per arrival, never per answer. If BotID can't answer, the person goes on
// and the address limits (D109) still hold.
const looksLikeBot = async (): Promise<boolean> => {
  try {
    const { isBot, isVerifiedBot } = await checkBotId();
    return isBot && !isVerifiedBot;
  } catch {
    return false;
  }
};

export const startSurvey = async (request: Request, { body, key, now }: SurveyRequest): Promise<Response> => {
  if (isHoneypot(body)) return respond(200, { ok: true, code: newShareCode(), answered: 0, questions: [], sitting: "" });

  const existing = cookieValue(request);
  let cookie: string | undefined;
  let hash = existing ? respondentHash(existing, key) : "";
  let person = existing ? await findRespondent(hash, null) : ({ found: false } as const);
  if (!person.found) {
    if (body.adult !== true) return respond(400, { ok: false, code: "adult" });
    // BotID Basic (free; F33): a bot gets the honeypot's empty answer, so it learns nothing (D102).
    if (await looksLikeBot()) return respond(200, { ok: true, code: newShareCode(), answered: 0, questions: [], sitting: "" });
    const stop = await limited(request, ["crowdSurveyStartIp", "crowdSurveyStartIpDay"]);
    if (stop) return stop;
    cookie = existing ?? newCookieValue();
    hash = respondentHash(cookie, key);
    person = await findRespondent(hash, { source: cleanSource(body.s), refCode: cleanCode(body.r) });
    if (!person.found) return respond(503, { ok: false, code: "unavailable" });
  }
  const served = await serve(key, hash, person.done, now);
  return respond(200, { ok: true, code: person.code, answered: person.answered, ...served }, cookie);
};

/** POST /api/ask/next: 10 more. The page calls it after every 10, by itself until SURVEY_RULES.run (D151). */
export const nextSurvey = async (request: Request, { key, now }: SurveyRequest): Promise<Response> => {
  const value = cookieValue(request);
  if (!value) return respond(401, { ok: false, code: "start" });
  const stop = await limited(request, ["crowdSurveyNextIp"]);
  if (stop) return stop;
  const hash = respondentHash(value, key);
  const person = await findRespondent(hash, null);
  if (!person.found) return respond(401, { ok: false, code: "start" });
  return respond(200, { ok: true, answered: person.answered, ...(await serve(key, hash, person.done, now)) });
};

/** Single spaces, no control characters, trimmed. */
const tidy = (text: string): string => text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();

/** POST /api/ask/answer `{ sitting, questionId, answer }` or `{ sitting, questionId, skip: true }`. */
export const answerSurvey = async (request: Request, { body, key, now }: SurveyRequest): Promise<Response> => {
  const value = cookieValue(request);
  if (!value) return respond(401, { ok: false, code: "start" });
  // Quietly: a bot learns nothing, and nothing is kept.
  if (isHoneypot(body)) return respond(200, { ok: true });

  const hash = respondentHash(value, key);
  const sitting = readSitting(key, hash, body.sitting, now);
  if (!sitting) return respond(400, { ok: false, code: "stale" });
  const questionId = cleanQuestionId(body.questionId);
  if (!questionId || !sitting.ids.includes(questionId)) return respond(400, { ok: false, code: "unknown_question" });

  const skip = body.skip === true;
  let answer: string | null = null;
  let normalized: string | null = null;
  if (!skip) {
    answer = typeof body.answer === "string" ? tidy(body.answer) : "";
    if (!answer || answer.length > RULES.answerMax) return respond(400, { ok: false, code: "length" });
    normalized = normalizeAnswer(answer);
    if (!normalized) return respond(400, { ok: false, code: "length" });
  }
  // Sooner than a person could read the question: refused, quietly, with nothing to learn from.
  if (!skip && now - sitting.at < RULES.minAnswerMs) return respond(200, { ok: true });

  // Last before the save, so a request that could save nothing doesn't use the address's day (D109).
  const stop = await limited(request, ["crowdSurveyAnswerIpDay"]);
  if (stop) return stop;

  const saved = await saveAnswer({ hash, questionId, answer, normalized, flagged: answer !== null && checkContent(answer) === "blocked" });
  switch (saved.status) {
    case "unknown":
      return respond(401, { ok: false, code: "start" });
    case "unknown_question":
      // Deleted or switched off in /admin while it was on this person's screen (D112).
      return respond(400, { ok: false, code: "unknown_question" });
    case "limited":
      return respond(429, { ok: false, code: "limited" });
    case "too_fast":
      return respond(200, { ok: true });
    default:
      // Flagged text is counted like any other and, like any other, never sent back.
      return respond(200, saved.skipped ? { ok: true, skipped: true } : { ok: true, saved: true });
  }
};
