// What the lobby screens say, worked out from what the server sent (docs/crowd-sourced-plan.md §11 Phase 6).
import type { GameBroadcast, GamePayload, LobbiesPayload } from "@/lib/crowdSourced/live";
import { cleanVenueId } from "@/lib/crowdSourced/joinReturn";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { teamLabel, type TeamNames } from "@/lib/crowdSourced/teamName";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import { JOIN_QR_URL } from "@/lib/joinQr";

export const CROWD_SOURCED_PATH = "/crowd-sourced";

/** `&v=<bar>` for a QR that names its bar, so a player saved at another bar is moved here first (CR1.1). */
const venueParam = (venueId: string | null | undefined): string => {
  const id = cleanVenueId(venueId);
  return id ? `v=${encodeURIComponent(id)}` : "";
};

/** What a lobby's QR holds. The fixed public address, like the printed join QR, never an environment's. */
export const lobbyJoinUrl = (code: string, venueId?: string | null): string => {
  const v = venueParam(venueId);
  return `${JOIN_QR_URL}${CROWD_SOURCED_PATH}?code=${code}${v ? `&${v}` : ""}`;
};

/** A QR that opens the game's start screen at this bar (the TV's idle slide and "Run it back?"). */
export const crowdSourcedStartUrl = (venueId: string | null | undefined): string => {
  const v = venueParam(venueId);
  return `${JOIN_QR_URL}${CROWD_SOURCED_PATH}${v ? `?${v}` : ""}`;
};

export interface LobbySeat {
  key: string;
  /** Null for an open seat, or a taken one whose name this phone hasn't been told. */
  name: string | null;
  taken: boolean;
  mine: boolean;
  away: boolean;
}

export type SideCta = "Your team" | "Join" | "Switch" | "Full";

export interface LobbySide {
  team: TeamId;
  name: string;
  seats: LobbySeat[];
  count: number;
  here: number;
  cta: SideCta;
  canTap: boolean;
}

const openSeats = (team: TeamId, taken: LobbySeat[]): LobbySeat[] => [
  ...taken,
  ...Array.from({ length: Math.max(0, RULES.teamMax - taken.length) }, (_, i) => ({
    key: `open:${team}:${i}`, name: null, taken: false, mine: false, away: false,
  })),
];

const sideOf = (team: TeamId, names: TeamNames | undefined, taken: LobbySeat[], seated: boolean): LobbySide => {
  const mine = taken.some((s) => s.mine);
  const full = taken.length >= RULES.teamMax;
  return {
    team,
    name: teamLabel(names, team),
    seats: openSeats(team, taken),
    count: taken.length,
    here: taken.filter((s) => !s.away).length,
    cta: mine ? "Your team" : full ? "Full" : seated ? "Switch" : "Join",
    canTap: !mine && !full,
  };
};

/** A lobby this player sits in. */
export const lobbySides = (game: GameBroadcast, mySeatId: string | null): LobbySide[] =>
  TEAM_IDS.map((team) =>
    sideOf(
      team,
      game.view.teamNames,
      game.view.seats
        .filter((seat) => seat.team === team)
        .map((seat) => ({
          key: seat.id,
          name: game.people[seat.id]?.name ?? "Player",
          taken: true,
          mine: seat.id === mySeatId,
          away: !seat.here,
        })),
      mySeatId !== null,
    ),
  );

/**
 * Before sitting down: who is on each side, by name (D133), from the open-games read. A server that sends only counts
 * gets figures without names. A new game (nothing passed) is empty.
 */
export const pickSides = (lobby?: Pick<LobbiesPayload["lobbies"][number], "regulars" | "walkIns" | "seats" | "names">): LobbySide[] =>
  TEAM_IDS.map((team) => {
    const named = lobby?.seats?.filter((seat) => seat.team === team).map((seat) => ({ name: seat.name, away: seat.away }));
    const count = team === "regulars" ? lobby?.regulars ?? 0 : lobby?.walkIns ?? 0;
    const people = named ?? Array.from({ length: count }, () => ({ name: null, away: false }));
    const taken = people.slice(0, RULES.teamMax).map((person, i) => ({
      key: `taken:${team}:${i}`, name: person.name, taken: true, mine: false, away: person.away,
    }));
    return sideOf(team, lobby?.names, taken, false);
  });

export const matchup = (sides: LobbySide[]): string => `${sides[0].count} on ${sides[1].count}`;

export type StartButton =
  | { kind: "waiting"; label: string }
  | { kind: "short"; label: string }
  /** `uneven`: takes one more tap to confirm. */
  | { kind: "ready"; label: string; uneven: boolean };

export const startButton = (game: GamePayload, sides: LobbySide[]): StartButton => {
  const { hostSeatId } = game.view;
  if (!game.me?.isHost) {
    const host = hostSeatId ? game.people[hostSeatId]?.name : undefined;
    return { kind: "waiting", label: `${host ?? "The host"} starts the game` };
  }
  // The server counts only players who are here.
  const [a, b] = sides.map((s) => s.here);
  if (a < RULES.teamMin || b < RULES.teamMin) return { kind: "short", label: "Both teams need a player" };
  return a === b ? { kind: "ready", label: "Start", uneven: false } : { kind: "ready", label: `Start ${a} on ${b}`, uneven: true };
};

export const openGameName = (lobby: LobbiesPayload["lobbies"][number]): string =>
  lobby.host ? `${lobby.host}’s game` : "Open game";

const MESSAGES: Record<string, string> = {
  no_game: "Game not found.",
  gone: "That game is over.",
  over: "That game is over.",
  full: "That team is full.",
  started: "That game already started.",
  in_another_game: "You’re already in a game.",
  already_seated: "You’re already in a game.",
  team_empty: "Both teams need a player.",
  no_boards: "No questions ready yet.",
  limited: "Too many tries. Wait a minute.",
  not_available: "Not available here.",
  wrong_venue: "That game is at another bar.",
  no_profile: "Sign in again.",
  signed_out: "Sign in again.",
  forbidden: "Sign in again.",
  network: "Couldn’t connect. Try again.",
  busy: "Couldn’t connect. Try again.",
  unavailable: "Couldn’t connect. Try again.",
};

export const lobbyMessage = (code: string): string => MESSAGES[code] ?? "Try again.";
