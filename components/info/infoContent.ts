// Words and data for /info (docs/info-page-redesign-plan.md). Andrew's wording is frozen
// (tests/info-wording-contract.test.ts): move or restyle it, never reword it.

import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";
import { isCrowdSourcedEnabled } from "@/lib/crowdSourced/flags";
import { gameHref } from "@/lib/domainSplit";
import { signupEntryPath } from "@/lib/selfServeSignup";
import { SNATCHPHRASE_NAME, isSnatchphraseEnabled } from "@/lib/snatchphraseShared";

export interface Callout {
  /** Horizontal position of the target point, as a percentage of image width. */
  x: number;
  /** Vertical position of the target point, as a percentage of image height. */
  y: number;
  label: string;
  description: string;
}

export interface ShowcaseShot {
  src: string;
  alt: string;
  width: number;
  height: number;
  callouts: Callout[];
  /** Landscape shot: text on top, wide image, callouts below. */
  wide?: boolean;
  /** Heading shown above a wide shot. */
  heading?: string;
  /** Supporting copy shown above a wide shot. */
  blurb?: string;
}

export interface GameShowcase {
  name: string;
  description: string;
  shots: ShowcaseShot[];
}

/** A game's card id and deep link (`/info#live-trivia`). Old shares use these: never change the rule. */
export const gameSlug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// Game links point at the player game, which moves to `play.` under the domain split (gameHref stays relative while
// the split is off). Sign-up and Partner Login (/owner/*) stay on the apex, so they are always relative.
export const JOIN_HREF = gameHref("/join");
export const SIGNUP_HREF = signupEntryPath();

/** Top bar and phone menu. "Features" stays in the footer only. */
export const NAV_LINKS = [
  { label: "Games", href: "#games" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "Contact", href: "#contact" },
] as const;

// Only while the game is on (docs/crowd-sourced-plan.md Phase 11): see barGames().
const CROWD_SOURCED_SHOWCASE: GameShowcase = {
  name: "Crowd Sourced",
  description:
    "We ask a crowd of people a question. Two teams at your bar guess what most of them said. Guests start a game themselves, any time, with no host and no schedule.",
  shots: [
    {
      src: "/info/crowd-sourced-v5.webp",
      alt: "A player's turn in Crowd Sourced, with the clock, the right answers found so far and the answer box",
      width: 750,
      height: 1484,
      callouts: [
        { x: 69, y: 13.7, label: "Survey questions", description: "Every question is asked of real people. Guests guess what most of them said." },
        { x: 73, y: 34.5, label: "The crowd is the score", description: "The more people who gave an answer, the more it's worth." },
        { x: 80, y: 15, label: "Cards teach the rules", description: `New players see how it works, then pick a team of up to ${CROWD_SOURCED_RULES.teamMax}.` },
      ],
    },
  ],
};

