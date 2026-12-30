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
const { CLOSEST_QUESTION, LONG_CATEGORY, LONG_QUESTION, PICTURE_QUESTION, PLAYER, QUESTION, live, reveal } = require("./lib/liveTriviaStates.cjs");
const { flag } = require("./lib/phoneCheck.cjs");

/** On no other part of any screen. */
const WORD = "juggling";
const STATES = {
  "question": live(),
  "question-longest": live({ activeQuestion: LONG_QUESTION, currentRoundCategory: LONG_CATEGORY }),
  "question-closest": live({ activeQuestion: CLOSEST_QUESTION }),
  "question-picture": live({ activeQuestion: PICTURE_QUESTION }),
  // Nobody taps the box: the keyboard opens by itself, on the question they join in and on the next one (H24).
  "question-untapped": live(),
  "question-next-untapped": live(),
  // Home Screen for 20 seconds, and back.
  "answered-leave": live(),
  "unanswered-leave": live(),
};

/** What a player couldn't read above the keyboard. */
const judge = (state, lines, _keyboard, dragged) => {
  if (flag("box") && dragged) return [];
  const text = lines.map((line) => line.text).join(" ");
  const faults = [];
  // By itself: twice over is a page that was typed on before.
  if (!new RegExp(`\\b${WORD}\\b`, "i").test(text)) faults.push("can't see the typed word");
  if (!/\b(submit|send|lock)\b/i.test(text)) faults.push("can't see the button");
  // The made-up games stand still at 42 seconds.
  if (!/(?<!\d)(0:)?42s?(?!\d)/.test(text)) faults.push("can't see the clock");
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

/** Question 4 for the first 15 seconds it is asked for, its answer for 4, then question 5, which is the one that is typed on. */
const NEXT_QUESTION_IDLE_MS = 8000;
let firstAsked = 0;
let lastAsked = 0;
const nextQuestion = () => {
  // Not asked for in a while: the app is done and Safari is opening it, so it starts again at question 4.
  if (Date.now() - lastAsked > NEXT_QUESTION_IDLE_MS) firstAsked = Date.now();
  lastAsked = Date.now();
  const seconds = (Date.now() - firstAsked) / 1000;
  if (seconds < 15) return live({ activeQuestion: CLOSEST_QUESTION });
  return seconds < 19 ? reveal(null) : live({ currentQuestionIndex: 5 });
};

/** Each state is a game of its own: the phone remembers the last question of a game it was in. */
const api = ({ pathname, searchParams }) => {
  if (pathname.endsWith("/submit-answer")) return { ok: true, result: { isCorrect: false, pointsAwarded: 0, pendingClosestGuess: false } };
  if (!pathname.endsWith("/live/state")) return { ok: true, ad: null };
  const state = searchParams.get("venueId");
  return { ok: true, state: { ...(state === "question-next-untapped" ? nextQuestion() : STATES[state]), scheduleId: state } };
};

checkTyping({
  name: "live-trivia", word: WORD, app: Object.keys(STATES), safari: ["question", "question-longest", "question-untapped", "question-next-untapped", "answered-leave", "unanswered-leave"], judge, judgeBack,
  // The game asks for the state of its venue, so the venue says which state to show.
  path: (state) => `/trivia/live?venueId=${state}`,
  api,
  player: PLAYER.id,
  storage: { "tp:user-id": PLAYER.id, "tp:username": PLAYER.name, "tp:god-mode": "1" },
  tapFirst: "Join Live Trivia!",
}).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
