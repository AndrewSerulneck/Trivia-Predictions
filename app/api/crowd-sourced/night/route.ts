import { badRequest, handle, limitPlayer, readBody, shortText, UUID } from "@/lib/crowdSourced/server/http";
import { leaveNight, nameNightTeam, sitDown, tick, viewNights } from "@/lib/crowdSourced/server/nights";

export const dynamic = "force-dynamic";

/** GET ?userId= : the game night at this player's bar, or when the next one is. */
export const GET = async (request: Request): Promise<Response> =>
  handle(request, new URL(request.url).searchParams.get("userId"), viewNights);

/** POST { userId, type, … }: sit { team: id or null for a new one }, leave { nightId }, tick { nightId }, name { nightId, name }. */
export const POST = async (request: Request): Promise<Response> => {
  const body = await readBody(request);
  return handle(request, body.userId, async (userId) => {
    const nightId = shortText(body.nightId);
    switch (body.type) {
      case "sit": {
        const team = body.team === null ? null : shortText(body.team, 16);
        if (team === "") return badRequest();
        const limited = await limitPlayer(request, userId, "crowdSourcedJoinUser");
        return limited ?? sitDown(userId, team);
      }
      case "leave":
        return UUID.test(nightId) ? leaveNight(userId, nightId) : badRequest();
      case "tick":
        return UUID.test(nightId) ? tick(userId, nightId) : badRequest();
      case "name":
        // The service cleans it; this only refuses an absurd one.
        return UUID.test(nightId) && typeof body.name === "string" && body.name.length <= 100 ? nameNightTeam(userId, nightId, body.name) : badRequest();
      default:
        return badRequest();
    }
  });
};
