// What plays when something happens (docs/crowd-sourced-plan.md Phase 8). Pure: from what was on screen, what is now and
// the moments just heard, to one Play: when the crowd moves, when words come in, what sounds and what buzzes. Every play
// ends before the phase does, so nothing is still moving when the next answer is asked for.
import { NO_BEATS, type Beats } from "@/components/crowd-sourced/fx/crowd";
import { ACCENT_FILL, TEAM_FILL } from "@/components/crowd-sourced/fx/draw";
import { seedOf, type Crowd, type Scene } from "@/components/crowd-sourced/fx/layout";
import type { SoundCue } from "@/components/crowd-sourced/fx/sound";
import type { Confetti } from "@/components/crowd-sourced/fx/stage";
import type { HapticPattern } from "@/lib/haptics";
import { calloutFor, POP_TYPING_MS, TIP_OFF_SAID_MS } from "@/lib/crowdSourced/callouts";
import { otherSide } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView } from "@/lib/crowdSourced/view";
import { leaning, stageGroups, wordsFor, type GameNow } from "@/lib/crowdSourced/words";

/** How words come in. With Reduce Motion they all fade. */
export type DomEffect = "rise" | "fade" | "left" | "right" | "pop" | "bump" | "slam" | "land" | "nudge" | "settle";

export type DomCue =
  | { kind: "enter"; target: string; effect: DomEffect; at: number; over: number }
  /** Counts up to the number on screen. */
  | { kind: "count"; target: string; from: number; to: number; at: number; over: number }
  /** The pot goes to the team that won it. */
  | { kind: "fly"; target: string; from: string; to: string; at: number; over: number }
  /** Lands, stays `over` in all, and shrinks into `to`. */
  | { kind: "pop"; target: string; to: string; at: number; over: number };

export type PlayName =
  | "takeover" | "question" | "your_turn" | "tip_off_reveal" | "hit" | "clear" | "miss" | "third_miss" | "swing" | "swing_waiting" | "callout"
  | "swing_hit" | "swing_miss" | "reveal" | "halftime" | "lights_down" | "next_question" | "closing_reveal" | "win" | "lose" | "tie";

export interface Play {
  name: PlayName;
  lengthMs: number;
  beats: Beats;
  dom: DomCue[];
  sounds: SoundCue[];
  haptic: HapticPattern | null;
  confetti: Confetti | null;
}

/** A play never runs closer than this to the end of its phase. */
export const PLAY_MARGIN_MS = 250;
/** With less time than this left there's no point in starting. */
export const PLAY_LEAST_MS = 450;

/** The two sides meet, then part on the first question, which plays behind them. */
export const TAKEOVER = { meet: 420, part: 1_500, gone: 1_950, whole: 3_000 } as const;

export { TIP_OFF_SAID_MS };

const enter = (target: string, effect: DomEffect, at: number, over = 260): DomCue => ({ kind: "enter", target, effect, at, over });
const sound = (id: SoundCue["id"], at: number, level = 0, over = 0): SoundCue => ({ id, at, level, over });

const questionOf = (view: PublicView): string => {
  const { board, closing } = view;
  return closing ? `closing:${closing.number}:${closing.question}` : board ? `board:${board.number}:${board.question}` : "none";
};

const crowdOf = (game: GameNow): Crowd => {
  const { phase, result } = game.view;
  if (phase === "halftime") return "mingle";
  if (phase !== "complete") return "home";
  const winners = result?.winners ?? [];
  return winners.length === 1 ? winners[0] : "split";
};

/** The stage as the game now stands. */
export const sceneOf = (game: GameNow): Scene => {
  const id = questionOf(game.view);
  return {
    id,
    seed: seedOf(id),
    crowd: crowdOf(game),
    groups: wordsFor(game) ? stageGroups(game.view).map(({ key, points }) => ({ key, points })) : [],
    lean: leaning(game.view),
  };
};

