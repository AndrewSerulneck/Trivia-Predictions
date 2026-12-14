import "server-only";

// Catchphrase Realtime sends (docs/catchphrase-plan.md "Kick → broadcast protocol"). Payloads come only from
// lib/catchphrasePublic.ts. The channel is public, so it carries only letters already due and phrases already over.

import { countCatchphrase } from "@/lib/catchphraseUsageCounter";
import { catchphraseChannelName } from "@/lib/catchphraseShared";
import { broadcastOnChannel } from "@/lib/liveGameBroadcast";
import type { CatchphraseBroadcastEvent } from "@/lib/catchphrasePublic";

/**
 * Sends one event to a room's channel. Awaited (an un-awaited send can die with the function; see
 * broadcastOnChannel). Never throws: a phone that misses a message catches up on its next kick or poll, because every
 * payload is a full picture, not a delta. Returns whether the send went out.
 */
export const broadcastCatchphrase = async (
  roomId: string,
  event: CatchphraseBroadcastEvent,
  payload: Record<string, unknown>,
): Promise<boolean> => {
  try {
    await broadcastOnChannel(catchphraseChannelName(roomId), event, payload);
    countCatchphrase("broadcast", roomId);
    return true;
  } catch (error) {
    countCatchphrase("errors", roomId);
    console.error("[catchphrase] broadcast-failed", { event, message: error instanceof Error ? error.message : String(error) });
    return false;
  }
};
