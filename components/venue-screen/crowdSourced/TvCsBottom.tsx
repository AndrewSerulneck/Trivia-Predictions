import { motion } from "framer-motion";
import { move } from "@/components/venue-screen/fx/enter";
import { TvCsOdometer } from "@/components/venue-screen/crowdSourced/TvCsOdometer";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

/** A spotlight for a miss: lit while the team still has it. */
const Lamp = ({ out, animate }: { out: boolean; animate: boolean }) => (
  <motion.span
    key={out ? "out" : "lit"}
    aria-hidden="true"
    data-out={out || undefined}
    initial={animate && out ? { transform: move({ scale: 1.3 }) } : false}
    animate={{ transform: move() }}
    transition={{ duration: 0.32 }}
    className="block"
  >
    <svg viewBox="0 0 70 84" style={{ width: 52, height: 62, fill: out ? "#3b2a36" : C.cream }}>
      <path d="M28 4h14l22 62H6z" />
      <ellipse cx="35" cy="70" rx="31" ry="9" opacity={out ? 1 : 0.45} />
    </svg>
  </motion.span>
);

/** The pot and the three miss lights, left of the clock (the ring over the stage). Right of it is the corner QR's. */
export const TvCsBottom = ({
  pot, misses, animate,
}: {
  pot: number;
  misses: number;
  animate: boolean;
}) => {
  return (
    <div className="absolute flex items-center justify-between" style={{ left: 500, top: 880, width: 348, height: 160 }}>
      <div className="flex flex-col items-start" style={{ minWidth: 150 }} data-testid="tv-cs-pot">
        <span className="font-extrabold" style={{ fontSize: 30, color: C.muted }}>Pot</span>
        <TvCsOdometer value={pot} size={84} color={C.cream} />
      </div>
      <div className="flex gap-[10px]">
        {Array.from({ length: RULES.missesPerBoard }, (_, i) => (
          <Lamp key={i} out={i < misses} animate={animate} />
        ))}
      </div>
    </div>
  );
};
