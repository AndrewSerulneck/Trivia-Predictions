// What the game night screens say.
import { lobbyMessage } from "@/lib/crowdSourced/lobby";
import type { NightTeamView, NightView } from "@/lib/crowdSourced/nights/live";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

export const clockTime = (ms: number, timeZone?: string): string =>
  new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", ...(timeZone ? { timeZone } : {}) }).format(ms);

/** "1:05", or nothing once it has run out. */
export const countdown = (leftMs: number): string => {
  const s = Math.max(0, Math.ceil(leftMs / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const among = (names: readonly string[]): string =>
  names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export const teamIn = (night: NightView, id: string | null | undefined): NightTeamView | null => night.teams.find((t) => t.id === id) ?? null;

/** The one line at the top. `leftMs`: until the next round, when there is one to wait for. */
export const nightHeadline = (night: NightView, mine: NightTeamView | null, leftMs: number | null): { title: string; sub: string | null } => {
  if (night.phase === "over") {
    const { reason, winners } = night.result ?? { reason: "no_show", winners: [] };
    const names = night.teams.filter((t) => winners.includes(t.id)).map((t) => t.name);
    if (reason === "cancelled") return { title: "Game night was called off", sub: null };
    if (!names.length) return { title: "Not enough teams tonight", sub: null };
    if (mine && winners.includes(mine.id)) return { title: names.length > 1 ? "You tied for first!" : "You won the night!", sub: null };
    return { title: `${among(names)} ${names.length > 1 ? "tied for first" : "won the night"}`, sub: null };
  }
  if (!mine) return { title: "Pick a team", sub: null };
  if (night.phase === "playing") {
    if (!mine.gameId) return { title: mine.owed ? "You’re next" : "That’s all your games", sub: mine.owed ? "You sit this game out." : null };
    return { title: `Playing ${mine.against ?? ""}`.trim(), sub: null };
  }
  if (leftMs === null) return { title: "Waiting for another team", sub: null };
  return { title: `Game ${night.round + 1} in ${countdown(leftMs)}`, sub: null };
};

export type TeamCta = "Your team" | "Join" | "Full" | null;

export const teamCta = (night: NightView, team: NightTeamView, mine: NightTeamView | null): TeamCta => {
  if (night.phase === "over") return null;
  if (mine?.id === team.id) return "Your team";
  // Teams stay together all night.
  if (mine && (mine.games > 0 || mine.gameId)) return null;
  return team.members.length >= RULES.teamMax ? "Full" : "Join";
};

export const canMakeTeam = (night: NightView, mine: NightTeamView | null): boolean =>
  night.canAdd && !(mine && (mine.games > 0 || mine.gameId || mine.members.length === 1));

const MESSAGES: Record<string, string> = {
  no_night: "Game night is over.",
  over: "Game night is over.",
  too_late: "Too late for a new team. Join one.",
  full: "That’s full.",
  no_team: "That team is gone.",
  already_played: "You’re on your team for the night.",
  not_in_night: "Pick a team.",
  blocked: "Keep it clean.",
  taken: "Another team has that name.",
  not_namer: "Only your team’s first player can name it.",
  started: "Too late to rename.",
};

export const nightMessage = (code: string): string => MESSAGES[code] ?? lobbyMessage(code);
