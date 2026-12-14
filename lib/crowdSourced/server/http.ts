import "server-only";

import { NextResponse } from "next/server";
import { isCrowdSourcedReachable } from "@/lib/crowdSourced/flags";
import type { Failure } from "@/lib/crowdSourced/server/service";
import { StoreUnavailable } from "@/lib/crowdSourced/server/store";
import { rateLimit } from "@/lib/rateLimit";
import { resolveRequestUserId } from "@/lib/serverSession";
import { venuePresenceErrorResponse } from "@/lib/venuePresence";

// Every Crowd Sourced route: 404 while switched off, the player bound to their signed session, never cached.

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const HEADERS = { "Cache-Control": "private, no-store" };

const respond = (status: number, body: object): Response => NextResponse.json(body, { status, headers: HEADERS });

const MAX_BODY = 4096;

export const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY) return {};
  try {
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** Player-supplied ids and keys: short plain text, or nothing. */
export const shortText = (value: unknown, max = 64): string =>
  typeof value === "string" && value.length <= max ? value.trim() : "";

/**
 * An answer or idea id: what `newId` makes (a UUID, or base-36 time and random joined by "-"). Anything else, such as
 * "__proto__", is refused, so it can never become a key that poisons a map of verdicts (CR1.3, F7).
 */
export const clientId = (value: unknown): string =>
  typeof value === "string" && /^[A-Za-z0-9-]{1,64}$/.test(value) ? value : "";

export const badRequest = (): Failure => ({ ok: false, status: 400, code: "bad_event" });

/** Null when the player may go on. Keyed on the player alone: a bar's guests share one address. */
export const limitPlayer = async (
  request: Request,
  userId: string,
  bucket: "crowdSourcedCreateUser" | "crowdSourcedJoinUser",
): Promise<Failure | null> => {
  const result = await rateLimit(request, bucket, { identity: userId, ignoreIp: true });
  if (result.allowed) return null;
  return result.unavailable ? { ok: false, status: 503, code: "busy" } : { ok: false, status: 429, code: "limited" };
};

/** Every service's answer, whatever codes it has of its own. */
type Answer = { ok: true; body: object } | { ok: false; status: number; code: string };

export const handle = async (
  request: Request,
  claimed: unknown,
  run: (userId: string) => Promise<Answer>,
): Promise<Response> => {
  if (!isCrowdSourcedReachable()) return respond(404, { ok: false, code: "not_available" });
  const actor = resolveRequestUserId(request, typeof claimed === "string" ? claimed : null);
  if (actor.forbidden) return respond(403, { ok: false, code: "forbidden" });
  if (!actor.userId || !UUID.test(actor.userId)) return respond(401, { ok: false, code: "signed_out" });
  try {
    const result = await run(actor.userId);
    if (result.ok) return respond(200, result.body);
    const { status, ...body } = result;
    return respond(status, body);
  } catch (error) {
    const presence = venuePresenceErrorResponse(error);
    if (presence) {
      presence.headers.set("Cache-Control", HEADERS["Cache-Control"]);
      return presence;
    }
    if (!(error instanceof StoreUnavailable)) {
      console.error("[CrowdSourced] unexpected", { message: error instanceof Error ? error.message : String(error) });
    }
    return respond(503, { ok: false, code: "unavailable" });
  }
};
