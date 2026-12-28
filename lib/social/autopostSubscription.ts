import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { loadBillingForVenue, unbilledVenueStates } from "@/lib/venueBilling";
import { isBillingCancelled, type VisibilityBillingRow } from "@/lib/venueVisibility";

// Does this bar get automatic posts at all? One answer for the hourly job and the bar's screen (docs/instagram-growth-plan.md F21).

export const venueOwnerId = async (venueId: string): Promise<string | null> => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  const { data, error } = await supabaseAdmin.from("venue_owner_venues").select("owner_id").eq("venue_id", venueId).limit(1);
  if (error) throw new Error(`Failed to read the venue's partner: ${error.message}`);
  return ((data ?? []) as { owner_id: string }[])[0]?.owner_id ?? null;
};

/** A bill that isn't cancelled covers the bar, or it is one we gave its partner free. */
export const isSubscribed = async (venueId: string): Promise<boolean> => {
  const billing = await loadBillingForVenue<VisibilityBillingRow & { id: string; venue_id: string; status: string }>(venueId, "stripe_subscription_id, billing_method");
  if (!billing.ok) throw new Error(billing.error);
  if (billing.row && !isBillingCancelled(billing.row)) return true;
  const ownerId = await venueOwnerId(venueId);
  if (!ownerId) return false;
  const states = await unbilledVenueStates([venueId], new Map([[venueId, ownerId]]));
  if (!states.ok) throw new Error(states.error);
  return states.byVenue.get(venueId)?.kind === "comped";
};
