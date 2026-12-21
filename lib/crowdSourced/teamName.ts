// The one home for what a team's name may look like (docs/crowd-sourced-pace-and-clarity-plan.md D144, D145). Pure, so
// the engine and the phones can read it. The word lists are the server's: `lib/crowdSourced/server/teamName.ts`.
import { CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";

/** A side's chosen name; null until somebody names it. */
export type TeamNames = Record<TeamId, string | null>;

/**
 * Letters, numbers, spaces and ' & - !, with single spaces. A phone keyboard's curly apostrophe becomes a straight one
 * and anything else is dropped. "" when no letter or number is left. The length is not checked here.
 */
export const shapeTeamName = (text: unknown): string => {
  if (typeof text !== "string") return "";
  const name = text
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/\s/g, " ")
    .replace(/[^\p{L}\p{M}\p{N} '&!-]/gu, "")
    .replace(/ +/g, " ")
    .trim();
  return /[\p{L}\p{N}]/u.test(name) ? name : "";
};

const nameKey = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** "walk ins" is "Walk-Ins". */
export const sameTeamName = (a: string, b: string): boolean => nameKey(a) === nameKey(b);

/** What a side is called: its chosen name, else the game's own. `names` is missing in a game from before they existed. */
export const teamLabel = (names: Partial<TeamNames> | null | undefined, team: TeamId): string =>
  names?.[team] ?? CROWD_SOURCED_TEAMS[team].name;
