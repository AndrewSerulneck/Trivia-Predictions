import type { NightTeamView, NightView } from "@/lib/crowdSourced/nights/live";
import { teamCta } from "@/lib/crowdSourced/nights/words";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;
const ROW = "flex min-h-[64px] w-full items-center justify-between gap-3 !px-4 !py-2 text-left";

const people = (team: NightTeamView, myId: string | null): string =>
  team.members.map((m) => `${m.id === myId ? "You" : m.name}${m.here ? "" : " (away)"}`).join(", ") || "Nobody here";

/** Every team, in order of place once there are points. A row is a button while this player may join it. */
export const NightTeams = ({
  night,
  mine,
  myId,
  busy,
  onJoin,
}: {
  night: NightView;
  mine: NightTeamView | null;
  myId: string | null;
  busy: boolean;
  onJoin: (team: string) => void;
}) => {
  const scored = night.teams.some((t) => t.games > 0);
  const teams = scored ? [...night.teams].sort((a, b) => a.place - b.place) : night.teams;
  return (
    <ul className="flex shrink-0 flex-col gap-2">
      {teams.map((team) => {
        const cta = teamCta(night, team, mine);
        const won = night.result?.winners.includes(team.id) ?? false;
        const body = (
          <>
            <span className="flex min-w-0 flex-col">
              <span className={`truncate text-[17px] font-black ${won ? THEME.accent : ""}`}>{scored ? `${team.place}. ${team.name}` : team.name}</span>
              <span className={`truncate text-[14px] font-bold ${THEME.sub}`}>{people(team, myId)}</span>
              {team.against && night.phase === "playing" ? <span className={`truncate text-[14px] font-bold ${THEME.warm}`}>Playing {team.against}</span> : null}
            </span>
            <span className="flex shrink-0 flex-col items-end">
              {scored ? <span className="text-[20px] font-black tabular-nums">{team.total}</span> : null}
              {cta && !(scored && cta !== "Join") ? (
                <span className={`text-[15px] font-black ${cta === "Full" ? THEME.sub : THEME.accent}`}>{cta}</span>
              ) : null}
            </span>
          </>
        );
        const label = `${team.name}, ${team.members.length} of ${RULES.teamMax}`;
        return (
          <li key={team.id}>
            {cta === "Join" ? (
              <button type="button" disabled={busy} aria-label={`Join ${label}`} onClick={() => onJoin(team.id)} className={`tp-player-hit-target tp-player-pressable ${ROW} ${THEME.card}`}>
                {body}
              </button>
            ) : (
              <div className={`${ROW} ${THEME.card} ${mine?.id === team.id ? THEME.cardMine : ""}`}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
