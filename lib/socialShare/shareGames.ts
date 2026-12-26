import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import { BRACKET_GAME_NAME, SQUARES_GAME_NAME } from "@/lib/venueGameCards";

/**
 * Every game a player can share a win from (docs/native-app-store-plan.md Phase 9b).
 *
 * A game is a registry entry, not a branch: its name, colours and the result
 * fields its picture shows. Adding a game to sharing = one entry here; nothing under
 * components/social-share/ or the layout code (shareDesigns.ts) may name a game id.
 * Live Trivia and Category Blitz keep the values they had before the registry.
 * `prize` is a prize won (the gift card is the picture), whatever game it came from.
 */

export type StoryShareResultField = "rank" | "points" | "correct";

export interface StoryShareGameColors {
  primary: string;
  secondary: string;
  textSecondary: string;
  champion: string;
}

export interface StoryShareGameEntry {
  /** The game inside a sentence: "I just won Live Trivia at The Pour House!". */
  label: string;
  /** The payload title for a winner / everyone else. */
  championTitle: string;
  runTitle: string;
  colors: StoryShareGameColors;
  /** The ready-made background, top-left → bottom-right. Dark enough for white text. */
  gradient: readonly [string, string, string];
  /** The title on a champion's card: "Live Trivia Champion". */
  winnerTitle: string;
  /** What the selfie filters recolor themselves with. `primary` sits under white words. */
  selfie: { primary: string; secondary: string };
  resultFields: readonly StoryShareResultField[];
  /** "120 pts" / "9 picks right". */
  pointsUnit: string;
  /** File-name slug: "hightop-live-trivia-ace.png". */
  fileSlug: string;
}

const CHAMPION_GOLD = "#F59E0B";

