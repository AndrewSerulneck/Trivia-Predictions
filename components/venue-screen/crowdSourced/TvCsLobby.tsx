"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { TvCsHowTo } from "@/components/venue-screen/crowdSourced/TvCsHowTo";
import { useFxTier } from "@/components/venue-screen/fx/useFx";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import { lobbyJoinUrl } from "@/lib/crowdSourced/lobby";
import { CROWD_SOURCED_RULES as RULES, CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";

/** The join QR's plate: the modules plus a quiet zone, in design pixels. */
const PLATE = 430;
const QUIET = 24;

const Team = ({ tv, team, animate }: { tv: CrowdSourcedTvGame; team: TeamId; animate: boolean }) => {
  const color = C.team[team];
  const seats = tv.view.seats.filter((s) => s.team === team && !s.left);
  return (
    <div>
      <h3 className="mb-[14px] flex items-center gap-[14px] font-black" style={{ fontSize: 52, color }}>
        <TeamMark team={team} className="h-[42px] w-[42px]" />
        {CROWD_SOURCED_TEAMS[team].name}
      </h3>
      <ul className="flex flex-col gap-3" data-team={team}>
        <AnimatePresence initial={false} mode="popLayout">
          {seats.map((seat) => (
            <motion.li
              key={seat.id}
              // Switching sides slides the name across.
              layoutId={animate ? seat.id : undefined}
              initial={animate ? { y: -80, scale: 1.1, opacity: 0 } : false}
              animate={{ y: 0, scale: 1, opacity: seat.here ? 1 : 0.5 }}
              transition={{ duration: 0.55, ease: SCREEN_EASE }}
              data-seat={seat.id}
              className="flex items-center truncate rounded-[18px] border-[3px] px-[22px] font-black text-white"
              style={{ height: 68, fontSize: 40, borderColor: color, background: withAlpha(color, 0.16) }}
            >
              <span className="truncate">{tv.people[seat.id]?.name || "Player"}</span>
            </motion.li>
          ))}
        </AnimatePresence>
        {Array.from({ length: Math.max(0, RULES.teamMax - seats.length) }, (_, i) => (
          <li key={`open:${i}`} aria-hidden="true" className="rounded-[18px] border-[3px] border-dashed" style={{ height: 68, borderColor: "rgba(255,248,231,0.16)" }} />
        ))}
      </ul>
    </div>
  );
};

/** The lobby on the bar's TV: the teams forming, the join code and QR (TV plan D1), and how to play (D9). */
export const TvCsLobby = ({ tv }: { tv: CrowdSourcedTvGame }) => {
  const animate = useFxTier() !== "off";
  const ready = TEAM_IDS.every((team) => tv.view.seats.some((s) => s.team === team && !s.left));
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-lobby">
      <TvDesignFrame>
        <h2 className="absolute font-black" style={{ left: 70, top: 60, fontSize: 110, lineHeight: 1, letterSpacing: "-0.02em" }}>
          Crowd Sourced
        </h2>
        <LayoutGroup>
          <div className="absolute grid grid-cols-2 gap-10" style={{ left: 70, top: 230, width: 1120 }}>
            {TEAM_IDS.map((team) => (
              <Team key={team} tv={tv} team={team} animate={animate} />
            ))}
          </div>
        </LayoutGroup>
        <p className="absolute text-center" style={{ left: 70, width: 1120, top: 735 }}>
          <span
            data-ready={ready || undefined}
            className="inline-block rounded-full border-[3px] px-[34px] py-1 font-black transition-colors duration-300"
            style={{
              fontSize: 36,
              background: ready ? C.lime : "transparent",
              borderColor: ready ? C.lime : "rgba(255,248,231,0.2)",
              color: ready ? C.limeInk : "#8f7d89",
              boxShadow: ready ? `0 0 40px ${withAlpha(C.lime, 0.5)}` : undefined,
            }}
          >
            Ready
          </span>
        </p>
        <TvCsHowTo still={!animate} />
        {tv.joinCode ? (
          <>
            <div className="absolute text-right" style={{ right: 70, top: 240 }}>
              <p className="font-extrabold" style={{ fontSize: 40, color: C.muted }}>Code</p>
              <p className="font-black" style={{ fontSize: 150, lineHeight: 1, letterSpacing: "0.08em", color: C.lime }}>{tv.joinCode}</p>
            </div>
            {/* The QR never moves and nothing covers it. */}
            <div className="absolute flex flex-col items-end gap-[14px]" style={{ right: 70, bottom: 70 }}>
              <p className="font-black" style={{ fontSize: 44 }}>Scan to join</p>
              <div data-testid="tv-cs-join-qr" className="rounded-[28px] bg-white" style={{ width: PLATE, height: PLATE, padding: QUIET }}>
                <QRCodeSVG value={lobbyJoinUrl(tv.joinCode)} size={PLATE - QUIET * 2} level="M" marginSize={0} bgColor="#ffffff" fgColor="#020617" title="Join this game" />
              </div>
            </div>
          </>
        ) : null}
      </TvDesignFrame>
    </div>
  );
};