/** The groups that weren't on the stage before. */
const newGroups = (prev: PublicView | null, game: GameNow): { key: string; points: number }[] => {
  const before = new Set(prev && questionOf(prev) === questionOf(game.view) ? stageGroups(prev).map((g) => g.key) : []);
  return sceneOf(game).groups.filter((g) => !before.has(g.key));
};

interface Joining {
  beats: Beats["joins"];
  dom: DomCue[];
  sounds: SoundCue[];
  end: number;
}

/** Groups run onto the stage, `step` apart; each answer's name comes up as it sets off, and its number counts as they arrive. */
const joining = (groups: { key: string; points: number }[], at: number, step: number, over: number): Joining => {
  const out: Joining = { beats: {}, dom: [], sounds: [], end: at };
  groups.forEach((g, i) => {
    const start = Math.round(at + i * step);
    out.beats[g.key] = { at: start, over };
    out.dom.push(enter(`label-${g.key}`, "rise", start), { kind: "count", target: `count-${g.key}`, from: 0, to: g.points, at: start, over });
    out.sounds.push(sound("join", start, g.points, over));
    out.end = start + over;
  });
  return out;
};

/** The pot has just been paid: it flies to the score, which counts up as it lands. */
const potPaid = (prev: PublicView | null, view: PublicView, at: number, from = "pot"): { dom: DomCue[]; sounds: SoundCue[]; end: number } => {
  const { board } = view;
  const paid = board?.paid;
  if (!paid || paid.points === 0) return { dom: [], sounds: [], end: at };
  return {
    dom: [{ kind: "fly", target: "pot-chip", from, to: `score-${paid.team}`, at, over: 800 }, ...scored(prev, view, at + 720)],
    sounds: [sound("pot", at, 0, 720)],
    end: at + 1_320,
  };
};

/** Scores that changed count up, with a bump. */
const scored = (prev: PublicView | null, view: PublicView, at: number): DomCue[] =>
  TEAM_IDS.filter((team) => prev && prev.scores[team] !== view.scores[team]).flatMap((team): DomCue[] => [
    { kind: "count", target: `score-${team}`, from: prev?.scores[team] ?? 0, to: view.scores[team], at, over: 500 },
    enter(`score-${team}`, "bump", at, 450),
  ]);

const buzzFor = (game: GameNow, team: TeamId, good: boolean): HapticPattern | null =>
  game.me?.team !== team ? null : good ? "success" : "warning";

const play = (name: PlayName, lengthMs: number, rest: Partial<Omit<Play, "name" | "lengthMs" | "beats">> & { beats?: Partial<Beats> } = {}): Play => ({
  dom: [], sounds: [], haptic: null, confetti: null, ...rest, name, lengthMs, beats: { ...NO_BEATS, ...rest.beats },
});

const introPlay = (prev: PublicView | null, game: GameNow): Play => {
  const first = game.view.board?.number === 1 && (prev === null || prev.phase === "lobby");
  const at = first ? TAKEOVER.part : 0;
  return play(first ? "takeover" : "question", first ? TAKEOVER.whole : 1_500, {
    beats: { move: { at, over: 1_000 }, enter: first, hop: { at: at + 950, over: 550 } },
    dom: [enter("question", "rise", at + 250, 350), enter("headline", "rise", at + 750)],
    sounds: [...(first ? [sound("takeover", 0)] : []), sound("question", at + 250)],
    haptic: first ? "commit" : null,
  });
};

