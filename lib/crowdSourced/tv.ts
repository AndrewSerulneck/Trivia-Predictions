// What the bar's TV shows of Crowd Sourced (docs/crowd-sourced-plan.md Phase 15). Types and poll pace, shared by the
// server and the TV. A game is `tvView`: the public view, the round's guesses and the MVP, nothing more (D119, TV plan
// D6); a night is its standings, with no ids.
import type { People } from "@/lib/crowdSourced/live";
import type { NightPhase, NightResult } from "@/lib/crowdSourced/nights/shapes";
import { CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import type { TvView } from "@/lib/crowdSourced/view";

export interface CrowdSourcedTvGame {
  kind: "game";
  /** Keys the TV's moments; never used to reach the game. */
  gameId: string;
  /** The private channel that brings each change of this game (TV display plan D3). Listen only. */
  channel: string;
  /** While the game is a lobby, its join code for the TV's QR (D1); null once it has started. */
  joinCode: string | null;
  view: TvView;
  people: People;
  serverNowMs: number;
}

export interface CrowdSourcedTvNightTeam {
  name: string;
  place: number;
  total: number;
  games: number;
  owed: number;
  /** Who is playing for it tonight. */
  players: string[];
  /** The team it is playing now. */
  against: string | null;
}

export interface CrowdSourcedTvNight {
  kind: "night";
  nightId: string;
  phase: NightPhase;
  startsAt: number;
  deadlineAt: number | null;
  round: number;
  teams: CrowdSourcedTvNightTeam[];
  result: { reason: NightResult["reason"]; winners: string[] } | null;
  serverNowMs: number;
}

export type CrowdSourcedTv = CrowdSourcedTvGame | CrowdSourcedTvNight;

/**
 * A game night that has started and isn't over: it keeps the TV, even from a game scheduled after it (D140). Not a pick-up
 * game, a lobby, a night still waiting for its second team, or its standings once it's over. Where it ranks lives only in
 * `selectVenueScreenState`.
 */
export const nightInPlay = (tv: CrowdSourcedTv | null | undefined): CrowdSourcedTvNight | null =>
  tv?.kind === "night" && (tv.phase === "playing" || tv.phase === "break") ? tv : null;

/** How often the TV asks again while this is on it. `listening`: the game's channel is up, so a poll is a safety net. */
export const tvPollMs = (tv: CrowdSourcedTv, listening = false): number => {
  if (tv.kind === "night") return TV.slowPollMs;
  if (listening) return TV.channelPollMs;
  const { phase } = tv.view;
  return phase === "complete" || phase === "halftime" ? TV.slowPollMs : TV.pollMs;
};

/** What the screen is on: a question, halftime, the result, or a night's round. Never a turn or the clock. */
export const tvScreenKey = (tv: CrowdSourcedTv): string => {
  if (tv.kind === "night") return `csn:${tv.nightId}:${tv.phase}:${tv.round}`;
  const { phase, board, closing } = tv.view;
  const on = phase === "halftime" || phase === "complete" ? phase : closing ? `c${closing.number}` : `b${board?.number ?? 0}`;
  return `cs:${tv.gameId}:${on}`;
};
