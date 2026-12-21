// A game night (docs/crowd-sourced-plan.md §9). The state holds random member ids and no person: who they are is in
// crowd_sourced_night_members, so deleting an account never edits a night.

export type NightPhase = "waiting" | "playing" | "break" | "over";

export interface NightTeam {
  id: string;
  /** Index into the list in names.ts: its name until it chooses one. */
  name: number;
  /** The name its first member chose (D144). Absent in a night stored before names: read as null. */
  chosen?: string | null;
  /** The member who may name it, until its first game starts. Null once the night is over: who typed it isn't kept. */
  namer?: string | null;
  /** Games this team is to play: three, or fewer for one that came late. */
  target: number;
  /** Rounds it was here for and sat out. */
  byes: number;
  /** The last round it sat out. 0: none. */
  outRound: number;
}

export interface NightMember {
  id: string;
  team: string;
  left: boolean;
  /** Had a seat in one of this night's games: their team is settled. */
  played: boolean;
}

export interface NightGameResult {
  /** `abandoned`: both teams had gone. */
  reason: "played" | "forfeit" | "abandoned";
  /** In the order of `NightGame.teams`. */
  scores: [number, number];
  closing: [number, number];
  /** The team that stayed, in a forfeit. */
  stayed: string | null;
}

export interface NightGame {
  id: string;
  round: number;
  /** Regulars, then Walk-Ins. */
  teams: [string, string];
  /** The team this game is an extra one for: it counts only for the other. */
  extraFor: string | null;
  result: NightGameResult | null;
}

export interface NightStanding {
  team: string;
  /** 1 is first. Teams level on everything share a place. */
  place: number;
  total: number;
  /** Points from Closing Time, which settle a tie. */
  closing: number;
  /** Games that count for this team. */
  games: number;
  /** Of those, the ones played to the end. */
  finished: number;
  /** Of those, the forfeits it didn't stay for. Not one both teams left. Absent in a night ended before CR2.5: read as 0. */
  walkedOut?: number;
}

export interface NightResult {
  /** `cancelled`: the partner took it off the calendar. `no_show`: there were never two teams. */
  reason: "played" | "cancelled" | "no_show";
  /** More than one only when level on points and on Closing Time. Empty when no game was played. */
  winners: string[];
  standings: NightStanding[];
  rounds: number;
}

export interface NightState {
  schema: 1;
  version: number;
  seed: number;
  phase: NightPhase;
  startsAt: number;
  /**
   * The end of the calendar's block (D139). It stops nothing: a night plays until it's done (D138). The Prize sweep looks at
   * a night still open `overdueMinutes` after it.
   */
  endsAt: number;
  phaseStartedAt: number;
  /** When the next round starts, while there is something to wait for. */
  deadlineAt: number | null;
  /** Since when there have been two teams to play, between rounds. */
  readyAt: number | null;
  /** Rounds started. */
  round: number;
  /** In a break: since when a team owed a game has been missing, from the first request that saw it. Absent in a night opened before CR2.3. */
  missingSince?: number | null;
  /** The round that waits for a team whose phones have just gone quiet, and until when. One a round. Absent: none. */
  hold?: { round: number; until: number } | null;
  teams: NightTeam[];
  members: NightMember[];
  games: NightGame[];
  result: NightResult | null;
}
