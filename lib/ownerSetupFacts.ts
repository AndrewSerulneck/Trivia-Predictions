import "server-only";

import type { OwnerSetupFacts } from "@/lib/ownerSetup";
import { listVenueRules } from "@/lib/social/autopostRules";
import { isSocialPostNowLive } from "@/lib/social/flags";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getVenueBrand } from "@/lib/venueBrandStore";

// What a newly signed-up venue has done, for the dashboard's one "Finish setting up" line (docs/instagram-growth-plan.md D3).
// The caller checks ownership first.
//
// Cost: one row by primary key per dashboard load. Only a venue that signed itself up in the last 30 days reads more:
// its brand row, and its posting rules where Instagram can be connected.

const SETUP_WINDOW_MS = 30 * 24 * 60 * 60_000;

export const readOwnerSetupFacts = async (venueId: string, now: Date = new Date()): Promise<OwnerSetupFacts | null> => {
  if (!supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from("venues")
    .select("self_serve_created_at, hidden")
    .eq("id", venueId)
    .maybeSingle<{ self_serve_created_at: string | null; hidden: boolean | null }>();
  if (error) throw new Error(error.message);
  // A hidden venue hasn't paid: finishing the payment comes first, and unpaid sign-ups are cleared away.
  if (data?.hidden !== false) return null;
  const created = Date.parse(data?.self_serve_created_at ?? "");
  if (!Number.isFinite(created) || now.getTime() - created > SETUP_WINDOW_MS) return null;

  const [brand, rules] = await Promise.all([
    getVenueBrand(venueId),
    isSocialPostNowLive(venueId) ? listVenueRules(venueId) : Promise.resolve(null),
  ]);
  return { logo: brand.logo !== null, advertise: rules === null ? null : rules.length > 0 };
};
