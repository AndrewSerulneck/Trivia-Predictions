import type { NightTeam } from "@/lib/crowdSourced/nights/shapes";

/** A night team's name until its first member names it (D144). Nothing here is typed by a player. */
export const NIGHT_TEAM_NAMES = [
  "Corner Booth", "Dartboard", "Jukebox", "Back Patio", "Pool Table", "Neon Sign", "Bottle Caps", "Coasters", "Side Door",
  "Tip Jar", "Barstools", "Chalkboard",
] as const;

const listName = (name: number): string => NIGHT_TEAM_NAMES[name] ?? "Team";

/** What a night team is called: the name it chose, else its name from the list. The one reader of both. */
export const nightTeamLabel = (team: Pick<NightTeam, "name" | "chosen">): string => team.chosen ?? listName(team.name);
