import { badRequest, handle, UUID } from "@/lib/crowdSourced/server/http";
import { viewGame } from "@/lib/crowdSourced/server/service";

export const dynamic = "force-dynamic";

/** GET ?userId= : what this player may see of their game. Counts as a heartbeat. */
export const GET = async (request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> => {
  const { id } = await params;
  return handle(request, new URL(request.url).searchParams.get("userId"), async (userId) =>
    UUID.test(id) ? viewGame(userId, id) : badRequest(),
  );
};
