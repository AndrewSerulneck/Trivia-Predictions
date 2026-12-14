import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { TvCsOdometer } from "@/components/venue-screen/crowdSourced/TvCsOdometer";
import { CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

/** A side's name over its score. The Walk-Ins' sits against the right, like their side of every screen. */
export const TvCsSide = ({ team, score, name, size }: { team: TeamId; score: number; name: number; size: number }) => (
  <div className={`flex flex-col gap-1 ${team === "walk_ins" ? "items-end" : "items-start"}`}>
    <p className="flex items-center gap-[14px] font-black" style={{ fontSize: name, color: C.team[team] }}>
      <TeamMark team={team} className="h-9 w-9" />
      {CROWD_SOURCED_TEAMS[team].name}
    </p>
    <TvCsOdometer value={score} size={size} color="#fff" />
  </div>
);
