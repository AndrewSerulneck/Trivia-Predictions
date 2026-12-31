#!/usr/bin/env node
/**
 * Does every Live Trivia phone screen fit, and is the right thing the biggest? (docs/live-trivia-phone-hierarchy-plan.md, "The yardstick")
 *
 *   npm run live-trivia:screens                       every state, keyboard down and up
 *   npm run live-trivia:screens -- --only break       only these states (comma between)
 *   ... -- --keyboard                                 only with the keyboard up
 *   ... -- --shots <dir>                              keep a picture of every check
 *   ... -- --url http://localhost:<port>              a dev server you started (never Andrew's on :3000)
 *
 * Run it from a checkout with NO .env.local (a worktree has none): it starts its own `next dev` on a free port and stops it.
 * Every /api call is answered here and every other site is blocked, so nothing is read or written. The page's clock is held
 * and moved by hand, so a picture is the same on every run.
 *
 * The keyboard is stood in for by a shorter window. That can't prove an iPhone shows the answer box: npm run live-trivia:iphone.
 */
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");
const { DOWN, UP, devServer, flag, value } = require("./lib/phoneCheck.cjs");
const {
  ANSWER, CLOSEST_QUESTION, LONG_ANSWER, LONG_CATEGORY, LONG_NAME, LONG_PICTURE_QUESTION, LONG_QUESTION, NAMES, PICTURE_QUESTION, PLAYER, QUESTION,
  closest, finalResults, live, nothingScheduled, reveal, roundBreak, upcoming,
} = require("./lib/liveTriviaStates.cjs");

const PAGES = 8;
/** The phone's clock: a Tuesday, 6 PM in the bar. */
const NOW = Date.parse("2027-01-12T23:00:00Z");
const DAY = 86_400;

