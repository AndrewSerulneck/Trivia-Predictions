import "server-only";

import { alcoholPrizeCheck, AlcoholPrizeError } from "@/lib/alcoholRules";
import { drinkOffered } from "@/lib/promo/drinkPrizes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// The server's side of lib/alcoholRules.ts (docs/instagram-growth-plan.md L1). Called where a prize is written
// (lib/challengeCampaigns.ts), so an owner, an admin and any later route are all covered. It reads the venue's state fresh, and only
// when the prize names a drink: every other prize costs nothing.

/** The state of each venue. None named = a prize for every venue. */
export const readVenueStates = async (venueIds: readonly string[]): Promise<(string | null)[]> => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  const query = supabaseAdmin.from("venues").select("state");
  const { data, error } = await (venueIds.length > 0 ? query.in("id", [...venueIds]) : query).returns<{ state: string | null }[]>();
  if (error || !data) throw new Error(error?.message ?? "Couldn't check the state's alcohol rules.");
  const states = data.map(({ state }) => state);
  // A venue that isn't there has no state to go by.
  return states.length < venueIds.length ? [...states, null] : states;
};

/** One venue's state for the prize wizard, fresh so an address just added counts. Undefined = couldn't be read. */
export const readVenueState = async (venueId: string): Promise<string | null | undefined> => {
  try {
    return (await readVenueStates([venueId]))[0];
  } catch (error) {
    console.error("[AlcoholPrizes] state-read-failed", error instanceof Error ? error.message : error);
    return undefined;
  }
};

/** Throws AlcoholPrizeError, with the sentence the partner reads, when this prize offers a drink its state doesn't allow. */
export const refuseAlcoholPrize = async (prize: Parameters<typeof drinkOffered>[0] & { venueIds: readonly string[] }): Promise<void> => {
  const drink = drinkOffered(prize);
  if (!drink) return;
  const check = alcoholPrizeCheck(await readVenueStates(prize.venueIds), "offer", drink);
  if (!check.ok) throw new AlcoholPrizeError(check.message);
};
