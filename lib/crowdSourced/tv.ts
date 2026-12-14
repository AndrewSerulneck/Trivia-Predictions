// What the bar's TV shows of Crowd Sourced (docs/crowd-sourced-plan.md Phase 15). Types and words only, shared by the
// server and the TV. A game is `tvView`: the public view, the round's guesses and the MVP, nothing more (D119, TV plan
// D6); a night is its standings, with no ids.
import type { People } from "@/lib/crowdSourced/live";
import type { NightPhase, NightResult } from "@/lib/crowdSourced/nights/shapes";
import { CROWD_SOURCED_RULES as RULES, CROWD_SOURCED_TEAMS, CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import { askedBy, teamOf } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { TvView } from "@/lib/crowdSourced/view";
import { finishWords, nameOf, wordsFor, type GameNow, type Tone, type Words } from "@/lib/crowdSourced/words";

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

/** A spectator, never "you". */
const watching = (tv: CrowdSourcedTvGame): GameNow => ({ view: tv.view, people: tv.people, me: null });

const teamName = (team: TeamId): string => CROWD_SOURCED_TEAMS[team].name;

/**
 * The words on the TV. The phone's own words where they speak to nobody in particular; where a phone speaks to its player
 * ("you Swing", "your team keeps it", "Locked in"), the room is told who is doing what instead.
 */
export const tvWords = (tv: CrowdSourcedTvGame): Words | null => {
  const game = watching(tv);
  const words = wordsFor(game);
  if (!words) return null;
  const { view } = tv;
  const board = view.board;
  const up = board?.activeSeatId ?? null;
  const team = teamOf(view, up);
  const tone: Tone = team ?? "plain";
  const missesLeft = board ? Math.max(0, RULES.missesPerBoard - board.misses) : 0;
  if (view.phase === "turn" && board) {
    const last = missesLeft === 1 ? "Last miss" : "";
    return { ...words, headline: `${nameOf(game, up)} is up`, sub: last, tone };
  }
  if (view.phase === "swing" && board) {
    const stake = board.pot * board.multiplier;
    return { ...words, headline: `${nameOf(game, up)} has one answer for all ${stake}`, sub: "", tone };
  }
  if (view.phase === "closing" && view.closing) {
    const here = view.seats.filter((s) => s.here);
    const done = here.filter((s) => view.closing?.answered.includes(s.id)).length;
    return { ...words, headline: "Everybody answers", sub: `${done} of ${here.length} in`, tone: "accent" };
  }
  if (view.phase === "closing_reveal") return { ...words, headline: "", sub: "", tone: "plain" };
  if (view.phase === "judging" && askedBy(view) === "closing") return { ...words, headline: "Checking…", sub: "", tone: "plain" };
  return words;
};

/** The last screen of a game, as the room sees it. */
export const tvFinish = (tv: CrowdSourcedTvGame): { title: string; sub: string; tone: Tone } => {
  const { title, tone } = finishWords(watching(tv));
  const winners = tv.view.result?.winners ?? [];
  if (winners.length !== 1) return { title, sub: "", tone };
  const [winner] = winners;
  const loser = TEAM_IDS.find((t) => t !== winner) ?? winner;
  return { title, sub: tv.view.result?.reason === "forfeit" ? `The ${teamName(loser)} left` : "", tone };
};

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
