import { badRequest, handle, readBody, shortText, UUID } from "@/lib/crowdSourced/server/http";
import { advance } from "@/lib/crowdSourced/server/service";

export const dynamic = "force-dynamic";

/** POST { userId, phaseKey? }: the clock ran out on that phase, or (no phaseKey) just a heartbeat. */
export const POST = async (request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> => {
  const [body, { id }] = await Promise.all([readBody(request), params]);
  return handle(request, body.userId, async (userId) =>
    UUID.test(id) ? advance(userId, id, shortText(body.phaseKey) || null) : badRequest(),
  );
};
