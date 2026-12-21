import "server-only";

import { checkContent, latinLetters } from "@/lib/crowdSourced/content/contentLine";
import { singular } from "@/lib/crowdSourced/content/normalize";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { readableLetters, shapeTeamName } from "@/lib/crowdSourced/teamName";
import { checkUsernameStatic } from "@/lib/usernameModerator";

export type CleanTeamName = { ok: true; name: string } | { ok: false; reason: "empty" | "long" | "blocked" };

/**
 * The name a player typed, ready for the engine, or why not (D145). Word lists only, never an AI call: it goes on the
 * bar's TV, so the typed text ("c*nt"), what is left of it ("F.u.c.k"), that without accents ("fùck") and its singular
 * must all pass. A letter the lists can't read is refused, not dropped: "fуck" with a Cyrillic у would leave "fck".
 * Whether it is the other side's name is the engine's to say: only it has the game.
 */
export const cleanTeamName = (text: string): CleanTeamName => {
  if (![...text.normalize("NFC")].every(readableLetters)) return { ok: false, reason: "blocked" };
  const name = shapeTeamName(text);
  if (!name) return { ok: false, reason: "empty" };
  if ([...name].length > RULES.teamNameMaxChars) return { ok: false, reason: "long" };
  const plain = latinLetters(name);
  const blocked = [text, name, plain, singular(plain)].some(
    (t) => checkContent(t) === "blocked" || !checkUsernameStatic(t).allowed,
  );
  return blocked ? { ok: false, reason: "blocked" } : { ok: true, name };
};
