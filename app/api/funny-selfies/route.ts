import { NextResponse } from "next/server";
import { readVenueState } from "@/lib/alcoholPrizeGuard";
import { FACE_LAW_STATES, isFaceTrackingFineIn } from "@/lib/faceFilters/faceLaw";
import { areFunnySelfiesOnAt } from "@/lib/socialShare/funnySelfies";

export const runtime = "nodejs";

/**
 * May this venue's players have the funny selfie filters? Asked once, when the share sheet opens for somebody who would get
 * one (docs/funny-selfie-filters-plan.md F4), and the CDN keeps the answer for ten minutes: at most one small read per venue
 * in that time, and none while no state is off. If a state is needed and can't be read the answer is no, and it isn't kept.
 */
export const GET = async (request: Request) => {
  const venueId = (new URL(request.url).searchParams.get("venueId") ?? "").trim();
  if (!venueId || !areFunnySelfiesOnAt(venueId)) return NextResponse.json({ allowed: false });
  const state = FACE_LAW_STATES.length > 0 ? await readVenueState(venueId) : null;
  return NextResponse.json(
    { allowed: isFaceTrackingFineIn(state) },
    { headers: { "Cache-Control": state === undefined ? "no-store" : "public, s-maxage=600" } },
  );
};
