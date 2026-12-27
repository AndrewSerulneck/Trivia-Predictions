import { NextResponse } from "next/server";
import { AdvertiseError, pauseAdvertise, previewAdvertise, readAdvertise, saveAdvertise, skipAdvertised } from "@/lib/social/advertise";
import { choiceFrom, type AdvertiseAccounts, type AdvertiseChoices } from "@/lib/social/advertiseChoices";
import { guardOwnerSocialVenue, socialJsonError } from "@/lib/social/ownerSocialGuard";

/**
 * "We'll advertise your games" (docs/instagram-growth-plan.md Phase C4). GET ?venueId= once per sheet open (and it may move at
 * most two unfinished Recent posts forward, as the Post now panel does). POST { venueId, action }: preview | save | pause | skip.
 */
export const maxDuration = 90;

const NO_STORE = { headers: { "Cache-Control": "no-store" } };
const MOST_CHOICES = 40;
const KEY_PATTERN = /^(whats_on|game:[a-z_]{1,40}|schedule:[A-Za-z0-9_:-]{1,80})$/;

const failed = (venueId: string, error: unknown): Response => {
  if (error instanceof AdvertiseError) return socialJsonError(error.status, error.message);
  console.error("[SocialAdvertise] failed", { venueId, error: error instanceof Error ? error.message : "unknown" });
  return socialJsonError(500, "That didn't work. Try again.");
};

const choicesFrom = (value: unknown): AdvertiseChoices | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MOST_CHOICES) return null;
  const choices: AdvertiseChoices = {};
  for (const [key, raw] of entries) {
    const choice = choiceFrom(raw);
    if (!KEY_PATTERN.test(key) || !choice) return null;
    choices[key] = choice;
  }
  return choices;
};

const accountsFrom = (value: unknown): AdvertiseAccounts => {
  const { instagram, facebook } = (value ?? {}) as Record<string, unknown>;
  return { ...(typeof instagram === "string" ? { instagram } : {}), ...(typeof facebook === "string" ? { facebook } : {}) };
};

export async function GET(request: Request) {
  const venueId = new URL(request.url).searchParams.get("venueId")?.trim() ?? "";
  const gate = await guardOwnerSocialVenue(request, venueId);
  if ("response" in gate) return gate.response;
  try {
    return NextResponse.json(await readAdvertise(venueId), NO_STORE);
  } catch (error) {
    return failed(venueId, error);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const venueId = typeof body?.venueId === "string" ? body.venueId.trim() : "";
  const gate = await guardOwnerSocialVenue(request, venueId);
  if ("response" in gate) return gate.response;

  try {
    if (body?.action === "pause") return NextResponse.json(await pauseAdvertise(venueId), NO_STORE);
    if (body?.action === "skip" && typeof body.postId === "string") {
      return NextResponse.json(await skipAdvertised(venueId, body.postId.slice(0, 160)), NO_STORE);
    }
    const choices = choicesFrom(body?.choices);
    if (choices && body?.action === "preview") {
      return NextResponse.json({ ok: true, upcoming: await previewAdvertise(venueId, choices) }, NO_STORE);
    }
    if (choices && body?.action === "save") {
      const saved = await saveAdvertise({ venueId, ownerId: gate.auth.ownerId, choices, turnOn: body.turnOn === true, accounts: accountsFrom(body.accounts) });
      return NextResponse.json(saved, NO_STORE);
    }
    return socialJsonError(400, "That didn't work. Try again.");
  } catch (error) {
    return failed(venueId, error);
  }
}
