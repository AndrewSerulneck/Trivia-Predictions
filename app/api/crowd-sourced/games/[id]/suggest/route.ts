import { badRequest, clientId, handle, readBody, shortText, UUID } from "@/lib/crowdSourced/server/http";
import { suggest } from "@/lib/crowdSourced/server/service";

export const dynamic = "force-dynamic";

/** POST { userId, id, turnKey, text }: an idea for the teammate who is up. */
export const POST = async (request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> => {
  const [body, { id: gameId }] = await Promise.all([readBody(request), params]);
  return handle(request, body.userId, async (userId) => {
    const id = clientId(body.id);
    const turnKey = shortText(body.turnKey);
    const { text } = body;
    return UUID.test(gameId) && id && turnKey && typeof text === "string"
      ? suggest(userId, gameId, { id, turnKey, text })
      : badRequest();
  });
};
