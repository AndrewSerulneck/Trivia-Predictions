"use client";

import { motion } from "framer-motion";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { labelMiddle, POT_AT, railSpot, SCORE_AT, STAGE_MIDDLE } from "@/components/venue-screen/crowdSourced/geometry";
import { move } from "@/components/venue-screen/fx/enter";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import type { TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import type { TvGuessCard, TvShot } from "@/lib/venueScreenCrowdSourcedRound";

const DOTS = 16;
const SHAKE = [0, -4, 4, -3, 3, 0].map((deg) => `rotate(${deg}deg)`);

/** The guess at the middle of the stage, then off to where it belongs. */
const GuessCard = ({ card, name, slots, players, row }: { card: TvGuessCard; name: string; slots: number; players: Record<TeamId, number>; row: number }) => {
  const to =
    !card.flying || card.to.kind === "fade"
      ? STAGE_MIDDLE
      : card.to.kind === "slot"
        ? labelMiddle(card.to.slot, slots)
        : railSpot(card.to.team, players[card.to.team], row);
  const gone = card.flying && card.to.kind !== "rail";
  return (
    <div className="absolute" style={{ left: 0, top: 0, zIndex: 8 }}>
      <motion.div
        data-testid="tv-cs-guess"
        initial={{ transform: move({ x: STAGE_MIDDLE.x, y: STAGE_MIDDLE.y + 60, scale: 0.6 }), opacity: 0 }}
        animate={{
          transform: move({ ...to, scale: card.flying && card.to.kind !== "fade" ? 0.45 : 1 }),
          opacity: gone ? 0 : card.flying ? 0.6 : 1,
        }}
        transition={{ duration: card.flying ? 0.45 : 0.4, ease: SCREEN_EASE }}
      >
        {/* Nobody said that: the card shakes its head, about its middle. */}
        <motion.div
          className="h-0 w-0"
          initial={{ transform: SHAKE[0] }}
          animate={{ transform: card.to.kind === "fade" && !card.flying ? SHAKE : SHAKE[0] }}
          transition={{ duration: 0.56, delay: 0.45, ease: SHAKE.slice(1).map(() => "easeInOut" as const) }}
        >
          <div className="relative w-max -translate-x-1/2 -translate-y-1/2">
            <StillGlow color="rgba(0,0,0,0.6)" inset="-60px -90px" />
            <div
              className="relative whitespace-nowrap rounded-[26px] border-4 px-10 pb-[18px] pt-[14px] text-center"
              style={{ borderColor: C.team[card.team], background: C.card }}
            >
              <span className="flex items-center justify-center gap-[10px] font-extrabold" style={{ fontSize: 32, color: C.team[card.team] }}>
                <TeamMark team={card.team} className="h-6 w-6" />
                {name}
              </span>
              <span className="block max-w-[1100px] truncate font-black text-white" style={{ fontSize: 64, lineHeight: 1.1 }}>
                {card.text ?? "—"}
              </span>
              {card.tag ? (
                <span className="block font-extrabold" style={{ fontSize: 30, color: C.muted }}>{card.tag}</span>
              ) : null}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};

const PointsChip = ({ chip, slots }: { chip: NonNullable<TvShot["chip"]>; slots: number }) => {
  const from = labelMiddle(chip.slot, slots);
  return (
    <div className="absolute" style={{ left: 0, top: 0, zIndex: 9 }}>
      <motion.div
        key={chip.id}
        initial={{ transform: move({ ...from, scale: 0.8 }), opacity: 0 }}
        animate={{ transform: [move({ ...from, scale: 0.8 }), move({ ...from, scale: 1.15 }), move({ ...POT_AT, scale: 0.7 })], opacity: [0, 1, 1] }}
        transition={{ duration: 0.7, times: [0, 0.2, 1], ease: ["easeOut", "easeInOut"] }}
      >
        <span className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-6 py-0.5 font-black" style={{ fontSize: 56, background: C.lime, color: C.limeInk }}>
          {chip.text}
        </span>
      </motion.div>
    </div>
  );
};

/** The pot pays out: a stream of lights into the winning team's score. */
const Pour = ({ pour }: { pour: NonNullable<TvShot["pour"]> }) => {
  const to = SCORE_AT[pour.team];
  return (
    <div aria-hidden="true" className="absolute" style={{ left: 0, top: 0, zIndex: 9 }} data-testid="tv-cs-pour">
      {Array.from({ length: DOTS }, (_, i) => (
        <motion.span
          key={`${pour.id}:${i}`}
          initial={{ transform: move(POT_AT), opacity: 0 }}
          animate={{ transform: move({ x: to.x + ((i % 3) - 1) * 16, y: to.y }), opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.5, delay: i * 0.015, ease: SCREEN_EASE, opacity: { duration: 0.5, delay: i * 0.015, times: [0, 0.15, 0.85, 1], ease: ["linear", "linear", "linear"] } }}
          className="absolute -ml-7 -mt-7 h-14 w-14"
          // A light and its glow, as one gradient.
          style={{ background: `radial-gradient(closest-side, ${C.lime} 40%, ${withAlpha(C.lime, 0.45)} 46%, transparent)` }}
        />
      ))}
    </div>
  );
};

/** Three, two, one: the game has started. */
const Countdown = ({ n }: { n: number }) => (
  <div data-testid="tv-cs-countdown" className="absolute inset-0 grid place-items-center" style={{ background: C.card, zIndex: 30 }}>
    <motion.span
      key={n}
      initial={{ transform: move({ scale: 1.6 }), opacity: 0.2 }}
      animate={{ transform: move(), opacity: 1 }}
      transition={{ duration: 0.4, ease: SCREEN_EASE }}
      className="font-black"
      style={{ fontSize: 560, lineHeight: 1, color: C.lime }}
    >
      {n}
    </motion.span>
  </div>
);

/** Everything that flies over the screen. Only ever set while a moment plays. */
export const TvCsFlights = ({ shot, nameOf, players }: { shot: TvShot; nameOf: (seatId: string) => string; players: Record<TeamId, number> }) => {
  const card = shot.card;
  return (
    <>
      {card ? (
        <GuessCard
          key={card.id}
          card={card}
          name={nameOf(card.seatId)}
          slots={shot.slots.length}
          players={players}
          row={card.to.kind === "rail" ? shot.rows.filter((r) => r.team === card.team).length : 0}
        />
      ) : null}
      {shot.chip ? <PointsChip chip={shot.chip} slots={shot.slots.length} /> : null}
      {shot.pour ? <Pour pour={shot.pour} /> : null}
      {shot.countdown !== null ? <Countdown n={shot.countdown} /> : null}
    </>
  );
};
