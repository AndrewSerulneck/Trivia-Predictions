import { isTeamId } from "@/lib/crowdSourced/live";
import { badRequest, clientId, handle, readBody, shortText, UUID } from "@/lib/crowdSourced/server/http";
import { blockPlayer, reportPlayer } from "@/lib/crowdSourced/server/safety";
import { act, showOnTv, type Action } from "@/lib/crowdSourced/server/service";

export const dynamic = "force-dynamic";

const readAction = (body: Record<string, unknown>): Action | null => {
  switch (body.type) {
    case "return":
    case "leave":
    case "start":
      return { type: body.type };
    case "switch_team":
      return isTeamId(body.team) ? { type: "switch_team", team: body.team } : null;
    case "name_team":
      // The service cleans it; this only refuses an absurd one.
      return typeof body.name === "string" && body.name.length <= 100 ? { type: "name_team", name: body.name } : null;
    case "submit": {
      const phaseKey = shortText(body.phaseKey);
      const submissionId = clientId(body.submissionId);
      // The engine trims the answer to its limit; this only refuses an absurd one.
      return phaseKey && submissionId && typeof body.text === "string"
        ? { type: "submit", phaseKey, submissionId, text: body.text }
        : null;
    }
    default:
      return null;
  }
};

/**
 * POST { userId, type, … }: return, leave, start, switch_team { team }, name_team { name }, submit { phaseKey, submissionId, text }, and
 * tv { show } (the host, in the lobby: Phase 15), and about another player (Phase 12.1): report { seatId, texts }, block { seatId, block }.
 */
export const POST = async (request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> => {
  const [body, { id }] = await Promise.all([readBody(request), params]);
  return handle(request, body.userId, async (userId) => {
    if (body.type === "tv") return UUID.test(id) && typeof body.show === "boolean" ? showOnTv(userId, id, body.show) : badRequest();
    if (body.type === "report" || body.type === "block") {
      const seatId = clientId(body.seatId);
      if (!UUID.test(id) || !seatId) return badRequest();
      if (body.type === "report") return reportPlayer(userId, id, seatId, body.texts);
      return typeof body.block === "boolean" ? blockPlayer(userId, id, seatId, body.block) : badRequest();
    }
    const action = readAction(body);
    return UUID.test(id) && action ? act(userId, id, action) : badRequest();
  });
};
