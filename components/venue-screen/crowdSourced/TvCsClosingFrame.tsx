import type { ReactNode } from "react";
import { TvCsSide } from "@/components/venue-screen/crowdSourced/TvCsSide";
import type { PublicView } from "@/lib/crowdSourced/view";
import type { TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, withAlpha } from "@/lib/venueScreenBrand";
import { teamNameOf } from "@/lib/crowdSourced/words";

/** A question this long takes the smaller type, so two lines stay clear of the scores and what's under them. */
const LONG_QUESTION = 45;

/** The neon lettering of the "Closing Time" sign. */
export const neonStyle = (size: number) => ({
  fontSize: size,
  lineHeight: 1,
  color: C.cream,
  textShadow: `0 0 12px ${C.neon[0]}, 0 0 40px ${C.neon[1]}, 0 0 90px ${withAlpha(C.neon[2], 0.9)}`,
});

/** A Closing Time question: the sign small on top, both scores in the corners, the question under them. */
export const TvCsClosingFrame = ({
  closing, names, scores, hideQuestion = false, children,
}: {
  closing: NonNullable<PublicView["closing"]>;
  names: PublicView["teamNames"];
  scores: Record<TeamId, number>;
  hideQuestion?: boolean;
  children: ReactNode;
}) => (
  <>
    <div className="absolute inset-x-0 flex flex-col items-center gap-2" style={{ top: 40 }}>
      <p className="font-black" style={neonStyle(64)}>Closing Time</p>
      <p className="font-extrabold" style={{ fontSize: 32, color: C.muted }}>
        {closing.tiebreaker ? "Tiebreaker" : `${closing.number} of ${closing.of}`}
      </p>
    </div>
    <div className="absolute" style={{ left: 70, top: 40 }}>
      <TvCsSide team="regulars" label={teamNameOf({ teamNames: names }, "regulars")} score={scores.regulars} name={40} size={88} />
    </div>
    <div className="absolute" style={{ right: 70, top: 40 }}>
      <TvCsSide team="walk_ins" label={teamNameOf({ teamNames: names }, "walk_ins")} score={scores.walk_ins} name={40} size={88} />
    </div>
    <h2
      className="absolute line-clamp-2 text-balance text-center font-black text-white"
      style={{
        left: 120, right: 120, top: 200, lineHeight: 1.1,
        fontSize: closing.question.length > LONG_QUESTION ? 60 : 76,
        visibility: hideQuestion ? "hidden" : "visible",
      }}
    >
      {closing.question}
    </h2>
    {children}
  </>
);
