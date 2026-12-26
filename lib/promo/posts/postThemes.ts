import type { PostDesignId, PostTheme } from "@/lib/promo/posts/postTypes";
import {
  aboveShieldPoint, aboveTail, answerBubble, archesWindow, bingoEmblem, blanksEmblem, boardEmblem, boardWindow, boltEmblem, bracketEmblem, footballEmblem, footballWindow,
  jerseyEmblem, lacesEmblem, letterEmblem, letterTileEmblem, padWindow, phraseEmblem, plainWindow, roundWindow, shieldWindow, slantWindow, speechBubble, starEmblem, teamEmblem,
  ticketWindow, trophyEmblem,
} from "@/lib/promo/posts/postArt";

// Each game's look in the bars' posts (docs/instagram-growth-plan.md Phases B2 and B3): colors, one drawn sign and Bold Color's
// window (postArt.ts). The styles (styles/) never name a game. A new game = one entry here; without it this file doesn't compile.

const POST_THEMES: Record<PostDesignId, PostTheme> = {
  live_trivia: {
    full: { accent: "#ffcf5c", glow: "#2a1244", ground: "#0c0618" },
    bold: { ground: "#ff5a36", ink: "#1b0d3f", pop: "#fff4e2", day: "#1b0d3f" },
    house: { ground: "#123524", ink: "#f3e7c9", gold: "#e9b949" },
    emblem: letterEmblem("?"),
    window: speechBubble,
    windowBody: aboveTail,
  },
  speed_trivia: {
    full: { accent: "#ffe14a", glow: "#1c2a86", ground: "#070a24" },
    bold: { ground: "#2f3bff", ink: "#ffffff", pop: "#ffe14a", day: "#ffffff" },
    house: { ground: "#2b1650", ink: "#f4ead6", gold: "#f0b94e" },
    emblem: boltEmblem,
    window: slantWindow,
  },
  category_blitz: {
    full: { accent: "#8ef0b0", glow: "#0f4a35", ground: "#04130d" },
    bold: { ground: "#5fd58f", ink: "#0d2a1c", pop: "#fffbe6", day: "#0d2a1c" },
    house: { ground: "#0c3a41", ink: "#f1ead3", gold: "#ecb955" },
    emblem: letterTileEmblem("A"),
    window: roundWindow(96),
    windowEmblem: letterEmblem("A"),
  },
  pickem: {
    full: { accent: "#ffd23f", glow: "#0e4854", ground: "#041317" },
    bold: { ground: "#25bccb", ink: "#06262c", pop: "#fff3d6", day: "#06262c" },
    house: { ground: "#3f2414", ink: "#f5e8cf", gold: "#eab54f" },
    emblem: trophyEmblem,
    window: ticketWindow,
  },
  nfl_pickem: {
    full: { accent: "#ffcf5c", glow: "#0f3a2a", ground: "#04120d" },
    bold: { ground: "#0d5c3f", ink: "#f7f1df", pop: "#ffc531", day: "#f7f1df" },
    house: { ground: "#14213f", ink: "#f1e8d2", gold: "#e7a93c" },
    emblem: footballEmblem,
    window: footballWindow,
    windowEmblem: lacesEmblem,
  },
  squares: {
    full: { accent: "#ffcf5c", glow: "#1b3a6b", ground: "#060d1c" },
    bold: { ground: "#f2e6cb", ink: "#12294a", pop: "#f2a93b", day: "#12294a" },
    house: { ground: "#1d3b2c", ink: "#f4ead2", gold: "#ecc05c" },
    emblem: boardEmblem,
    window: boardWindow,
    windowEmblem: footballEmblem,
  },
  bracket: {
    full: { accent: "#ffb35c", glow: "#5a2708", ground: "#150802" },
    bold: { ground: "#ff9d3f", ink: "#2b1206", pop: "#fff1dc", day: "#2b1206" },
    house: { ground: "#5a2a0e", ink: "#f8ead2", gold: "#f3bd5b" },
    emblem: bracketEmblem,
    window: roundWindow(400),
  },
  crowd_sourced: {
    full: { accent: "#d6f37a", glow: "#551345", ground: "#160413" },
    bold: { ground: "#ff8fc4", ink: "#3a0a2c", pop: "#fff5c4", day: "#3a0a2c" },
    house: { ground: "#4a1238", ink: "#f7e8d8", gold: "#efb95c" },
    emblem: teamEmblem,
    window: archesWindow,
  },
  snatchphrase: {
    full: { accent: "#ffd45c", glow: "#33288a", ground: "#0a0822" },
    bold: { ground: "#ab9bff", ink: "#1c1046", pop: "#fff4cf", day: "#1c1046" },
    house: { ground: "#1f1d52", ink: "#f2ead8", gold: "#efbd57" },
    emblem: phraseEmblem,
    window: answerBubble,
    windowBody: aboveTail,
    windowEmblem: blanksEmblem,
  },
  prop_bingo: {
    full: { accent: "#ffcf5c", glow: "#6a1420", ground: "#180407" },
    bold: { ground: "#b3192f", ink: "#fff5e6", pop: "#ffd868", day: "#fff5e6" },
    house: { ground: "#6b1c14", ink: "#f8ead4", gold: "#f2bf62" },
    emblem: bingoEmblem,
    window: padWindow,
  },
  fantasy: {
    full: { accent: "#ffb14a", glow: "#1d4a6b", ground: "#050f17" },
    bold: { ground: "#14344f", ink: "#f4efe0", pop: "#ffab45", day: "#f4efe0" },
    house: { ground: "#26303a", ink: "#f1eadb", gold: "#e6b45a" },
    emblem: jerseyEmblem,
    window: shieldWindow,
    windowBody: aboveShieldPoint,
  },
  whats_on: {
    full: { accent: "#ffcf5c", glow: "#4a1d12", ground: "#140705" },
    bold: { ground: "#ffc531", ink: "#191512", pop: "#fff7e0", day: "#a3190a" },
    house: { ground: "#5a1420", ink: "#f6e6cd", gold: "#eab65a" },
    emblem: starEmblem,
    window: plainWindow,
  },
};

export const POST_DESIGN_IDS = Object.keys(POST_THEMES) as PostDesignId[];

export const postThemeFor = (design: PostDesignId): PostTheme => POST_THEMES[design];
