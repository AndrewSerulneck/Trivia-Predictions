// The one home for what a team's name may look like (docs/crowd-sourced-pace-and-clarity-plan.md D144, D145). Pure, so
// the engine and the phones can read it. The word lists are the server's: `lib/crowdSourced/server/teamName.ts`.
import { CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";

/** A side's chosen name; null until somebody names it. */
export type TeamNames = Record<TeamId, string | null>;

/** A letter that is a-z under any accent ("é", "ñ"). The word lists can't read other letters ("у", "ƒ", "ᴋ"). */
export const readableLetters = (char: string): boolean =>
  !/\p{L}/u.test(char) || /^[a-z]+$/i.test(char.normalize("NFKD").replace(/\p{M}/gu, ""));

/**
 * Latin letters, digits 0-9, spaces and ' & - !, with single spaces. A phone keyboard's curly apostrophe becomes a
 * straight one and anything else is dropped. "" when no letter or number is left. The length is not checked here.
 */
export const shapeTeamName = (text: unknown): string => {
  if (typeof text !== "string") return "";
  const kept = text
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/\s/g, " ")
    .replace(/[^\p{L}0-9 '&!-]/gu, "");
  const name = [...kept]
    .filter(readableLetters)
    .join("")
    .replace(/ +/g, " ")
    .trim();
  return /[\p{L}0-9]/u.test(name) ? name : "";
};

const nameKey = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** "walk ins" is "Walk-Ins". */
export const sameTeamName = (a: string, b: string): boolean => nameKey(a) === nameKey(b);

/** What a side is called: its chosen name, else the game's own. `names` is missing in a game from before they existed. */
export const teamLabel = (names: Partial<TeamNames> | null | undefined, team: TeamId): string =>
  names?.[team] ?? CROWD_SOURCED_TEAMS[team].name;
