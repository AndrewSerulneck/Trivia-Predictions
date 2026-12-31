#!/usr/bin/env node
/**
 * Can a player see what they type on an iPhone in Live Trivia? (docs/live-trivia-phone-hierarchy-plan.md)
 *
 *   npm run live-trivia:iphone                                  every question screen, in the app's web view and in Safari
 *   npm run live-trivia:iphone -- --only question-longest       only these states
 *   ... -- --shots <dir>                                        keep the pictures there
 *   ... -- --url http://localhost:<port>                        a dev server you started (never Andrew's on :3000)
 *   ... -- --box                                                only the box, the button and the clock, before any dragging
 *   ... -- --only question-untapped,question-next-untapped      does the keyboard open by itself?
 *
 *   ... -- --only answered-leave,unanswered-leave               leaving the question: free once answered, forfeited before
 *
 * Needs Xcode, and a checkout with NO .env.local. How it works: scripts/lib/iphoneTyping.cjs.
 */
const { canRead, checkTyping } = require("./lib/iphoneTyping.cjs");
const { CLOSEST_QUESTION, LONG_CATEGORY, LONG_QUESTION, PICTURE_QUESTION, PLAYER, QUESTION, live, reveal, upcoming } = require("./lib/liveTriviaStates.cjs");
const { flag } = require("./lib/phoneCheck.cjs");

/** On no other part of any screen. */
const WORD = "juggling";
/** Enough time left that someone new goes straight in. */
const ask = (over = {}) => live({ secondsRemaining: 52, ...over });
const STATES = {
  "question": ask(),
  "question-longest": ask({ activeQuestion: LONG_QUESTION, currentRoundCategory: LONG_CATEGORY }),
  "question-closest": ask({ activeQuestion: CLOSEST_QUESTION }),
  "question-picture": ask({ activeQuestion: PICTURE_QUESTION }),
  // They tap Join before the game, and nobody taps the box: the keyboard opens by itself, on the first question and on the next
  // one (H24). Without any tap on the page an iPhone refuses.
  "question-untapped": ask(),
  "question-next-untapped": ask(),
  // Home Screen for 20 seconds, and back.
  "answered-leave": ask(),
  "unanswered-leave": ask(),
};

/** What a player couldn't read above the keyboard. */
const judge = (state, lines, _keyboard, dragged) => {
  if (flag("box") && dragged) return [];
  const text = lines.map((line) => line.text).join(" ");
  const faults = [];
  // By itself: twice over is a page that was typed on before.
  if (!new RegExp(`\\b${WORD}\\b`, "i").test(text)) faults.push("can't see the typed word");
  if (!/\b(submit|send|lock)\b/i.test(text)) faults.push("can't see the button");
  // The made-up games stand still at 52 seconds. The phone counts on, and is put right when it is 2 seconds out.
  if (!/(?<!\d)(0:)?5[0-2]s?(?!\d)/.test(text)) faults.push("can't see the clock");
  if (!flag("box") && !canRead(STATES[state].activeQuestion.question, text)) faults.push("can't see the question");
  return faults;
};

/** What a player who comes back must and mustn't read. */
const judgeBack = (state, lines) => {
  const text = lines.map((line) => line.text).join(" ");
  const forfeited = /forfeited/i.test(text);
  if (state === "unanswered-leave") return forfeited ? [] : ["not forfeited"];
  return [forfeited && "says forfeited", /\bwrong\b/i.test(text) && "says wrong", !/locked in/i.test(text) && "doesn't say Locked in"].filter(Boolean);
};

/** The game starts this long after a page first asks: time to tap Join. */
const STARTS_AFTER = 14;
const IDLE_MS = 20_000;
const clocks = {};
/** Before the game, then the question. In "next" its answer comes 15 seconds on, for 4 seconds, then the question that is typed on. */
const fromTheStart = (state) => {
  const now = Date.now();
  // Not asked for in a while: the app is done and Safari is opening it, so it starts again. The page asks every 15 seconds at least.
  if (!clocks[state] || now - clocks[state].last > IDLE_MS) clocks[state] = { first: now };
  clocks[state].last = now;
  const seconds = (now - clocks[state].first) / 1000 - STARTS_AFTER;
  if (seconds < 0) return upcoming(now, -seconds, { id: state });
  if (state !== "question-next-untapped") return STATES[state];
  if (seconds < 15) return ask({ activeQuestion: CLOSEST_QUESTION });
  return seconds < 19 ? reveal(null) : ask({ currentQuestionIndex: 5 });
};

/** Each state is a game of its own: the phone remembers the last question of a game it was in. */
const api = ({ pathname, searchParams }) => {
  if (pathname.endsWith("/submit-answer")) return { ok: true, result: { isCorrect: false, pointsAwarded: 0, pendingClosestGuess: false } };
  if (!pathname.endsWith("/live/state")) return { ok: true, ad: null };
  const state = searchParams.get("venueId");
  return { ok: true, state: { ...(state.endsWith("-untapped") ? fromTheStart(state) : STATES[state]), scheduleId: state } };
};

checkTyping({
  name: "live-trivia", word: WORD, app: Object.keys(STATES), safari: ["question", "question-longest", "question-untapped", "question-next-untapped", "answered-leave", "unanswered-leave"], judge, judgeBack,
  // The game asks for the state of its venue, so the venue says which state to show.
  path: (state) => `/trivia/live?venueId=${state}`,
  api,
  player: PLAYER.id,
  storage: { "tp:user-id": PLAYER.id, "tp:username": PLAYER.name, "tp:god-mode": "1" },
  tapFirst: "Join",
}).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
