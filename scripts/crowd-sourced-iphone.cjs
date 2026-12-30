#!/usr/bin/env node
/**
 * Can a player see what they type on an iPhone? (docs/crowd-sourced-typing-plan.md)
 *
 *   npm run crowd-sourced:iphone                             every screen with a box, in the app's web view and in Safari
 *   npm run crowd-sourced:iphone -- --only turn-answering    only these states
 *   ... -- --shots <dir>                                     keep the pictures there
 *   ... -- --url http://localhost:<port>                     a dev server you started (never Andrew's on :3000)
 *
 * Types with the real keyboard on simulated iPhones, then reads the words off the picture. Don't replace the picture with
 * DOM measurements or Playwright: an iPhone gives a box a place on the screen when it hasn't painted it.
 *
 * Needs Xcode. Run it from a checkout with NO .env.local: it starts its own `next dev` on a free port and stops it. The
 * phones go through a small proxy that answers every /api call and lets no other site in, so nothing is read or written.
 */
const { devStates } = require("../components/crowd-sourced/fx/devGames.ts");
const { canRead, checkTyping } = require("./lib/iphoneTyping.cjs");

/** On no other part of any screen: the answers already found must not be what is read. */
const WORD = "juggling";
/** `lobby-naming`, `turn-again` and `turn-teammate-again` are DevMoments' own. The first has no question or clock; in the
 * others one is sent, and what is read is the next one, typed after it. */
const APP = [
  "turn-answering", "turn-answering-long", "turn-answering-ideas", "turn-retry", "turn-teammate", "steal-answering", "tipoff-answering", "closing-answering",
  "turn-again", "turn-teammate-again", "lobby-naming",
];
const SAFARI = ["turn-answering", "tipoff-answering"];

/** What a player couldn't read above the keyboard. */
const judge = (state, lines, keyboard) => {
  const text = lines.map((line) => line.text).join(" ");
  const wrong = [];
  // By itself: twice over is a page that was typed on before.
  if (!new RegExp(`\\b${WORD}\\b`, "i").test(text)) wrong.push("the typed word");
  const game = devStates()[state.replace("turn-again", "turn-answering").replace("-again", "")];
  if (game) {
    if (!canRead((game.view.board ?? game.view.closing).question, text)) wrong.push("the question");
    // The made-up games are held under a minute, so this is never the phone's own time.
    if (!/(?<!\d)0:[0-5]\d(?!\d)/.test(text)) wrong.push("the clock");
    if (state === "turn-retry" && !/already said/i.test(text)) wrong.push("why to try again");
  }
  const faults = wrong.map((what) => `can't see ${what}`);
  if (game) {
    const typed = lines.find((line) => new RegExp(`\\b${WORD}\\b`, "i").test(line.text));
    if (typed && typed.bottom > keyboard / 2) faults.push("the typed word is below the middle");
    const { regulars, walk_ins: walkIns } = game.view.scores;
    if (/\bpot\b/i.test(text)) faults.push("shows the pot");
    if (new RegExp(`(?<![:\\d])(${regulars}|${walkIns})(?!\\d)`).test(text)) faults.push("shows the scores");
  }
  return faults;
};

checkTyping({
  name: "crowd-sourced", word: WORD, app: APP, safari: SAFARI, judge,
  path: (state) => `/crowd-sourced?moments&state=${state}`,
  env: { NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true" },
}).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
