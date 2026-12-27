import "server-only";

import { getVenueDisplayName } from "@/lib/venueDisplayName";

const NAME_WAIT_MS = 1_500;

/** The bar's name for the phone page, or null when it isn't known in time: the page works without it. */
export const venueNameWithin = async (venueId: string | null): Promise<string | null> => {
  if (!venueId) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), NAME_WAIT_MS); });
  try {
    return await Promise.race([getVenueDisplayName(venueId), giveUp]);
  } finally {
    clearTimeout(timer);
  }
};
