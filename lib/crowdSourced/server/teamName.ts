import "server-only";

import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { shapeTeamName } from "@/lib/crowdSourced/teamName";
import { checkUsernameStatic } from "@/lib/usernameModerator";

export type CleanTeamName = { ok: true; name: string } | { ok: false; reason: "empty" | "long" | "blocked" };

/**
 * The name a player typed, ready for the engine, or why not (D145). Word lists only, never an AI call: it goes on the
 * bar's TV, so both the typed text ("c*nt") and what is left of it ("F.u.c.k") must pass. Whether it is the other side's
 * name is the engine's to say: only it has the game.
 */
export const cleanTeamName = (text: string): CleanTeamName => {
  const name = shapeTeamName(text);
  if (!name) return { ok: false, reason: "empty" };
  if ([...name].length > RULES.teamNameMaxChars) return { ok: false, reason: "long" };
  const blocked = [text, name].some((t) => checkContent(t) === "blocked" || !checkUsernameStatic(t).allowed);
  return blocked ? { ok: false, reason: "blocked" } : { ok: true, name };
};
