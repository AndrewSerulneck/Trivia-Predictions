import { motion } from "framer-motion";
import { TvCsClockRing } from "@/components/venue-screen/crowdSourced/TvCsClockRing";
import { TvCsOdometer } from "@/components/venue-screen/crowdSourced/TvCsOdometer";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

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
      <TvCsClockRing clock={clock} />
    </div>
  );
};