const TRIVIA_SHOWCASES: readonly GameShowcase[] = [
  {
    name: "Live Trivia",
    description:
      "A trivia night that runs itself. Every guest competes together in real time — the shared energy drives rounds of drinks, keeps people seated longer, and builds the kind of weekly ritual that fills seats on your slowest nights.",
    shots: [
      {
        src: "/info/live-trivia-question-v2.webp",
        alt: "Live Trivia question screen",
        width: 750,
        height: 1484,
        callouts: [
          { x: 50, y: 24, label: "Massive question database", description: "You get access to our huge library of trivia questions across dozens of categories — fresh rounds every time." },
          { x: 26, y: 63, label: "Timed rounds", description: "Every question is a race against the clock, so the energy is always high." },
          { x: 86, y: 78, label: "Everyone answers at once", description: "Every guest at the bar answers in real time from their own phone — no pen and paper." },
        ],
      },
      {
        src: "/info/live-trivia-leaderboard-v2.webp",
        alt: "Live Trivia intermission and leaderboard",
        width: 750,
        height: 1484,
        callouts: [
          { x: 88, y: 18, label: "Built-in intermissions", description: "Scheduled breaks between rounds are the perfect window for guests to flag down a bartender for another round." },
          { x: 62, y: 54, label: "Venue-only leaderboard", description: "Standings update live and rank the players in your bar." },
          { x: 92, y: 35, label: "Guests can join anytime", description: "Each round is a new opportunity for new users to join the game. Latecomers are always welcome!" },
        ],
      },
    ],
  },
  {
    name: "Speed Trivia",
    description:
      "Solo multiple-choice trivia your guests can pick up any time they walk in. It's a built-in reason to stay one more drink — and a steady engagement layer that works even when there's no event on the calendar.",
    shots: [
      {
        src: "/info/speed-trivia.png",
        alt: "Speed Trivia multiple-choice question",
        width: 750,
        height: 1484,
        callouts: [
          { x: 27, y: 32, label: "Tap-to-answer multiple choice", description: "Simple A/B/C/D format anyone can start the moment they sit down — no host or event required." },
          { x: 17, y: 19, label: "Beat the clock", description: "A per-question countdown rewards quick thinking and pulls players back to beat their best." },
          { x: 27, y: 47, label: "Instant scoring & accuracy", description: "Immediate feedback after every answer keeps the streak — and the engagement — going." },
        ],
      },
    ],
  },
  {
    name: "Category Blitz",
    description:
      "A fast-paced word game that gets the whole bar involved. One letter, six categories, one minute — guests race to name something in every category that starts with that letter, and only unique answers score points.",
    shots: [
      {
        src: "/info/category-blitz.png",
        alt: "Category Blitz round in progress",
        width: 750,
        height: 1484,
        callouts: [
          { x: 20, y: 6, label: "A new letter every round", description: "Each round there is a new letter and the goal is to fill all 6 categories with a word that starts with that letter. " },
          { x: 82, y: 6, label: "Race the clock", description: "A countdown timer keeps every round high-energy — and rewards the users that think the fastest." },
          { x: 50, y: 30, label: "Users join anytime", description: "This game runs constantly on loop — meaning guests can join anytime." },
        ],
      },
    ],
  },
];

/** Bar Trivia & Party Games. Read the switches per render, never at import (tests flip them). */
export const barGames = (): GameShowcase[] => [
  ...TRIVIA_SHOWCASES,
  ...(isSnatchphraseEnabled() ? [snatchphraseShowcase()] : []),
  ...(isCrowdSourcedEnabled() ? [CROWD_SOURCED_SHOWCASE] : []),
];