const tipOffPlay = (prev: PublicView | null, game: GameNow): Play => {
  const groups = newGroups(prev, game);
  const join = joining(groups, 850, 0, 1_200);
  const { board } = game.view;
  const winner = board?.tipOffResult?.winner ?? null;
  const said = groups.length ? TIP_OFF_SAID_MS : 1_300;
  return play("tip_off_reveal", groups.length ? 2_750 : 1_900, {
    beats: groups.length
      ? { joins: join.beats, cheer: { who: "latest", at: join.end, over: 650 } }
      : { shrug: { at: 850, over: 950 } },
    dom: [
      enter("card-0", "left", 0, 350), enter("card-1", "right", 0, 350),
      enter("card-answer", "pop", 480, 320), enter("card-result", "fade", 800),
      // Who won isn't given away before the two answers are out.
      enter("pot-line", "fade", said - 300), ...(winner ? [enter("card-won", "fade", said)] : []),
      // With a winner there's a pop over the line, so it only has to stay out of sight until then.
      enter("headline", winner ? "fade" : "rise", said),
    ],
    sounds: [sound("cards", 0), sound("question", 480), ...(groups.length ? join.sounds : [sound("miss", 850)])],
    haptic: winner ? buzzFor(game, winner, true) : null,
  });
};

const turnPlay = (prev: PublicView | null, game: GameNow): Play | null => {
  const result = game.view.board?.turnResult;
  if (!result) return null;
  const groups = newGroups(prev, game);
  if (result.outcome !== "hit") {
    const third = leaning(game.view) !== null;
    return play(third ? "third_miss" : "miss", third ? 1_900 : 1_200, {
      beats: { shrug: { at: 120, over: 1_000 }, lean: third ? { at: 1_150, over: 650 } : null },
      // The banner says it.
      dom: [],
      sounds: [sound("miss", 0), ...(third ? [sound("tilt", 1_150)] : [])],
      haptic: buzzFor(game, result.team, false),
    });
  }
  const join = joining(groups, 100, 0, 1_100);
  // The pop covers the pot, so the points set off from above it.
  const pot = potPaid(prev, game.view, 1_250, "callout-top");
  return play(result.cleared ? "clear" : "hit", Math.max(2_000, pot.end), {
    beats: { joins: join.beats, cheer: { who: result.cleared ? "all" : "latest", at: join.end, over: 750 } },
    dom: [...join.dom, ...pot.dom],
    sounds: [...join.sounds, ...pot.sounds],
    haptic: buzzFor(game, result.team, true),
  });
};

const swingPlay = (prev: PublicView | null, game: GameNow): Play | null => {
  const { view } = game;
  const result = view.board?.swingResult;
  if (!result) return null;
  const hit = result.outcome === "hit";
  const join = joining(newGroups(prev, game), 100, 0, 1_200);
  // The banner covers the pot, so they set off from the top of it, clear of its words, once those have been read.
  const pot = potPaid(prev, view, hit ? 1_500 : 1_300, "callout-top");
  return play(hit ? "swing_hit" : "swing_miss", Math.max(2_200, pot.end), {
    beats: hit
      ? { joins: join.beats, cheer: { who: "all", at: join.end, over: 900 } }
      : { shrug: { at: 120, over: 1_000 } },
    dom: [...join.dom, ...pot.dom],
    sounds: [...(hit ? join.sounds : [sound("miss", 0)]), ...pot.sounds],
    haptic: buzzFor(game, hit ? result.team : otherSide(result.team), true),
  });
};

/** Least popular first: that is the order they come in (`stageGroups`). */
const revealPlay = (prev: PublicView | null, game: GameNow): Play => {
  const groups = newGroups(prev, game);
  const join = joining(groups, 350, Math.min(800, 3_700 / Math.max(1, groups.length)), 900);
  const paid = game.view.board?.paid;
  return play("reveal", join.end + 600, {
    beats: { joins: join.beats, cheer: groups.length ? { who: "latest", at: join.end, over: 600 } : null, lean: { at: 0, over: 500 } },
    dom: [enter("headline", "rise", 0), ...join.dom],
    sounds: join.sounds,
    haptic: paid && paid.points > 0 ? buzzFor(game, paid.team, true) : null,
  });
};

