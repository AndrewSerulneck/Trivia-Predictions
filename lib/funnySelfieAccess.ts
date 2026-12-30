/**
 * Asks our server whether this venue's players may have the funny selfie filters (app/api/funny-selfies). No answer is a no.
 * It sits outside components/social-share, where nothing may send anything (tests/selfie-first.test.ts): it is given a venue
 * id and never sees a picture.
 */
export const askFunnySelfieAccess = async (venueId: string): Promise<boolean> => {
  try {
    const response = await fetch(`/api/funny-selfies?venueId=${encodeURIComponent(venueId)}`);
    const answer = response.ok ? ((await response.json()) as { allowed?: unknown }) : null;
    return answer?.allowed === true;
  } catch {
    return false;
  }
};
