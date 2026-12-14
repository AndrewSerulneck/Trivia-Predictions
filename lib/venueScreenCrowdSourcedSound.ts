// Crowd Sourced's sounds on the bar's TV (docs/crowd-sourced-tv-display-plan.md Phase 6, D10). Pure: which cue a view
// plays, when, and under which one-time key. The TV plays them only when the partner has switched sound on.
import type { TvView } from "@/lib/crowdSourced/view";
import { endPlay, endShot } from "@/lib/venueScreenCrowdSourcedFinale";
import { CARD_DOWN_AT, fitTvPlay, tvPlay } from "@/lib/venueScreenCrowdSourcedRound";

export type TvCsSoundId = "hit" | "miss" | "swing" | "win";

export interface TvCsCue {
  id: TvCsSoundId;
  /** Milliseconds after the moment starts. */
  at: number;
}

export interface TvCsSound {
  /** Claimed once through the display's effects gate, so a poll or a reload never plays it again. */
  key: string;
  /** The play the cues ride on, so a hurried play hurries them too. 0: no play. */
  lengthMs: number;
  cues: TvCsCue[];
}

/** The winner's fanfare lands with the headline. */
export const WIN_CUE_AT = 700;

/** This view's sound, or null when it has none. */
export const tvCsSound = (view: TvView): TvCsSound | null => {
  const board = view.board;
  const result = view.phase === "turn_result" ? board?.turnResult : view.phase === "swing_result" ? board?.swingResult : null;
  if (result) {
    // Only when the TV plays the guess card: the cue lands with it.
    const play = tvPlay(view);
    if (!play) return null;
    return { key: `sound:${view.moment}`, lengthMs: play.lengthMs, cues: [{ id: result.outcome === "hit" ? "hit" : "miss", at: CARD_DOWN_AT }] };
  }
  // One Swing per board, however many tries it takes.
  if (view.phase === "swing" && board) return { key: `sound:swing:${board.number}`, lengthMs: 0, cues: [{ id: "swing", at: 0 }] };
  const end = endShot(view);
  // A forfeit gets no fanfare.
  if (end?.confetti) return { key: "sound:win", lengthMs: endPlay(view)?.lengthMs ?? 0, cues: [{ id: "win", at: WIN_CUE_AT }] };
  return null;
};

/** The cues as they play with `leftMs` of the phase left: hurried with the play, none when the play is skipped. */
export const fitTvCsCues = (sound: TvCsSound, leftMs: number): TvCsCue[] => {
  if (sound.lengthMs === 0) return leftMs > 0 ? sound.cues : [];
  const fitted = fitTvPlay({ lengthMs: sound.lengthMs, steps: sound.cues.map((c) => ({ at: c.at, patch: {} })) }, leftMs);
  return fitted ? sound.cues.map((c, i) => ({ id: c.id, at: fitted.steps[i]?.at ?? c.at })) : [];
};
