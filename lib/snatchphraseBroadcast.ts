import "server-only";

// Snatchphrase Realtime sends (docs/snatchphrase-plan.md "Kick → broadcast protocol"). Payloads come only from
// lib/snatchphrasePublic.ts. The channel is public, so it carries only letters already due and phrases already over.

import { countSnatchphrase } from "@/lib/snatchphraseUsageCounter";
import { snatchphraseChannelName } from "@/lib/snatchphraseShared";
import { broadcastOnChannel } from "@/lib/liveGameBroadcast";
import type { SnatchphraseBroadcastEvent } from "@/lib/snatchphrasePublic";

/**
 * Sends one event to a room's channel. Awaited (an un-awaited send can die with the function; see
 * broadcastOnChannel). Never throws: a phone that misses a message catches up on its next kick or poll, because every
 * payload is a full picture, not a delta. Returns whether the send went out.
 */
export const broadcastSnatchphrase = async (
  roomId: string,
  event: SnatchphraseBroadcastEvent,
  payload: Record<string, unknown>,
): Promise<boolean> => {
  try {
    await broadcastOnChannel(snatchphraseChannelName(roomId), event, payload);
    countSnatchphrase("broadcast", roomId);
    return true;
  } catch (error) {
    countSnatchphrase("errors", roomId);
    console.error("[snatchphrase] broadcast-failed", { event, message: error instanceof Error ? error.message : String(error) });
    return false;
  }
};