export const SPORTS_SHOWCASES: readonly GameShowcase[] = [
  {
    name: "Prop Bingo",
    description:
      "Every game already on your TVs becomes a promotional tool. Unique digital bingo cards are created for each player and resolve live against real NFL, NBA, WNBA, and MLB stats — giving them a personal stake in every play, every quarter, every inning. The game on screen sells the next round.",
    shots: [
      {
        src: "/info/bingo-vertical.png",
        alt: "Prop Bingo card during a live NBA game",
        width: 395,
        height: 826,
        callouts: [
          { x: 19, y: 27, label: "Auto-resolves against live stats", description: "Squares light up automatically as real game stats come in — no host, no manual tracking." },
          { x: 50, y: 34, label: "Every card is unique", description: "No two guests get the same board, so everyone is chasing a different bingo all night." },
          { x: 50, y: 54, label: "Real-time near-miss tension", description: "Live alerts like “1 away” keep eyes glued to the TV for the next stat to drop." },
        ],
      },
      {
        src: "/info/bingo-horizontal.png",
        alt: "Prop Bingo landscape view",
        width: 856,
        height: 402,
        wide: true,
        heading: "Turn your phone for the full board",
        blurb:
          "Rotate to landscape and Prop Bingo opens up into a big-screen view — the entire card, your path to bingo, and the live venue leaderboard, all in one glance.",
        callouts: [
          { x: 27, y: 52, label: "Every square at once", description: "All 25 prop squares stay on screen with no scrolling, so guests never miss a hit." },
          { x: 62, y: 38, label: "Track your path to bingo", description: "A live tracker shows how many squares you need and which line is closest." },
          { x: 80, y: 62, label: "Venue leaderboard", description: "See how you rank against everyone else in the bar, updated play by play." },
        ],
      },
    ],
  },
  {
    name: "Pick'Em",
    description:
      "A pick 'em league that all of your guests can join. The goal is simple: Look at the day's matchups and pick more winners than everyone else. Just one idea: Offer a discount to the user who can predict the most winners each week of the NFL season, then watch passive viewers turn into active competitors with a reason to come back week after week.",
    shots: [
      {
        src: "/info/pick-em.png",
        alt: "Pick'Em matchup selection screen",
        width: 750,
        height: 1484,
        callouts: [
          { x: 30, y: 42, label: "Pick the day's winners", description: "Guests check a team to lock a pick — fast, simple, and tied to the games on your screens." },
          { x: 72, y: 17, label: "Daily pick allowance", description: "A set number of daily picks keeps guests coming back day after day to use them up." },
          { x: 50, y: 29, label: "Every league you show", description: "NFL, NBA, MLB, soccer and more — run house challenges around whatever's on TV." },
        ],
      },
    ],
  },
  {
    name: "Fantasy Sports",
    description:
      "Guests choose a daily fantasy roster tied to the games you're already showing. When your patrons have skin in the game, they're not just watching — they're invested. Stack that with bar-run prizes and you've turned even low stakes NBA games into a reason for guests to stay longer and earn points and prizes.",
    shots: [
      {
        src: "/info/fantasy.png",
        alt: "Fantasy Sports roster and scoring screen",
        width: 339,
        height: 711,
        callouts: [
          { x: 50, y: 30, label: "Draft a daily roster", description: "Guests pick a lineup from the games on TV that day and earn points based on how their roster performs." },
          { x: 50, y: 45, label: "Live play by play updates", description: "Users' scores are updated in real time — and users only earn points while they're at your bar." },
          { x: 74, y: 57, label: "Bar-run prizes", description: "Tie a real prize or discount to whoever drafts the best roster that day and encourage guests to stay until the end of every game to win." },
        ],
      },
    ],
  },
];

export type FeatureIcon = "map-pin" | "trophy" | "beer" | "smartphone" | "calendar-clock" | "megaphone";

export const FEATURES: readonly { icon: FeatureIcon; title: string; body: string }[] = [
  { icon: "map-pin", title: "Geofenced to your address", body: "Games only work in your bar! Players compete with the people around them." },
  { icon: "trophy", title: "Use prizes to boost sales", body: "Offer up discounts to guests who score the most trivia points or make the best sports bracket to encourage repeat visits." },
  { icon: "beer", title: "Longer stays, higher tabs", body: "Games keep guests engaged longer, encouraging additional food and beverage purchases with every round." },
  { icon: "smartphone", title: "No hardware required", body: "Players use their own phones. No devices to buy or downloads required." },
  { icon: "calendar-clock", title: "Schedule around your business", body: "Schedule group games (like pub trivia) whenever you need a boost. Target slow periods and turn them into your busiest nights." },
  { icon: "megaphone", title: "Advertise with us!", body: "Subscribe and broadcast your ads to our growing network of partner venues." },
];

export const HOW_IT_WORKS = [
  { step: "1", title: "Guests scan the QR code", body: "Post your venue's QR code anywhere — at the bar, on tables, on a screen. No app download needed." },
  { step: "2", title: "They play on their own phones", body: "Players join instantly from their browser. Live Trivia, Sports Bingo, Pick'Em — everything runs on whatever phone is already in their pocket." },
  { step: "3", title: "They compete with each other", body: "Real-time leaderboards show who's winning. The competition is between the people actually sitting in your bar." },
  { step: "4", title: "Prizes keep them coming back", body: "Offer discounts, free rounds, or custom prizes. Winners have a reason to return — and bring friends next time." },
];

