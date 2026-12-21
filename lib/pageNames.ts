import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";

export const APP_PAGE_NAMES = {
  join: "Join",
  venue: "Venue",
  trivia: "Speed Trivia",
  sportsPredictions: "Pick 'Em (Legacy)",
  sportsBingo: "Sports Bingo",
  sportsPickEm: "Sports Pick 'Em",
  sportsFantasy: "Fantasy",
  activeGames: "Career Stats",
  pendingChallenges: "Pending Challenges",
  redeemPrizes: "Redeem Prizes",
  faqs: "FAQs",
  snatchphrase: SNATCHPHRASE_NAME,
} as const;

export const APP_PAGE_ROUTES = {
  join: ["/", "/join"],
  venue: "/venue/[venueId]",
  trivia: "/trivia",
  sportsPredictions: "/pickem",
  sportsPredictionsLegacy: "/prediction",
  sportsBingo: "/bingo",
  sportsPickEm: "/pickem",
  sportsFantasy: "/fantasy",
  activeGames: "/active-games",
  pendingChallenges: "/pending-challenges",
  redeemPrizes: "/redeem-prizes",
  faqs: "/faqs",
  snatchphrase: "/snatchphrase",
} as const;
