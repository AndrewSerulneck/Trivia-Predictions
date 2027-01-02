import "server-only";

import { broadcastOnChannel } from "@/lib/liveGameBroadcast";
import { liveTriviaChannelName } from "@/lib/liveTriviaShared";

/** Callers must `await` this — see liveGameBroadcast.ts's broadcastOnChannel. */
export async function broadcastLiveTrivia(venueId: string, event: string, payload: Record<string, unknown>): Promise<void> {
  await broadcastOnChannel(liveTriviaChannelName(venueId), event, payload);
}
