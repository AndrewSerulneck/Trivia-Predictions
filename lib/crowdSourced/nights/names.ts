/** Team names for a game night. A fixed list: nothing here is typed by a player, so there is nothing to moderate. */
export const NIGHT_TEAM_NAMES = [
  "Corner Booth", "Dartboard", "Jukebox", "Back Patio", "Pool Table", "Neon Sign", "Bottle Caps", "Coasters", "Side Door",
  "Tip Jar", "Barstools", "Chalkboard",
] as const;

export const nightTeamName = (name: number): string => NIGHT_TEAM_NAMES[name] ?? "Team";
