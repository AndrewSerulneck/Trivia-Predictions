import "server-only";

import { getEmailFromAddress, resend } from "@/lib/email/resend";
import { REPORT_RULES, typedBy } from "@/lib/crowdSourced/safety";
import { fail, openAs, payloadOf, type Result } from "@/lib/crowdSourced/server/service";
import { rpc } from "@/lib/crowdSourced/server/store";
import type { GamePayload } from "@/lib/crowdSourced/live";
import { SUPPORT_EMAIL } from "@/lib/legalInfo";

// Report and block (docs/crowd-sourced-plan.md Phase 12.1, D154). Neither is a move in the game: the engine isn't asked,
// nobody is told, and neither asks where the player is.

interface Details {
  teamName: string | null;
  /** From the game itself. */
  typed: string[];
  /** Only the reporter's phone says so: the game keeps what was typed for one round. */
  seen: string[];
}

type Reported =
  | { outcome: "already" | "limited" | "not_found" }
  | { outcome: "saved"; id: string; name: string; reporter: string; venue_id: string };

const list = (heading: string, texts: readonly string[]): string[] => (texts.length ? ["", heading, ...texts.map((t) => `- ${t}`)] : []);

/** One email to support for each report. The report is saved either way, so a failed one is only logged. */
const tellSupport = async (report: Extract<Reported, { outcome: "saved" }>, gameId: string, details: Details): Promise<void> => {
  try {
    if (!resend) throw new Error("email is not configured");
    const { error } = await resend.emails.send({
      from: getEmailFromAddress(),
      to: SUPPORT_EMAIL,
      subject: "Crowd Sourced: a player was reported",
      text: [
        `Player: ${report.name}`,
        `Reported by: ${report.reporter}`,
        `Venue: ${report.venue_id}`,
        ...(details.teamName ? [`Team name they chose: ${details.teamName}`] : []),
        ...list("They typed:", details.typed),
        ...list("Also typed, according to the reporter's phone:", details.seen),
        "",
        `Report ${report.id}, game ${gameId}`,
      ].join("\n"),
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("[CrowdSourced] report-email-failed", { id: report.id, message: error instanceof Error ? error.message : String(error) });
  }
};

const cleanSeen = (texts: unknown, known: readonly string[]): string[] =>
  Array.isArray(texts)
    ? [...new Set(texts.filter((t): t is string => typeof t === "string").map((t) => t.replace(/\s+/g, " ").trim().slice(0, REPORT_RULES.maxChars)))]
        .filter((t) => t && !known.includes(t))
        .slice(-REPORT_RULES.maxTexts)
    : [];

/** Saved once for each player in each game; a second one says yes and does nothing. */
export const reportPlayer = async (userId: string, gameId: string, seatId: string, texts: unknown): Promise<Result<GamePayload>> => {
  const read = await openAs(gameId, userId);
  if (!read.ok) return read;
  const { game, state } = read;
  const theirs = typedBy(state, game.suggestions, seatId);
  const details: Details = { ...theirs, seen: cleanSeen(texts, theirs.typed) };
  const reported = await rpc<Reported>("crowd_sourced_report", {
    p_game_id: gameId, p_user_id: userId, p_seat_id: seatId, p_details: details, p_max_per_day: REPORT_RULES.perDay,
  });
  if (reported.outcome === "not_found") return fail(404, "not_in_game");
  if (reported.outcome === "limited") return fail(429, "limited");
  if (reported.outcome === "saved") await tellSupport(reported, gameId, details);
  return { ok: true, body: payloadOf(gameId, game, state, game.seatId, { changed: reported.outcome === "saved" }) };
};

/** Hides everything a player types from this one, in every game from now on, or stops hiding it. The other isn't told. */
export const blockPlayer = async (userId: string, gameId: string, seatId: string, block: boolean): Promise<Result<GamePayload>> => {
  const read = await openAs(gameId, userId);
  if (!read.ok) return read;
  const outcome = await rpc<"ok" | "not_found">("crowd_sourced_block", {
    p_game_id: gameId, p_user_id: userId, p_seat_id: seatId, p_block: block,
  });
  if (outcome !== "ok") return fail(404, "not_in_game");
  const after = await openAs(gameId, userId, false);
  return after.ok ? { ok: true, body: payloadOf(gameId, after.game, after.state, after.game.seatId, { changed: true }) } : after;
};