export const STORY_SHARE_GAMES = {
  "live-trivia": {
    label: "Live Trivia",
    championTitle: "Trivia Champion",
    runTitle: "Live Trivia Victory",
    colors: { primary: "#8B5CF6", secondary: "#06B6D4", textSecondary: "#E9D5FF", champion: CHAMPION_GOLD },
    gradient: ["#4C1D95", "#6D28D9", "#0E7490"],
    winnerTitle: "Live Trivia Champion",
    selfie: { primary: "#8B5CF6", secondary: "#22D3EE" },
    resultFields: ["rank", "points", "correct"],
    pointsUnit: "pts",
    fileSlug: "live-trivia",
  },
  "category-blitz": {
    label: "Category Blitz",
    championTitle: "Blitz Champion",
    runTitle: "Category Blitz Run",
    colors: { primary: "#EC4899", secondary: "#84CC16", textSecondary: "#FCE7F3", champion: CHAMPION_GOLD },
    gradient: ["#065F46", "#047857", "#0F766E"],
    winnerTitle: "Category Blitz Champion",
    selfie: { primary: "#DB2777", secondary: "#84CC16" },
    resultFields: ["rank", "points", "correct"],
    pointsUnit: "pts",
    fileSlug: "category-blitz",
  },
  bingo: {
    label: "Prop Bingo",
    championTitle: "Bingo!",
    runTitle: "Prop Bingo",
    colors: { primary: "#F97316", secondary: "#EC4899", textSecondary: "#FFEDD5", champion: CHAMPION_GOLD },
    gradient: ["#9A3412", "#B91C1C", "#9D174D"],
    winnerTitle: "Prop Bingo Winner",
    selfie: { primary: "#EA580C", secondary: "#EC4899" },
    resultFields: [],
    pointsUnit: "pts",
    fileSlug: "bingo",
  },
  pickem: {
    label: "Pick 'Em",
    championTitle: "Pick 'Em Champion",
    runTitle: "Pick 'Em",
    colors: { primary: "#818CF8", secondary: "#22D3EE", textSecondary: "#E0E7FF", champion: CHAMPION_GOLD },
    gradient: ["#1E40AF", "#5B21B6", "#9D174D"],
    winnerTitle: "Pick 'Em Champion",
    selfie: { primary: "#6366F1", secondary: "#22D3EE" },
    resultFields: ["rank", "points"],
    pointsUnit: "pts",
    fileSlug: "pickem",
  },
  "nfl-pickem": {
    label: "NFL Pick 'Em",
    championTitle: "NFL Pick 'Em Champion",
    runTitle: "NFL Pick 'Em",
    colors: { primary: "#60A5FA", secondary: "#F87171", textSecondary: "#DBEAFE", champion: CHAMPION_GOLD },
    gradient: ["#172554", "#1D4ED8", "#991B1B"],
    winnerTitle: "NFL Pick 'Em Champion",
    selfie: { primary: "#2563EB", secondary: "#F87171" },
    resultFields: ["rank", "points"],
    pointsUnit: "picks right",
    fileSlug: "nfl-pickem",
  },
  fantasy: {
    label: "Fantasy Sports",
    championTitle: "Fantasy Champion",
    runTitle: "Fantasy Sports",
    colors: { primary: "#A78BFA", secondary: "#22D3EE", textSecondary: "#EDE9FE", champion: CHAMPION_GOLD },
    gradient: ["#4C1D95", "#1D4ED8", "#0E7490"],
    winnerTitle: "Fantasy Sports Champion",
    selfie: { primary: "#9333EA", secondary: "#22D3EE" },
    resultFields: ["rank", "points"],
    pointsUnit: "pts",
    fileSlug: "fantasy",
  },
  squares: {
    label: SQUARES_GAME_NAME,
    championTitle: "Squares Winner",
    runTitle: SQUARES_GAME_NAME,
    colors: { primary: "#4ADE80", secondary: "#FACC15", textSecondary: "#DCFCE7", champion: CHAMPION_GOLD },
    gradient: ["#14532D", "#166534", "#115E59"],
    winnerTitle: `${SQUARES_GAME_NAME} Winner`,
    selfie: { primary: "#15803D", secondary: "#FACC15" },
    resultFields: ["points"],
    pointsUnit: "pts",
    fileSlug: "squares",
  },
  bracket: {
    label: BRACKET_GAME_NAME,
    championTitle: "Bracket Champion",
    runTitle: BRACKET_GAME_NAME,
    colors: { primary: "#FB923C", secondary: "#60A5FA", textSecondary: "#FFEDD5", champion: CHAMPION_GOLD },
    gradient: ["#7C2D12", "#C2410C", "#1E3A8A"],
    winnerTitle: `${BRACKET_GAME_NAME} Champion`,
    selfie: { primary: "#C2410C", secondary: "#60A5FA" },
    resultFields: ["rank", "points"],
    pointsUnit: "pts",
    fileSlug: "bracket",
  },
  "crowd-sourced": {
    label: "Crowd Sourced",
    championTitle: "Crowd Favorite",
    runTitle: "Crowd Sourced",
    colors: { primary: "#BEF264", secondary: "#F472B6", textSecondary: "#FCE7F3", champion: CHAMPION_GOLD },
    gradient: ["#4A0D2B", "#7A1B4A", "#3B0A45"],
    winnerTitle: "Crowd Sourced Winner",
    selfie: { primary: "#BE185D", secondary: "#BEF264" },
    // The team's score. A team has no rank, and nobody gets a percentage right.
    resultFields: ["points"],
    pointsUnit: "pts",
    fileSlug: "crowd-sourced",
  },
  snatchphrase: {
    label: SNATCHPHRASE_NAME,
    championTitle: `${SNATCHPHRASE_NAME} Champion`,
    runTitle: SNATCHPHRASE_NAME,
    colors: { primary: "#FBBF24", secondary: "#818CF8", textSecondary: "#FEF3C7", champion: CHAMPION_GOLD },
    gradient: ["#1E1B4B", "#3730A3", "#92400E"],
    winnerTitle: `${SNATCHPHRASE_NAME} Champion`,
    selfie: { primary: "#4F46E5", secondary: "#FBBF24" },
    resultFields: ["points"],
    pointsUnit: "pts",
    fileSlug: "snatchphrase",
  },
  prize: {
    label: "Prize",
    championTitle: "Prize Won",
    runTitle: "Prize Won",
    colors: { primary: "#22D3EE", secondary: "#A78BFA", textSecondary: "#CFFAFE", champion: CHAMPION_GOLD },
    gradient: ["#0F172A", "#3730A3", "#0E7490"],
    winnerTitle: "Prize Winner",
    selfie: { primary: "#0D9488", secondary: "#F59E0B" },
    resultFields: [],
    pointsUnit: "pts",
    fileSlug: "prize",
  },
} as const satisfies Record<string, StoryShareGameEntry>;

export type StoryShareGameType = keyof typeof STORY_SHARE_GAMES;

export const STORY_SHARE_GAME_TYPES = Object.keys(STORY_SHARE_GAMES) as StoryShareGameType[];

export const storyShareGame = (gameType: StoryShareGameType): StoryShareGameEntry => STORY_SHARE_GAMES[gameType];
