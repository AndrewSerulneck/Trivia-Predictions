import { motion } from "framer-motion";
import { TvCsOdometer } from "@/components/venue-screen/crowdSourced/TvCsOdometer";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

const RING = 2 * Math.PI * 62;

/** A spotlight for a miss: lit while the team still has it. */
const Lamp = ({ out, animate }: { out: boolean; animate: boolean }) => (
  <motion.svg
    key={out ? "out" : "lit"}
    aria-hidden="true"
    data-out={out || undefined}
    viewBox="0 0 70 84"
    initial={animate && out ? { scale: 1.3 } : false}
    animate={{ scale: 1 }}
    transition={{ duration: 0.32 }}
    style={{ width: 70, height: 84, fill: out ? "#3b2a36" : C.cream }}
  >
    <path d="M28 4h14l22 62H6z" />
    <ellipse cx="35" cy="70" rx="31" ry="9" opacity={out ? 1 : 0.45} />
  </motion.svg>
);

/** The pot, the three miss lights and the clock. */
export const TvCsBottom = ({
  pot, misses, clock, animate,
}: {
  pot: number;
  misses: number;
  clock: { left: number; total: number } | null;
  animate: boolean;
}) => {
  const low = clock !== null && clock.left <= 5;
  const color = low ? C.amber : C.lime;
  return (
    <div className="absolute flex items-center justify-between px-[30px]" style={{ left: 490, top: 880, width: 940, height: 160 }}>
      <div className="flex flex-col items-start" style={{ minWidth: 200 }} data-testid="tv-cs-pot">
        <span className="font-extrabold" style={{ fontSize: 30, color: C.muted }}>Pot</span>
        <TvCsOdometer value={pot} size={84} color={C.cream} />
      </div>
      <div className="flex gap-[26px]">
        {Array.from({ length: RULES.missesPerBoard }, (_, i) => (
          <Lamp key={i} out={i < misses} animate={animate} />
        ))}
      </div>
      <div className="relative" style={{ width: 150, height: 150, visibility: clock ? "visible" : "hidden" }} data-testid="tv-cs-clock">
        <svg aria-hidden="true" viewBox="0 0 150 150" className="-rotate-90" style={{ width: 150, height: 150 }}>
          <circle cx="75" cy="75" r="62" fill="none" stroke="rgba(255,248,231,0.14)" strokeWidth="12" />
          <circle
            cx="75" cy="75" r="62" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - Math.min(1, (clock?.left ?? 0) / Math.max(1, clock?.total ?? 1)))}
            style={{ transition: "stroke-dashoffset 1s linear, stroke .3s" }}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center font-black tabular-nums" style={{ fontSize: 56, color: low ? C.amber : "#fff" }}>
          {clock?.left ?? 0}
        </span>
      </div>
    </div>
  );
};