const closingIntroPlay = (game: GameNow): Play => {
  const first = game.view.closing?.number === 1;
  return play(first ? "lights_down" : "next_question", first ? 1_600 : 1_300, {
    beats: { move: { at: 0, over: 900 }, lean: { at: 0, over: 500 } },
    dom: [enter("question", "rise", first ? 500 : 250, 350), enter("headline", "rise", first ? 800 : 500)],
    sounds: [...(first ? [sound("lights", 0)] : []), sound("question", first ? 500 : 250)],
    haptic: first ? "commit" : null,
  });
};

const closingRevealPlay = (prev: PublicView | null, game: GameNow): Play => {
  const groups = newGroups(prev, game);
  const join = joining(groups, 150, Math.min(400, 2_000 / Math.max(1, groups.length)), 700);
  const cards = join.end - 300;
  return play("closing_reveal", cards + 1_500, {
    beats: { joins: join.beats, cheer: { who: "all", at: join.end, over: 900 } },
    dom: [
      enter("headline", "rise", 0), ...join.dom,
      enter("card-0", "left", cards, 350), enter("card-1", "right", cards, 350), enter("card-won", "fade", cards + 350), ...scored(prev, game.view, cards + 500),
    ],
    sounds: [...join.sounds, sound("cards", cards), ...(groups.length ? [sound("pot", cards + 400, 0, 500)] : [])],
  });
};

const finishPlay = (game: GameNow): Play => {
  const winners = game.view.result?.winners ?? [];
  const tie = winners.length !== 1;
  const won = tie || winners[0] === game.me?.team;
  const colors = tie ? [TEAM_FILL.regulars, TEAM_FILL.walk_ins, ACCENT_FILL] : [TEAM_FILL[winners[0]], "#FFF1C9", ACCENT_FILL];
  return play(tie ? "tie" : won ? "win" : "lose", won ? 4_200 : 2_000, {
    beats: { move: { at: 100, over: 1_400 }, cheer: won ? { who: "all", at: 1_400, over: 2_600 } : null, lean: { at: 0, over: 400 } },
    dom: [enter("title", "pop", 200, 420), enter("totals", "rise", 600, 300)],
    sounds: [sound(tie ? "tie" : won ? "win" : "lose", 200)],
    haptic: won ? "success" : null,
    confetti: won ? { at: 900, colors } : null,
  });
};

/** While an answer is awaited nothing moves over it: a buzz and a sound for whoever is up, no more. */
const yourTurn = (game: GameNow): Play | null =>
  game.me?.canSubmit
    ? play(game.view.phase === "swing" ? "swing" : "your_turn", 300, { sounds: [sound("turn", 0)], haptic: "commit" })
    : null;

/** The team waiting has no box, so their panel may settle where the banner was. Not after a retry: it was there already. */
const swingWaiting = (prev: PublicView | null, game: GameNow): Play | null =>
  prev?.phase === "turn_result" && calloutFor(game)?.form === "panel" ? play("swing_waiting", 300, { dom: [enter("panel", "settle", 0, 300)] }) : null;

/** The banner that goes with whatever else plays. */
const withCallout = (whole: Play | null, game: GameNow): Play | null => {
  const callout = calloutFor(game);
  if (!callout || callout.form === "panel") return whole;
  const popMs = callout.form === "pop" ? callout.popMs ?? POP_TYPING_MS : 0;
  const at = callout.atMs ?? 0;
  const lands = popMs ? [{ kind: "pop", target: "callout", to: callout.to ?? "headline", at, over: popMs } as const] : [enter("callout", "slam", at, 320)];
  // Nothing shakes a question that somebody is about to answer.
  const nudge = game.me?.canSubmit ? [] : [enter("question", "nudge", at + 200, 260)];
  const { lengthMs, dom, ...rest } = whole ?? play("callout", 0);
  return {
    ...rest,
    lengthMs: Math.max(lengthMs, at + popMs, at + 820),
    dom: [...lands, enter("callout-title", "land", at + 120, 420), ...nudge, ...(callout.misses ? [enter("callout-miss", "land", at + 400, 420)] : []), ...dom],
  };
};

