// "Rematch" on the finish screen: whoever taps first opens a lobby, the others join it (docs/crowd-sourced-plan.md Phase 7).
import type { ApiResult, CrowdSourcedApi } from "@/lib/crowdSourced/client";
import type { GamePayload, LobbiesPayload } from "@/lib/crowdSourced/live";
import type { TeamId } from "@/lib/crowdSourced/types";

type Lobby = LobbiesPayload["lobbies"][number];

/** The oldest open lobby one of these people started. The list comes oldest first. */
const theirs = (lobbies: readonly Lobby[], names: ReadonlySet<string>): Lobby | undefined =>
  lobbies.find((l) => l.host !== null && names.has(l.host));

/**
 * Two people who tap at once open two lobbies. Each looks again afterwards and moves to the older one, so they meet.
 * A side that filled up meanwhile isn't swapped for the other: the player is told, and picks.
 */
export const rematch = async (api: CrowdSourcedApi, team: TeamId, names: ReadonlySet<string>): Promise<ApiResult<GamePayload>> => {
  const before = await api.lobbies();
  if (!before.ok) return before;
  const open = theirs(before.body.lobbies, names);
  if (open) return api.join(open.code, team);
  const mine = await api.create(team);
  if (!mine.ok) return mine;
  const after = await api.lobbies();
  const first = after.ok ? theirs(after.body.lobbies, names) : undefined;
  if (!first || first.code === mine.body.code) return mine;
  const left = await api.act(mine.body.gameId, { type: "leave" });
  if (!left.ok) return mine;
  const joined = await api.join(first.code, team);
  // Gone or full in the meantime: open one again rather than leave the player with nothing.
  return joined.ok ? joined : api.create(team);
};
