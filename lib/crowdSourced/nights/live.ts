// What a phone is told about a game night. Types only, shared by the server and the phones. No questions or answers here.
import type { NightPhase, NightResult } from "@/lib/crowdSourced/nights/shapes";

export const NIGHT_EVENT = "night";

export interface NightTeamView {
  id: string;
  /** Its chosen name, else its name from the list (D144). */
  name: string;
  /** It has chosen one. */
  named: boolean;
  /** The member who may name it, while it can be: until its first game starts. */
  namer: string | null;
  members: { id: string; name: string; here: boolean }[];
  /** 1 is first. */
  place: number;
  total: number;
  /** Games that count so far, and how many are still to come. */
  games: number;
  owed: number;
  /** The game it is in right now, and against whom. */
  gameId: string | null;
  against: string | null;
  /** That game counts only for the other team. */
  extra: boolean;
}

/** The same for everyone, so it can be broadcast. */
export interface NightView {
  id: string;
  version: number;
  phase: NightPhase;
  startsAt: number;
  deadlineAt: number | null;
  round: number;
  teams: NightTeamView[];
  result: Pick<NightResult, "reason" | "winners"> | null;
  /** A new team can still be made. */
  canAdd: boolean;
}

export interface NightBroadcast {
  night: NightView;
  serverNowMs: number;
}

/** Every answer about nights. `night` is null when none is open at this bar. */
export interface NightPayload {
  ok: true;
  night: NightView | null;
  /** The next one, while none is open, if it is today or tonight. */
  next: { startsAt: number; timezone: string } | null;
  me: { memberId: string; team: string } | null;
  channel: string | null;
  serverNowMs: number;
}
