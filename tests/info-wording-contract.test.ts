import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Andrew's wording on /info is frozen (docs/info-page-redesign-plan.md D1): it may move between these
// folders and be restyled, never reworded. New wording needs his OK, then a line here.
// That includes typo fixes: Andrew asked for three on 2026-12-21 (D13).
//
// Not listed, because the redesign drops them (D5 and "No Show more boxes"): the quote band
// ("Turn slow nights into game nights with Hightop Challenge."), the top bar's "Follow us", the phone
// menu's "Play now" (the menu says "Play Hightop Challenge"), the "Sports" nav link, "Show more" and
// "Show less".

const FROZEN: readonly string[] = [
  // Top bar, hero
  "Games",
  "Features",
  "How It Works",
  "Pricing",
  "Contact",
  "Partner Login",
  "Sign Up",
  "Get Your Venue Started",
  "Venue Entertainment Platform",
  "Turn Slow Nights Into Game Nights",
  "Play Hightop Challenge",
  "See the Games",
  "Digital games that can only be accessed at your bar, played on your guests' phones.",
  "Explore what you can do with Hightop Challenge",

  // Fire TV
  "Now available on Amazon Fire TV!",
  "Display games on your TVs using an Amazon Fire TV Stick!",

  // Overview and questions
  "Overview",
  "What is Hightop Challenge?",
  "Hightop Challenge is a digital gaming and prizes platform designed to drive repeat visits and increase business at our partner venues.",
  "Why should I sign up?",
  "There's lots of online games out there. We're more than that. We're a digital prizes and advertising platform built to increase dwell time and repeat visits.",
  "How does it work?",
  "Gameplay is geofenced to locations you designate — it only works when users are physically at your establishment. Guests join from their phones by scanning a QR code.",
  "What games are there?",
  "Everything from classic bar trivia to live sports competitions like pick 'em leagues, fantasy sports, sports brackets, and much more. See below for a partial slate of products we offer.",
  "Is it complicated?",
  "Not at all. The platform is designed to be simple for both venue operators and guests. Once you subscribe, you're up and running instantly. You can schedule automated group games and offer prizes all from your phone.",

  // Bar Trivia & Party Games
  "Bar Trivia & Party Games",
  "Hosting a trivia night doesn't have to be hard or expensive. Hightop Challenge does all the work for you.",
  "Live Trivia",
  "A trivia night that runs itself. Every guest competes together in real time — the shared energy drives rounds of drinks, keeps people seated longer, and builds the kind of weekly ritual that fills seats on your slowest nights.",
  "Massive question database",
  "You get access to our huge library of trivia questions across dozens of categories — fresh rounds every time.",
  "Timed rounds",
  "Every question is a race against the clock, so the energy is always high.",
  "Everyone answers at once",
  "Every guest at the bar answers in real time from their own phone — no pen and paper.",
  "Built-in intermissions",
  "Scheduled breaks between rounds are the perfect window for guests to flag down a bartender for another round.",
  "Venue-only leaderboard",
  "Standings update live and rank the players in your bar.",
  "Guests can join anytime",
  "Each round is a new opportunity for new users to join the game. Latecomers are always welcome!",
  "Speed Trivia",
  "Solo multiple-choice trivia your guests can pick up any time they walk in. It's a built-in reason to stay one more drink — and a steady engagement layer that works even when there's no event on the calendar.",
  "Tap-to-answer multiple choice",
  "Simple A/B/C/D format anyone can start the moment they sit down — no host or event required.",
  "Beat the clock",
  "A per-question countdown rewards quick thinking and pulls players back to beat their best.",
  "Instant scoring & accuracy",
  "Immediate feedback after every answer keeps the streak — and the engagement — going.",
  "Category Blitz",
  "A fast-paced word game that gets the whole bar involved. One letter, six categories, one minute — guests race to name something in every category that starts with that letter, and only unique answers score points.",
  "A new letter every round",
  "Each round there is a new letter and the goal is to fill all 6 categories with a word that starts with that letter.",
  "Race the clock",
  "A countdown timer keeps every round high-energy — and rewards the users that think the fastest.",
  "Users join anytime",
  "This game runs constantly on loop — meaning guests can join anytime.",
  "Crowd Sourced",
  "We ask a crowd of people a question. Two teams at your bar guess what most of them said. Guests start a game themselves, any time, with no host and no schedule.",
  "Survey questions",
  "Every question is asked of real people. Guests guess what most of them said.",
  "The crowd is the score",
  "The more people who gave an answer, the more it's worth.",
  "Cards teach the rules",
  "New players see how it works, then pick a team of up to",

  // Sports Prediction Games
  "Sports Prediction Games",
  "Turn the sports you show on TV into a promotional tool for your bar. Guests compete for bragging rights and prizes — and they have to be at your venue to play.",
  "Prop Bingo",
  "Every game already on your TVs becomes a promotional tool. Unique digital bingo cards are created for each player and resolve live against real NFL, NBA, WNBA, and MLB stats — giving them a personal stake in every play, every quarter, every inning. The game on screen sells the next round.",
  "Auto-resolves against live stats",
  "Squares light up automatically as real game stats come in — no host, no manual tracking.",
  "Every card is unique",
  "No two guests get the same board, so everyone is chasing a different bingo all night.",
  "Real-time near-miss tension",
  "Live alerts like “1 away” keep eyes glued to the TV for the next stat to drop.",
  "Turn your phone for the full board",
  "Rotate to landscape and Prop Bingo opens up into a big-screen view — the entire card, your path to bingo, and the live venue leaderboard, all in one glance.",
  "Every square at once",
  "All 25 prop squares stay on screen with no scrolling, so guests never miss a hit.",
  "Track your path to bingo",
  "A live tracker shows how many squares you need and which line is closest.",
  "Venue leaderboard",
  "See how you rank against everyone else in the bar, updated play by play.",
  "Pick'Em",
  "A pick 'em league that all of your guests can join. The goal is simple: Look at the day's matchups and pick more winners than everyone else. Just one idea: Offer a discount to the user who can predict the most winners each week of the NFL season, then watch passive viewers turn into active competitors with a reason to come back week after week.",
  "Pick the day's winners",
  "Guests check a team to lock a pick — fast, simple, and tied to the games on your screens.",
  "Daily pick allowance",
  "A set number of daily picks keeps guests coming back day after day to use them up.",
  "Every league you show",
  "NFL, NBA, MLB, soccer and more — run house challenges around whatever's on TV.",
  "Fantasy Sports",
  "Guests choose a daily fantasy roster tied to the games you're already showing. When your patrons have skin in the game, they're not just watching — they're invested. Stack that with bar-run prizes and you've turned even low stakes NBA games into a reason for guests to stay longer and earn points and prizes.",
  "Draft a daily roster",
  "Guests pick a lineup from the games on TV that day and earn points based on how their roster performs.",
  "Live play by play updates",
  "Users' scores are updated in real time — and users only earn points while they're at your bar.",
  "Bar-run prizes",
  "Tie a real prize or discount to whoever drafts the best roster that day and encourage guests to stay until the end of every game to win.",
  "More coming soon",
  "New game formats are added regularly. Get in touch to learn what's next.",
  "Contact us →",

  // Why bars love it
  "Why Bars Love Hightop Challenge",
  "Designed to help grow your business.",
  "Geofenced to your address",
  "Games only work in your bar! Players compete with the people around them.",
  "Use prizes to boost sales",
  "Offer up discounts to guests who score the most trivia points or make the best sports bracket to encourage repeat visits.",
  "Longer stays, higher tabs",
  "Games keep guests engaged longer, encouraging additional food and beverage purchases with every round.",
  "No hardware required",
  "Players use their own phones. No devices to buy or downloads required.",
  "Schedule around your business",
  "Schedule group games (like pub trivia) whenever you need a boost. Target slow periods and turn them into your busiest nights.",
  "Advertise with us!",
  "Subscribe and broadcast your ads to our growing network of partner venues.",

  // How it works
  "Up and running instantly.",
  "Guests scan the QR code",
  "Post your venue's QR code anywhere — at the bar, on tables, on a screen. No app download needed.",
  "They play on their own phones",
  "Players join instantly from their browser. Live Trivia, Sports Bingo, Pick'Em — everything runs on whatever phone is already in their pocket.",
  "They compete with each other",
  "Real-time leaderboards show who's winning. The competition is between the people actually sitting in your bar.",
  "Prizes keep them coming back",
  "Offer discounts, free rounds, or custom prizes. Winners have a reason to return — and bring friends next time.",

  // Pricing
  "Simple, affordable pricing.",
  "One plan. Everything included. No hidden fees.",
  "Monthly License",
  "$100",
  "/mo",
  "That's just $25 per week.",
  "Schedule games to attract customers during your slowest business hours",
  "Full game library — Trivia games, Sports Bingo, Pick'Em, Fantasy Leagues, and more",
  "Players use their own phones — no hardware required",
  "Real-time leaderboards and venue-scoped competition",
  "Challenge campaigns and prize tools",
  "Custom promotions and sponsor opportunities available",
  "Prefer to talk first?",
  "Contact us",

  // Contact and footer
  "Get in Touch",
  "Interested in Hightop Challenge for your venue?",
  "Fill out the form below and we'll be in touch.",
  "Venue-based social gaming for bars and restaurants.",
  "Follow us on social!",
  "Platform",
  "Player Game",
  "Contact Us",
  "partnerships@hightopchallenge.com",
  "Hightop Challenge. All rights reserved.",
  "Amazon, Fire TV and Amazon Appstore are trademarks of Amazon.com, Inc. or its affiliates.",

  // New products, approved 2026-12-21 (D9, D12). The name "Snatchphrase" itself comes from SNATCHPHRASE_NAME
  // (lib/snatchphraseShared.ts, pinned by tests/snatchphrase-contract.test.ts), so it is not listed here.
  "A race to fill in the word or phrase. A new letter appears every few seconds and the first player to type the whole answer wins the puzzle.",
  "Everyone sees the same letters",
  "A new letter appears on every phone at the same time.",
  "Solve it early, score more",
  "The fewer letters showing, the more points you win.",
  "One guess per puzzle",
  "Guess wrong and you sit out until the next puzzle.",
  "Partner Tools",
  "Keep guests coming back. Offer a prize.",
  "Prizes",
  "Set a challenge and a prize, like a menu item discount or a gift card. Guests see how close they are every time they play, and we keep track of the winners.",
  "Share to social",
  "Turn any game night or prize into a ready-to-post picture, Story or Reel for Instagram and Facebook.",
];

const sourceFiles = (dir: string): string[] =>
  readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });

const decode = (text: string): string =>
  text.replaceAll("&apos;", "'").replaceAll("&ldquo;", "“").replaceAll("&rdquo;", "”").replaceAll("&amp;", "&");

const collapse = (text: string): string => text.replaceAll('{" "}', " ").replace(/\s+/g, " ");

// Two readings of each file: as written (words held in strings and attributes), and with tags removed
// (a heading split by <span> or <br />).
const readings = [...sourceFiles("app/info"), ...sourceFiles("components/info")].flatMap((path) => {
  const source = decode(readFileSync(join(process.cwd(), path), "utf8"));
  return [collapse(source), collapse(source.replace(/<\/?[a-zA-Z][^<>]*>/g, " "))];
});

describe("/info wording is frozen", () => {
  it("still has every one of Andrew's sentences, word for word", () => {
    const missing = FROZEN.filter((phrase) => !readings.some((text) => text.includes(phrase)));
    expect(missing).toEqual([]);
  });
});
