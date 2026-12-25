// The big moments of a game, said over the middle of the phone (docs/crowd-sourced-phone-clarity-plan.md Phases 5 and 6).
// Pure: which one is on now, from what this phone was sent. The words are `wordsFor`'s, so the banner, the line under it
// and a screen reader never say different things. How they move is `withCallout`'s business, in the game's fx/plays.ts.
import type { TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { closingRules, leaning, multiplierWords, stageGroups, wordsFor, type GameNow } from "@/lib/crowdSourced/words";

export type CalloutTone = TeamId | "accent" | "miss";

export interface Callout {
  /** One moment, one key: it slams in once for each. */
  key: string;
  title: string;
  body: string;
  /** The team whose moment it is, or neither's. */
  tone: CalloutTone;
  /**
   * `banner`: slams in and stays while the phase lasts. `panel`: the status row itself, in the team's colour, for as long
   * as the phase lasts. `pop`: slams in, then shrinks into the status row; a phone that hears of it late never shows it.
   */
  form: "banner" | "panel" | "pop";
  /** A `pop`'s whole life. At most `POP_TYPING_MS` for a player who can type. */
  popMs?: number;
  /** When it lands, if something has to be seen first. */
  atMs?: number;
  /** The `data-fx` a `pop` shrinks into, where that isn't the status line. */
  to?: string;
  /** Over the whole screen, not only the middle. Only while nobody can answer. */
  full?: boolean;
  /** Lamps to show in it, because it covers the ones on the strip. */
  misses?: number;
}

export const POP_TYPING_MS = 1_200;

/** The Steal, from the miss that hands it over to its result. */
const stealCallout = (game: GameNow): Callout | null => {
  const { view, me } = game;
  const thief = leaning(view);
  const words = thief && wordsFor(game);
  if (!thief || !words || !view.board) return null;
  const said = { key: view.moment, title: words.headline, body: words.sub };
  if (view.phase === "turn_result") return { ...said, tone: thief, form: "banner", misses: view.board.misses };
  if (view.phase === "swing_result") return { ...said, tone: view.board.paid?.team ?? thief, form: "banner" };
  // While they answer and while it's checked. The team stealing has a box to look at instead.
  return me?.team === thief ? null : { ...said, tone: thief, form: "panel" };
};

/** How long each pop lives, from the approved mockup. A miss's has to end before its 3 s phase does. */
export const POP_MS = { answer: 1_700, tipOff: 1_600, multiplier: 2_000, miss: 2_600 } as const;

/** When the Tip-Off's winner is told: after both answers are out. `ScoreBar`'s line waits as long. */
export const TIP_OFF_SAID_MS = 1_700;

const pop = (game: GameNow, over: Omit<Callout, "key" | "form" | "body"> & { body?: string }): Callout =>
  ({ key: game.view.moment, form: "pop", body: "", ...over });

/** A turn's result: the answer that was found, or the miss. The third miss is the Steal's to say. */
const turnResultCallout = (game: GameNow): Callout | null => {
  const { view } = game;
  const result = view.board?.turnResult;
  const words = result && wordsFor(game);
  if (!result || !words) return null;
  if (result.outcome !== "hit") {
    const late = result.outcome === "timeout";
    // The banner covers the line under it, so it quotes what was said too: with no TV, nothing else shows what was tried.
    // A timeout said nothing, and words that weren't sent aren't quoted.
    const ahead = words.sub.slice(words.sub.lastIndexOf(" · ") + 3);
    return pop(game, { title: late ? "Out of time!" : "Miss!", body: late ? `That’s a miss. ${ahead}` : result.text ? words.sub : ahead, tone: "miss", popMs: POP_MS.miss, misses: view.board?.misses });
  }
  const found = stageGroups(view).find((g) => g.label === result.label);
  return found
    ? pop(game, { title: `${found.label}!`, body: words.headline, tone: "accent", popMs: POP_MS.answer, to: `label-${found.key}` })
    : null;
};

const otherCallout = (game: GameNow): Callout | null => {
  const { view, me } = game;
  const { board, closing, phase } = view;
  if (phase === "turn") return me?.canSubmit && !board?.retry ? pop(game, { title: "Your turn!", tone: "accent", popMs: POP_TYPING_MS }) : null;
  if (phase === "turn_result") return turnResultCallout(game);
  if (phase === "tip_off_reveal") {
    const winner = board?.tipOffResult?.winner;
    const words = winner && wordsFor(game);
    return words ? pop(game, { title: words.headline, tone: winner, popMs: POP_MS.tipOff, atMs: TIP_OFF_SAID_MS }) : null;
  }
  if (phase === "board_intro" && board && board.multiplier > 1) {
    return pop(game, { title: `${multiplierWords(board.multiplier)}!`, tone: "accent", popMs: POP_MS.multiplier });
  }
  if (phase === "closing_intro" && closing?.number === 1 && !closing.tiebreaker) {
    return { key: view.moment, title: "Closing Time!", body: closingRules(), tone: "accent", form: "banner", full: true };
  }
  return null;
};

export const calloutFor = (game: GameNow): Callout | null => (leaning(game.view) ? stealCallout(game) : otherCallout(game));
