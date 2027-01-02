import { motion } from "framer-motion";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { move } from "@/components/venue-screen/fx/enter";
import type { People } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import type { TvShot, TvTipOffCard } from "@/lib/venueScreenCrowdSourcedRound";

/** A longer answer takes the smaller type, and two lines. */
const LONG_ANSWER = 11;

const face = (y: number, open: number): string => `translateY(${y}px) scaleX(${open})`;

const Card = ({ card, name, animate }: { card: TvTipOffCard; name: string; animate: boolean }) => {
  const color = C.team[card.team];
  return (
    <motion.div
      // Turned is a new face: it opens from its middle, a flat flip that costs a TV nothing.
      key={card.turned ? "up" : "down"}
      data-tip={card.team}
      initial={animate && card.turned ? { transform: face(0, 0) } : false}
      animate={{ transform: face(card.won && animate ? -22 : 0, 1), opacity: card.won === false ? 0.45 : 1 }}
      transition={{ duration: 0.35, ease: SCREEN_EASE }}
      className="flex flex-col justify-between rounded-[28px] border-4 px-[26px] py-[22px]"
      style={{ width: 390, height: 290, borderColor: color, background: "#160815", boxShadow: card.won ? `0 0 60px ${withAlpha(color, 0.55)}` : undefined }}
    >
      <p className="flex items-center gap-3 truncate font-black" style={{ fontSize: 40, color }}>
        <TeamMark team={card.team} className="h-[30px] w-[30px]" />
        <span className="truncate">{name}</span>
      </p>
      {card.turned ? (
        <div>
          <p className="line-clamp-2 break-words font-black text-white" style={{ fontSize: card.answer.length > LONG_ANSWER ? 40 : 56, lineHeight: 1.1 }}>
            {card.answer}
          </p>
          <p className="font-black" style={{ fontSize: 36, color: card.hit ? C.lime : C.rose }}>{card.result}</p>
        </div>
      ) : null}
      <motion.p
        key={card.locked ? "locked" : "open"}
        initial={animate && card.locked && !card.turned ? { transform: move({ scale: 1.3 }) } : false}
        animate={{ transform: move() }}
        transition={{ duration: 0.35, ease: SCREEN_EASE }}
        className="self-start rounded-full border-[3px] px-[18px] py-0.5 font-black"
        style={{
          fontSize: 30,
          borderColor: card.locked ? color : "rgba(255,248,231,0.25)",
          background: card.locked ? color : "transparent",
          color: card.locked ? C.cardInk : "#8f7d89",
        }}
      >
        {card.locked ? "Locked" : "Answering"}
      </motion.p>
    </motion.div>
  );
};

export const TvCsTipOff = ({ tipOff, people, animate }: { tipOff: NonNullable<TvShot["tipOff"]>; people: People; animate: boolean }) => (
  <motion.div
    initial={animate ? { opacity: 0 } : false}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.35 }}
    // Close to the top: its last line ends above the words of the corner QR.
    className="absolute inset-0 flex flex-col items-center gap-[18px] rounded-[32px] pt-[22px]"
    style={{ background: "rgba(14,4,14,0.95)", zIndex: 6 }}
  >
    <p className="font-black" style={{ fontSize: 44, color: C.lime }}>Tip-Off</p>
    <div className="flex gap-[60px]">
      {tipOff.cards.map((card) => (
        <Card key={card.team} card={card} name={people[card.seatId]?.name || "Player"} animate={animate} />
      ))}
    </div>
    {tipOff.line ? <p className="font-black text-white" style={{ fontSize: 52 }}>{tipOff.line}</p> : null}
  </motion.div>
);
