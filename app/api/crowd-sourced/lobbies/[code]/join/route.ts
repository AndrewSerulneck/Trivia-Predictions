import { isTeamId } from "@/lib/crowdSourced/live";
import { badRequest, handle, limitPlayer, readBody } from "@/lib/crowdSourced/server/http";
import { joinLobby } from "@/lib/crowdSourced/server/service";

export const dynamic = "force-dynamic";

/** POST { userId, team }: sit down in a lobby, or go back to a seat already held in that game. */
export const POST = async (request: Request, { params }: { params: Promise<{ code: string }> }): Promise<Response> => {
  const [body, { code }] = await Promise.all([readBody(request), params]);
  return handle(request, body.userId, async (userId) => {
    const { team } = body;
    if (!isTeamId(team)) return badRequest();
    const limited = await limitPlayer(request, userId, "crowdSourcedJoinUser");
    return limited ?? joinLobby(userId, code, team);
  });
};