/** What each screen must say. Words are matched against a whole line of text, whatever its case. */
const COUNTDOWN = /^\d{1,2}:\d\d(:\d\d)?$/;
/** The made-up games stand still, at 42 seconds or 11. The phone counts on, and is put right when it is 2 seconds out. */
const CLOCK = /^(0:)?4[0-2]s?$/;
const A_DAY = /(day|tomorrow|[a-z]{3} \d+)\b.* \d{1,2}:\d\d [AP]M$/i;
const says = (words) => new RegExp(words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
const CATEGORY = { category: says("History") };

/**
 * `first`: what the biggest words on the screen must be (the plan's hierarchy table). `shows`: what must be on the screen, whole.
 * `scrolls`: what is under those two may run off the bottom.
 */
const RULES = { "How to play": /^how to play$/i };
/** A long day and its time have a line each. */
const weekly = (days) => ({ first: new RegExp(`^${days}$|^\\d{1,2}:\\d\\d [AP]M$`, "i"), shows: { ...later.shows, day: says(days), time: /^\d{1,2}:\d\d [AP]M$/i }, hides: later.hides });
const NO_JOIN = { "a Join button": /^join/i };
const join_ = { first: COUNTDOWN, shows: { ...CATEGORY, ...RULES, "Join button": /^join$/i } };
const joined = { first: COUNTDOWN, shows: { ...CATEGORY, ...RULES, "that they're in": says(`You're in, ${PLAYER.name}`), "stay here": /^stay on this screen\.$/i }, hides: { ...NO_JOIN, "a lobby": /lobby/i } };
const later = { first: A_DAY, shows: { ...CATEGORY, ...RULES, "see you then": /^see you then!$/i }, hides: NO_JOIN };
const none = { first: /^no game scheduled$/i, shows: { "check back": /^check back regularly\.$/i }, hides: { ...NO_JOIN, "a countdown": /00:00/ } };
// The clock's number may be bigger than the question: it is two characters, and the question is most of the screen. So may the bar
// and the button (22 px at most) be, over a long question: the approved mockup draws them so.
const question = (words = QUESTION.question, category = "History") => ({
  first: says(words), bigger: new RegExp(`${CLOCK.source}|^${category}$|^Submit$|^4 of 15$`, "i"), box: true, shows: { question: says(words), clock: CLOCK, category: says(category), warning: /if you close the game before answering/i },
});
// Over a picture the warning is gone once the keyboard is up, so it isn't asked for there.
const pictureQuestion = (words, picture) => {
  const { warning: _, ...shows } = question(words).shows;
  return { ...question(words), shows, picture };
};
const answer = (first, over = {}) => ({ first, shows: { ...CATEGORY, "correct answer": says(ANSWER), ...over } });
// 312 seconds, counted on the phone's own clock, and never reset between sizes.
const theBreak = { first: COUNTDOWN, scrolls: true, shows: { countdown: COUNTDOWN, "which round": /^round \d starts in$/i, "back by": /^back by 6:05 PM$/i, "next category": says("Science & Tech") } };
const final = { first: /^(\d+(st|nd|rd|th) place|you won!)$/i, scrolls: true, shows: { points: /\b270\b/ } };
const waiting = (words = "Question 4 has already started. You'll play from question 5.", category = "History") => ({
  first: /^you join in 0:\d\d$/i, shows: { why: says(words), "in progress": /^game in progress$/i, category: says(category) }, hides: { "the question": says(QUESTION.question), "a button": /^submit$/i },
});

/**
 * `join: false`: don't tap Join. `banner`: with the sponsor banner. `isNew`: this phone hasn't been in the game before. `before`: what the server says first, so
 * that the player has taken part. `act`: done last. `keyboard`: checked with the keyboard up too. `held`: the clock stands still
 * between sizes.
 */
const STATES = {
  "join": { state: upcoming(NOW, 754), join: false, wants: join_ },
  "join-long-category": { state: upcoming(NOW, 754, { firstRoundCategory: LONG_CATEGORY }), join: false, wants: { ...join_, shows: { ...join_.shows, category: says(LONG_CATEGORY) } } },
  "join-hours": { state: upcoming(NOW, 21_310), join: false, wants: join_ },
  "join-no-category": { state: upcoming(NOW, 754, { firstRoundCategory: null }), join: false, wants: { ...join_, shows: { ...RULES, "Join button": /^join$/i } } },
  "join-another-day": { state: upcoming(NOW, 3 * DAY + 7_200), join: false, wants: later },
  "join-weekly": { state: upcoming(NOW, 2 * DAY + 7_200, { recurringDays: ["thu"] }), join: false, wants: weekly("Every Thursday") },
  "join-three-days-a-week": { state: upcoming(NOW, DAY + 7_200, { recurringDays: ["wed", "thu", "sat"], firstRoundCategory: LONG_CATEGORY }), join: false, wants: { ...weekly("Every Wed, Thu & Sat"), shows: { ...weekly("Every Wed, Thu & Sat").shows, category: says(LONG_CATEGORY) } } },
  "join-none-scheduled": { state: nothingScheduled(), join: false, wants: none },
  "how-to-play": { state: upcoming(NOW, 754), join: false, act: "rules", wants: { shows: { "line 1": /^60 seconds to answer\. 10 points each\.$/, "line 2": /^if the answer is a number, the player with the closest guess wins\.$/i, "line 3": /^if you close the game before answering, you forfeit the question\.$/i, "Got it": /^got it$/i } } },
  "open-in-play": { state: live({ secondsRemaining: 58 }), isNew: true, wants: { ...question(), bigger: /^\d+$|^History$|^Submit$|^4 of 15$/, shows: { ...question().shows, clock: /^5[678]$/ } } },
  "open-mid-question": { state: live({ secondsRemaining: 32 }), isNew: true, wants: waiting() },
  "open-mid-question-15": { state: live({ secondsRemaining: 32, currentQuestionIndex: 15, currentRoundCategory: LONG_CATEGORY }), isNew: true, wants: waiting("Question 15 has already started. You'll play from round 2.", LONG_CATEGORY) },
  "open-last-question": { state: live({ secondsRemaining: 32, currentQuestionIndex: 15, currentRound: 3 }), isNew: true, wants: waiting("This is the last question. Results are next.") },
  "open-answer": { state: reveal(null), before: live({ secondsRemaining: 32 }), isNew: true, wants: { first: says(ANSWER), shows: { ...CATEGORY, "what is next": /^next question 0:(09|1[01])$/i }, hides: { "a verdict": /no answer|wrong/i } } },
  "joined": { state: upcoming(NOW, 754), wants: joined },
  "joined-hours": { state: upcoming(NOW, 21_310, { firstRoundCategory: LONG_CATEGORY }), wants: { ...joined, shows: { ...joined.shows, category: says(LONG_CATEGORY) } } },
  // With the sponsor banner over the bottom of the screen.
  "join-banner": { state: upcoming(NOW, 754), join: false, banner: true, wants: { ...join_, shows: { ...join_.shows, "the banner": /^sponsored$/i } } },
  "how-to-play-banner": { state: upcoming(NOW, 754), join: false, act: "rules", banner: true, wants: { shows: { "Got it": /^got it$/i } } },
  "joined-banner": { state: upcoming(NOW, 754, { firstRoundCategory: LONG_CATEGORY }), banner: true, wants: { ...joined, shows: { ...joined.shows, category: says(LONG_CATEGORY) } } },
  "open-mid-question-banner": { state: live({ secondsRemaining: 32 }), isNew: true, banner: true, wants: waiting() },
  "ready": { state: upcoming(NOW, 11), held: true, wants: { first: /^\d+$/, shows: CATEGORY } },
  "question": { state: live(), keyboard: true, wants: question() },
  "question-longest": { state: live({ activeQuestion: LONG_QUESTION, currentRoundCategory: LONG_CATEGORY }), keyboard: true, wants: question(LONG_QUESTION.question, LONG_CATEGORY) },
  "question-closest": { state: live({ activeQuestion: CLOSEST_QUESTION }), keyboard: true, wants: { ...question(CLOSEST_QUESTION.question), shows: { ...question(CLOSEST_QUESTION.question).shows, "closest guess": /closest guess/i } } },
  "question-picture": { state: live({ activeQuestion: PICTURE_QUESTION }), keyboard: true, wants: pictureQuestion(PICTURE_QUESTION.question, 90) },
  "question-picture-longest": { state: live({ activeQuestion: LONG_PICTURE_QUESTION }), keyboard: true, wants: pictureQuestion(LONG_PICTURE_QUESTION.question, 38) },
  "question-no-category": { state: live({ currentRoundCategory: null }), keyboard: true, wants: question(undefined, "Live Trivia") },
  "question-locked": { state: live(), act: "answer", wants: { ...question(), shows: { question: question().shows.question, clock: CLOCK, ...CATEGORY, "locked in": /^locked in$/i, "may leave": /you can leave until the next question/i } } },
  // The Wi-Fi went, and the phone counted down by itself (C13).
  "question-time-up": { state: live(), act: "offline", held: true, wants: { first: says(QUESTION.question), bigger: /^0$|^History$|^Submit$|^4 of 15$/, box: true, shows: { question: says(QUESTION.question), clock: /^0$/, ...CATEGORY, "time's up": /^time's up\.$/i, "no connection": /^can't connect\. trying again\.$/i } } },
  "question-forfeited": { state: live(), act: "leave", wants: { first: /forfeited/i, shows: {} } },
  "answer-right": { state: reveal({ isCorrect: true, pointsAwarded: 10 }), before: live(), wants: answer(/^right!?$/i, { points: /\+?10 points/i }) },
  "answer-longest": { state: reveal({ isCorrect: true, pointsAwarded: 10 }, { revealedAnswer: LONG_ANSWER, currentRoundCategory: LONG_CATEGORY }), before: live(), wants: answer(/^right!?$/i, { category: says(LONG_CATEGORY), "correct answer": says(LONG_ANSWER) }) },
  "answer-last-of-round": { state: reveal({}, { currentQuestionIndex: 15, viewerResult: { userId: PLAYER.id, scheduleId: "s1", roundNumber: 1, questionIndex: 15, submittedAnswer: "Franklin", isCorrect: false, pointsAwarded: 0, pendingClosestGuess: false } }), before: live({ currentQuestionIndex: 15 }), wants: { ...answer(/^wrong$/i, { "what is next": /^standings next 0:(09|1[01])$/i }), hides: { "a next question": /next question/i } } },
  "answer-wrong": { state: reveal({}), before: live(), wants: answer(/^wrong$/i) },
  "answer-none": { state: reveal(null), before: live(), wants: answer(/^no answer/i) },
  "answer-closest-pending": { state: reveal({ pendingClosestGuess: true }, { activeQuestion: CLOSEST_QUESTION }), before: live({ activeQuestion: CLOSEST_QUESTION }), wants: answer(/^checking guesses/i) },
  "answer-closest-won": { state: closest(true, { outcome: "closest", exact: false, tied: false, winners: [PLAYER.name], winningGuess: "1,450" }), before: live({ activeQuestion: CLOSEST_QUESTION }), wants: answer(/^your guess was the closest!$/i, { "correct answer": /1,500/, "their guess": /1,450/ }) },
  "answer-closest-tied": { state: closest(true, { outcome: "closest", exact: false, tied: true, winners: [PLAYER.name, LONG_NAME], winningGuess: "1,450" }), before: live({ activeQuestion: CLOSEST_QUESTION }), wants: answer(/^your guess was the closest!$/i, { "correct answer": /1,500/, "who tied": says(`tied with ${LONG_NAME}`) }) },
  "answer-closest-lost": { state: closest(false, { outcome: "not_closest", exact: false, tied: false, winners: [LONG_NAME], winningGuess: "1,490" }), before: live({ activeQuestion: CLOSEST_QUESTION }), wants: answer(/^not the closest$/i, { "correct answer": /1,500/, "who won": says(`${LONG_NAME} was closest`) }) },
  "answer-no-category": { state: reveal({}, { currentRoundCategory: null }), before: live({ currentRoundCategory: null }), wants: answer(/^wrong$/i, { category: says("Live Trivia") }) },
  "break": { state: roundBreak(1), wants: theBreak },
  "break-long-category": { state: roundBreak(1, { upcomingRoundCategory: LONG_CATEGORY }), wants: { ...theBreak, shows: { ...theBreak.shows, "next category": says(LONG_CATEGORY) } } },
  "break-round-4": { state: roundBreak(4, { totalRounds: 5 }), wants: theBreak },
  "break-no-category": { state: roundBreak(1, { upcomingRoundCategory: null }), wants: { ...theBreak, shows: { countdown: COUNTDOWN, "back by": theBreak.shows["back by"] } } },
  // Opened in the break, so the pop-up comes a second later and stays: the clock is held.
  "break-pop-up": { state: roundBreak(1), held: true, popUp: true, wants: { ...theBreak, shows: { ...theBreak.shows, "pop-up": /^good time to order another round or use the restroom\.$/i } } },
  "break-pop-up-long-category": { state: roundBreak(1, { upcomingRoundCategory: LONG_CATEGORY }), held: true, popUp: true, wants: { ...theBreak, shows: { ...theBreak.shows, "next category": says(LONG_CATEGORY), "pop-up": /^good time to order another round/i } } },
  "break-outside-top-10": { state: roundBreak(1, { viewerRank: 14, leaderboard: roundBreak(1).leaderboard.map((row, i) => ({ ...row, userId: `p${i}`, username: i === 3 ? "SamB" : row.username })) }), wants: theBreak },
  "break-ad": { state: roundBreak(1, { intermissionAdDelaySeconds: 1 }), ad: true, wants: { ...theBreak, shows: { ...theBreak.shows, Close: /^close$/i } } },
  "round-start": { state: roundBreak(1, { secondsRemaining: 7 }), wants: { first: /^\d$/, scrolls: true, shows: { "next category": says("Science & Tech") } } },
  "final": { state: finalResults(), before: live(), wants: final },
  "final-winner": { state: { ...finalResults(), viewerRank: 1 }, before: live(), wants: { ...final, shows: { points: /\b270\b/, selfie: /^take a victory selfie$/i, design: /^design a victory post$/i } } },
  // The phone slept through the results: it says nothing it wasn't told.
  "final-no-standings": { state: { ...finalResults(), leaderboard: null, viewerRank: null, viewerRoundByRound: null }, before: live(), wants: { first: /^game over$/i, shows: { "Back to venue": /^back to venue$/i }, hides: { points: /points/i } } },
  // Someone who opens it after the last question: the standings, and no next round.
  // No server, no game: one sentence and a way to try again.
  "unavailable": { state: null, wants: { first: /^live trivia is unavailable\.$/i, shows: { "Try again": /^try again$/i } } },
  "final-opened-late": { state: { ...finalResults(), viewerRank: null }, wants: { first: says(LONG_NAME), bigger: /^\d+ points$/, scrolls: true, hides: { "a next round": /next round/i }, shows: { "who won": says(LONG_NAME) } } },
};

/** Runs in the page. Everything wrong with what is on screen, in words. */
const look = ({ wants, names, keyboard }) => {
  const wrong = [];
  const [width, height] = [window.innerWidth, window.innerHeight];
  const styleOf = (el) => getComputedStyle(el);
  const matches = ({ source, flags }, text) => new RegExp(source, flags).test(text);

  /** The part of the screen `el` can be seen in: what is outside it has been cut off, or scrolled away. */
  const windowOf = (el) => {
    const seen = { top: 0, left: 0, bottom: height, right: width };
    for (let up = el; up && up !== document.body; up = up.parentElement) {
      const style = styleOf(up);
      if (up !== el && (style.overflowX !== "visible" || style.overflowY !== "visible")) {
        const r = up.getBoundingClientRect();
        seen.top = Math.max(seen.top, r.top); seen.left = Math.max(seen.left, r.left);
        seen.bottom = Math.min(seen.bottom, r.bottom); seen.right = Math.min(seen.right, r.right);
      }
      if (style.position === "fixed") break;
    }
    return seen;
  };
  const covered = (el, x, y) => {
    const hit = document.elementFromPoint(x, y);
    return !hit || !(el === hit || el.contains(hit) || hit.contains(el));
  };
  /** none, part or all of these boxes of `el`. */
  const seenOf = (el, rects) => {
    const pane = windowOf(el);
    const whole = rects.filter((r) => r.top >= pane.top - 1 && r.bottom <= pane.bottom + 1 && r.left >= pane.left - 1 && r.right <= pane.right + 1);
    const open = rects.filter((r) => {
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      return y > pane.top && y < pane.bottom && x > pane.left && x < pane.right && !covered(el, x, y);
    });
    return !open.length ? "none" : whole.length === rects.length && open.length === rects.length ? "all" : "part";
  };
  const linesOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
  };

  // Every line of text, by the block it stands in: a question drawn word by word is one.
  const blocks = new Set();
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("nextjs-portal, script, style, noscript, svg, .sr-only")) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let block = el;
    while (/^(SPAN|B|STRONG|EM|A)$/.test(block.tagName) && /^inline/.test(styleOf(block).display) && styleOf(block.parentElement).fontSize === styleOf(el).fontSize) block = block.parentElement;
    blocks.add(block);
  }
  const text = [...blocks].map((el) => {
    const rects = linesOf(el);
    return { el, rects, says: el.innerText.replace(/\s+/g, " ").trim(), size: parseFloat(styleOf(el).fontSize), seen: rects.length ? seenOf(el, rects) : "none" };
  }).filter(({ rects }) => rects.length);

  const parts = [];
  for (const [name, words] of Object.entries(wants.shows)) {
    const found = text.filter((t) => matches(words, t.says));
    const best = found.find((t) => t.seen === "all") ?? found.find((t) => t.seen === "part") ?? found[0];
    if (!best) wrong.push(`no ${name}`);
    else if (best.seen !== "all") wrong.push(`${name} ${best.seen === "none" ? "off" : "not all on"} screen`);
    if (best && /question$|clock/.test(name)) parts.push([name, best.rects]);
  }
  for (const [name, words] of Object.entries(wants.hides ?? {})) if (text.some((t) => t.seen !== "none" && matches(words, t.says))) wrong.push(`says ${name}`);

  if (wants.picture) {
    const img = document.querySelector("main main img");
    const r = img?.getBoundingClientRect();
    if (!r || seenOf(img, [r]) === "none") wrong.push("no picture");
    else {
      const shown = Math.min(r.height, (r.width * img.naturalHeight) / img.naturalWidth);
      if (shown < wants.picture) wrong.push(`picture ${Math.round(shown)}px high`);
      parts.push(["picture", [r]]);
    }
  }
  if (wants.box) {
    const box = document.querySelector("input:not([type=hidden])");
    const button = [...document.querySelectorAll("button")].find((b) => box && /submit|send|lock/i.test(b.innerText));
    for (const [name, el] of [["answer box", box], ["button", button]]) {
      const rects = el ? [el.getBoundingClientRect()] : [];
      const seen = el ? seenOf(el, rects) : "";
      if (seen !== "all") wrong.push(el ? `${name} ${seen === "none" ? "off" : "not all on"} screen` : `no ${name}`);
      parts.push([name, rects]);
    }
    if (keyboard && (!box || document.activeElement !== box || !box.hasAttribute("data-same"))) wrong.push("a new box, or it lost the keyboard");
  }
  parts.forEach(([a, x], i) => parts.slice(i + 1).forEach(([b, y]) => {
    if (x.some((p) => y.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3))) wrong.push(`${a} over ${b}`);
  }));

  // The biggest words. Whatever is as big as them has to be them too.
  if (wants.first) {
    const rest = text.filter((t) => t.seen !== "none" && !(wants.bigger && matches(wants.bigger, t.says)));
    const size = Math.max(0, ...rest.map((t) => t.size));
    const biggest = rest.filter((t) => t.size > size - 0.5 && !matches(wants.first, t.says));
    if (biggest.length || !rest.length) wrong.push(`biggest is "${(biggest[0]?.says ?? "").slice(0, 32)}"`);
  }

  // iPhones scroll a page that is longer than the screen when the keyboard opens, whatever its overflow says.
  const page = document.scrollingElement;
  if (page.scrollHeight > height + 1) wrong.push(`page ${page.scrollHeight - height}px longer than the screen`);
  const off = [...document.querySelectorAll("main *")].filter((el) => /auto|scroll/.test(styleOf(el).overflowY)).map((el) => el.scrollHeight - el.clientHeight).filter((px) => px > 1);
  if (off.length && !wants.scrolls) wrong.push(`${Math.max(...off)}px off screen`);

  const quote = (said) => `"${said.slice(0, 24)}"`;
  const small = text.filter((t) => t.size < 12);
  if (small.length) wrong.push(`under 12px: ${quote(small[0].says)}`);
  const cut = text.filter((t) => {
    if (names.includes(t.says)) return false;
    const style = styleOf(t.el);
    const clips = style.overflowX !== "visible" || style.overflowY !== "visible";
    if (clips && !/auto|scroll/.test(style.overflowY) && (t.el.scrollWidth > t.el.clientWidth + 1 || t.el.scrollHeight > t.el.clientHeight + 2)) return true;
    const pane = windowOf(t.el);
    return t.rects.some((r) => r.right > pane.right + 1 || r.left < pane.left - 1);
  });
  if (cut.length) wrong.push(`cut off: ${quote(cut[0].says)}${cut.length > 1 ? ` and ${cut.length - 1} more` : ""}`);
  return wrong;
};

