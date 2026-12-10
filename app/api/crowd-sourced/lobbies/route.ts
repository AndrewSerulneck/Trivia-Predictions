import { isTeamId } from "@/lib/crowdSourced/live";
import { badRequest, handle, limitPlayer, readBody } from "@/lib/crowdSourced/server/http";
import { createLobby, listLobbies } from "@/lib/crowdSourced/server/service";

export const dynamic = "force-dynamic";

/** GET ?userId= : the open lobbies at this player's bar, and the game they're already in. */
export const GET = async (request: Request): Promise<Response> =>
  handle(request, new URL(request.url).searchParams.get("userId"), listLobbies);

/** POST { userId, team }: open a lobby and sit down in it. */
export const POST = async (request: Request): Promise<Response> => {
  const body = await readBody(request);
  return handle(request, body.userId, async (userId) => {
    const { team } = body;
    if (!isTeamId(team)) return badRequest();
    const limited = await limitPlayer(request, userId, "crowdSourcedCreateUser");
    return limited ?? createLobby(userId, team);
  });
};
