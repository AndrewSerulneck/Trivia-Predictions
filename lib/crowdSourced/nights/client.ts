// A phone's only way to the game night route. Never throws, like the game's own (lib/crowdSourced/client.ts).
import { requester } from "@/lib/crowdSourced/client";
import type { NightPayload } from "@/lib/crowdSourced/nights/live";

export type NightApi = ReturnType<typeof createNightApi>;

export const createNightApi = (userId: string, send?: typeof fetch) => {
  const request = requester(userId, send);
  return {
    look: () => request<NightPayload>("night"),
    /** Null: a new team. */
    sit: (team: string | null) => request<NightPayload>("night", { type: "sit", team }),
    leave: (nightId: string) => request<NightPayload>("night", { type: "leave", nightId }),
    tick: (nightId: string) => request<NightPayload>("night", { type: "tick", nightId }),
    name: (nightId: string, name: string) => request<NightPayload>("night", { type: "name", nightId, name }),
  };
};