const open = async (browser, base, name) => {
  const { state, before, join: joins = true, isNew, act, ad, banner, popUp } = STATES[name];
  const context = await browser.newContext({
    viewport: { width: 393, height: 793 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce", timezoneId: "America/New_York", locale: "en-US",
  });
  await context.addCookies([["tp_user_id", PLAYER.id], ["tp_venue_id", "v1"]].map(([key, val]) => ({ name: key, value: val, url: base })));
  // In the game already, unless it's about someone new. Then a question with 42 seconds left is theirs to answer.
  const memory = (before ?? state)?.isGameActive && !isNew ? { "tp:live-trivia-game": JSON.stringify({ game: `${PLAYER.id}|s1|2027-01-12`, leaving: null, last: null }) } : {};
  await context.addInitScript((kept) => {
    for (const [key, val] of Object.entries(kept)) localStorage.setItem(key, val);
  }, { "tp:user-id": PLAYER.id, "tp:venue-id": "v1", "tp:username": PLAYER.name, "tp:god-mode": "1", ...memory });
  let says_ = before ?? state;
  let isOffline = false;
  await context.route((url) => url.protocol.startsWith("http") && url.origin !== base, (route) => route.abort());
  await context.route(`${base}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes("/live/state") && isOffline) return route.abort();
    if (url.includes("/live/state")) return route.fulfill({ json: says_ ? { ok: true, state: says_ } : { ok: false, error: "down" } });
    if (url.includes("/submit-answer")) return route.fulfill({ json: { ok: true, result: { isCorrect: false, submittedAnswer: route.request().postDataJSON().submittedAnswer, pointsAwarded: 0, pendingClosestGuess: false } } });
    const wantsAd = (ad && url.includes("popup-on-entry") && url.includes("round-end")) || (banner && url.includes("slot=mobile-adhesion") && url.includes("on-load"));
    return route.fulfill({ json: { ok: true, ad: wantsAd ? { id: "a1", imageUrl: "/brand/hightop-challenge-header.jpeg", clickUrl: "#", altText: "Ad", advertiserName: "Local Brewing" } : null } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  await page.clock.install({ time: NOW });
  await page.clock.pauseAt(NOW);
  /** Moves the page's clock, and lets what that started arrive. */
  const pass = async (ms) => {
    for (let gone = 0; gone < ms; gone += 250) {
      await page.clock.runFor(250);
      await page.evaluate(() => new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = done; port2.postMessage(0); }));
    }
    await page.evaluate(() => document.getAnimations().forEach((a) => { if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }));
  };
  await page.goto(`${base}/trivia/live?venueId=v1`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const main_ = page.locator("main main:not([aria-busy])");
  // In real time, with the page's clock still: a busy Mac may be compiling, and a countdown must not depend on that. React
  // sometimes waits for a timer of its own before it draws, so now and then the clock gets a push.
  const until = Date.now() + 60_000;
  let push = Date.now() + 1_000;
  while (!(await main_.count())) {
    if (Date.now() > until) throw new Error(`${name}: the page never loaded.`);
    if (Date.now() > push) {
      await pass(250);
      push = Date.now() + 1_000;
    }
    await new Promise((done) => setTimeout(done, 40));
  }
  const button = page.getByRole("button", { name: /^join/i }).first();
  // A game in play may open without it.
  if (joins && await button.isVisible()) await button.click();
  // The pop-up lasts 6 seconds. The leaderboard is looked at without it, and the ad waits for it.
  if (name.startsWith("break") && !popUp) await pass(8_000);
  if (popUp) {
    await pass(1_500);
    return { context, page, pass };
  }
  await pass(1_500);
  await new Promise((done) => setTimeout(done, 80));
  await pass(500);
  if (before) {
    says_ = state;
    await pass(1_250);
    await page.waitForTimeout(80);
    await pass(1_250);
  }
  if (act === "rules") {
    await page.getByRole("button", { name: "How to play" }).click();
    await pass(500);
  }
  if (act === "answer") {
    await page.fill("input", "Franklin");
    await page.getByRole("button", { name: /submit|lock|send/i }).click();
    await page.waitForTimeout(80);
    await pass(500);
  }
  if (act === "offline") {
    isOffline = true;
    await pass(44_000);
    await page.waitForTimeout(80);
    await pass(500);
  }
  if (act === "leave") {
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await pass(5_250);
    await page.waitForTimeout(80);
    await pass(500);
  }
  return { context, page, pass };
};

const main = async () => {
  const shots = value("shots");
  const only = value("only").split(",").filter(Boolean);
  if (shots) mkdirSync(shots, { recursive: true });
  const names = Object.keys(STATES).filter((name) => (!only.length || only.includes(name)) && (!flag("keyboard") || STATES[name].keyboard));
  if (!names.length) throw new Error(`No such state. There are: ${Object.keys(STATES).join(", ")}.`);
  const base = `http://localhost:${await devServer()}`;
  const browser = await chromium.launch();
  const bad = [];
  let total = 0;
  // The first visit compiles the page.
  await fetch(`${base}/trivia/live?venueId=v1`, { headers: { cookie: "tp_user_id=u1; tp_venue_id=v1" } });

  const jobs = [...names];
  const work = async () => {
    for (let name = jobs.shift(); name; name = jobs.shift()) {
      const { context, page, pass } = await open(browser, base, name);
      const sizes = [
        ...(flag("keyboard") ? [] : DOWN.map((size) => [size, false])),
        ...(STATES[name].keyboard ? UP.map((size) => [size, true]) : []),
      ];
      for (const [[phone, width, height], keyboard] of sizes) {
        await page.evaluate(() => { document.activeElement?.blur(); document.querySelectorAll("main *").forEach((el) => { if (el.scrollTop) el.scrollTop = 0; }); });
        await page.setViewportSize({ width, height: DOWN.find(([other]) => other === phone)[2] });
        if (keyboard) {
          const box = page.locator("input").first();
          await box.focus();
          await box.evaluate((el) => el.toggleAttribute("data-same", true));
          await page.setViewportSize({ width, height });
        }
        await page.waitForTimeout(40);
        if (!STATES[name].held) await pass(1_000);
        // What a browser does to a focused box.
        if (keyboard) await page.evaluate(() => document.activeElement.scrollIntoView({ block: "nearest" }));
        const { wants } = STATES[name];
        const plain = (words) => words && { source: words.source, flags: words.flags };
        const list = (words) => Object.fromEntries(Object.entries(words ?? {}).map(([key, val]) => [key, plain(val)]));
        const wrong = await page.evaluate(look, { keyboard, names: NAMES, wants: { ...wants, first: plain(wants.first), bigger: plain(wants.bigger), shows: list(wants.shows), hides: list(wants.hides) } });
        total += 1;
        if (wrong.length) bad.push({ name, keyboard, where: `${phone}${keyboard ? ", typing" : ""} (${width}×${height})`, wrong });
        if (shots) await page.screenshot({ path: join(shots, `${name}__${width}x${height}${keyboard ? "-typing" : ""}.png`), animations: "disabled", caret: "hide" });
      }
      await context.close();
    }
  };
  await Promise.all(Array.from({ length: PAGES }, work));
  await browser.close();
  bad.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
  for (const { name, where, wrong } of bad) console.log(`${name.padEnd(22)} ${where}: ${wrong.join("; ")}`);
  const passed = names.filter((name) => !bad.some((b) => b.name === name));
  console.log(`States that pass at every size: ${passed.join(", ") || "none"}.`);
  console.log(`${total} checks: ${total - bad.length} pass, ${bad.length} don't (${bad.filter((b) => b.keyboard).length} while typing).`);
  process.exit(bad.length ? 1 : 0);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