const playNow = (prev: PublicView | null, game: GameNow): Play | null => {
  switch (game.view.phase) {
    case "board_intro":
      return introPlay(prev, game);
    case "tip_off_reveal":
      return tipOffPlay(prev, game);
    case "turn_result":
      return turnPlay(prev, game);
    case "swing_result":
      return swingPlay(prev, game);
    case "board_reveal":
      return revealPlay(prev, game);
    case "halftime":
      return play("halftime", 1_500, {
        beats: { move: { at: 0, over: 1_400 } },
        dom: [enter("title", "pop", 0, 380), enter("totals", "rise", 300, 300)],
        sounds: [sound("question", 0)],
      });
    case "closing_intro":
      return closingIntroPlay(game);
    case "closing_reveal":
      return closingRevealPlay(prev, game);
    case "complete":
      return finishPlay(game);
    case "tip_off":
    case "turn":
    case "swing":
    case "closing":
      return yourTurn(game) ?? swingWaiting(prev, game);
    default:
      return null;
  }
};

/** Null when the phone has nothing to play: it heard of this late, or it already played it. */
export const playFor = (prev: PublicView | null, game: GameNow, moments: readonly string[]): Play | null =>
  moments.includes(game.view.moment) ? withCallout(playNow(prev, game), game) : null;

/** The player who was up has left and this one is up instead, in the middle of the same moment. */
const tookOver = (prev: PublicView | null, { view, me }: GameNow): boolean => {
  // In Closing Time everybody answers, so nobody takes over.
  if (!prev || !me?.canSubmit || view.phase === "closing" || prev.phase !== view.phase || prev.moment !== view.moment) return false;
  const was = view.phase === "tip_off" ? prev.board?.openers[me.team] : prev.board?.activeSeatId;
  return Boolean(was) && was !== me.seatId;
};

/**
 * "Your turn!" for a player who takes over (CR1.2, F6). The moment is an old one by then, so `playFor` has nothing for it.
 * Once: in the next view of the same turn this player was already up.
 */
export const handedOver = (prev: PublicView | null, game: GameNow): Play | null =>
  tookOver(prev, game) ? withCallout(yourTurn(game), game) : null;

const scaled = <T extends { at: number; over: number }>(x: T, by: number): T => ({ ...x, at: x.at * by, over: x.over * by });
const scaledOrNull = <T extends { at: number; over: number }>(x: T | null, by: number): T | null => (x ? scaled(x, by) : null);

/** How much to shorten a play so that it ends before its phase does. 1: not at all. Null: there is no time left for it. */
export const rateFor = (lengthMs: number, leftMs: number): number | null => {
  const room = leftMs - PLAY_MARGIN_MS;
  if (lengthMs <= room) return 1;
  return room < PLAY_LEAST_MS ? null : room / lengthMs;
};

/** The same play, at that rate. */
export const fitPlay = (whole: Play, leftMs: number): Play | null => {
  const by = rateFor(whole.lengthMs, leftMs);
  if (by === null || by === 1) return by && whole;
  const { joins, move, shrug, cheer, hop, lean } = whole.beats;
  return {
    ...whole,
    lengthMs: whole.lengthMs * by,
    beats: {
      ...whole.beats,
      joins: Object.fromEntries(Object.entries(joins).map(([key, span]) => [key, scaled(span, by)])),
      move: scaledOrNull(move, by), shrug: scaledOrNull(shrug, by), cheer: scaledOrNull(cheer, by),
      hop: scaledOrNull(hop, by), lean: scaledOrNull(lean, by),
    },
    dom: whole.dom.map((cue) => scaled(cue, by)),
    sounds: whole.sounds.map((cue) => scaled(cue, by)),
    confetti: whole.confetti ? { ...whole.confetti, at: whole.confetti.at * by } : null,
  };
};