export const PRICING_POINTS = [
  "Schedule games to attract customers during your slowest business hours",
  "Full game library — Trivia games, Sports Bingo, Pick'Em, Fantasy Leagues, and more",
  "Players use their own phones — no hardware required",
  "Real-time leaderboards and venue-scoped competition",
  "Challenge campaigns and prize tools",
  "Custom promotions and sponsor opportunities available",
] as const;

/** Footer Games list: the catalog's own games, so it follows the same switches. */
export const footerGames = (): (readonly [string, string])[] =>
  [...barGames(), ...SPORTS_SHOWCASES].map((game) => [game.name, `#${gameSlug(game.name)}`] as const);

export const FOOTER_PLATFORM = [
  ["Features", "#features"],
  ["How It Works", "#how-it-works"],
  ["Pricing", "#pricing"],
  ["Player Game", "/"],
] as const;

/** Today's four Overview questions; the FAQ accordion shows them. */
export const FAQ = [
  {
    question: "Why should I sign up?",
    answer:
      "There's lots of online games out there. We're more than that. We're a digital prizes and advertising platform built to increase dwell time and repeat visits.",
  },
  {
    question: "How does it work?",
    answer:
      "Gameplay is geofenced to locations you designate — it only works when users are physically at your establishment. Guests join from their phones by scanning a QR code.",
  },
  {
    question: "What games are there?",
    answer:
      "Everything from classic bar trivia to live sports competitions like pick 'em leagues, fantasy sports, sports brackets, and much more. See below for a partial slate of products we offer.",
  },
  {
    question: "Is it complicated?",
    answer:
      "Not at all. The platform is designed to be simple for both venue operators and guests. Once you subscribe, you're up and running instantly. You can schedule automated group games and offer prizes all from your phone.",
  },
];

// Approved 2026-12-21 (D9, D12). Rendered in the games catalog (Phase 5) and Partner Tools (Phase 6).
export const SNATCHPHRASE_COPY = {
  name: SNATCHPHRASE_NAME,
  description:
    "A race to fill in the word or phrase. A new letter appears every few seconds and the first player to type the whole answer wins the puzzle.",
  callouts: [
    { label: "Everyone sees the same letters", description: "A new letter appears on every phone at the same time." },
    { label: "Solve it early, score more", description: "The fewer letters showing, the more points you win." },
    { label: "One guess per puzzle", description: "Guess wrong and you sit out until the next puzzle." },
  ],
} as const;

/** The demo room's made-up phrase (scripts/capture-info-shots.cjs `--only snatchphrase`); dots follow the copy's order. */
const SNATCHPHRASE_CALLOUT_SPOTS = [
  { x: 81, y: 10 }, // beside the next-letter ring
  { x: 86, y: 51 }, // beside the letter tiles
  { x: 24, y: 95 }, // on Submit, clear of the word
] as const;

const snatchphraseShowcase = (): GameShowcase => ({
  name: SNATCHPHRASE_COPY.name,
  description: SNATCHPHRASE_COPY.description,
  shots: [
    {
      src: "/info/snatchphrase.webp",
      alt: `${SNATCHPHRASE_NAME} puzzle in progress`,
      width: 750,
      height: 1484,
      callouts: SNATCHPHRASE_COPY.callouts.map((callout, i) => ({ ...SNATCHPHRASE_CALLOUT_SPOTS[i], ...callout })),
    },
  ],
});

export const PARTNER_TOOLS_COPY = {
  eyebrow: "Partner Tools",
  heading: "Keep guests coming back. Offer a prize.",
  tools: [
    {
      name: "Prizes",
      description:
        "Set a challenge and a prize, like a menu item discount or a gift card. Guests see how close they are every time they play, and we keep track of the winners.",
    },
    {
      name: "Share to social",
      description: "Turn any game night or prize into a ready-to-post picture, Story or Reel for Instagram and Facebook.",
    },
  ],
} as const;
