import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

const RING = 2 * Math.PI * 62;

/** The seconds left, as a ring that empties. Keeps its place while there's no clock. */
export const TvCsClockRing = ({ clock }: { clock: { left: number; total: number } | null }) => {
  const low = clock !== null && clock.left <= 5;
  return (
    <div className="relative" style={{ width: 150, height: 150, visibility: clock ? "visible" : "hidden" }} data-testid="tv-cs-clock">
      <svg aria-hidden="true" viewBox="0 0 150 150" className="-rotate-90" style={{ width: 150, height: 150 }}>
        <circle cx="75" cy="75" r="62" fill="none" stroke="rgba(255,248,231,0.14)" strokeWidth="12" />
        <circle
          cx="75" cy="75" r="62" fill="none" stroke={low ? C.amber : C.lime} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - Math.min(1, (clock?.left ?? 0) / Math.max(1, clock?.total ?? 1)))}
          className="[transition:stroke-dashoffset_1s_linear,stroke_.3s] motion-reduce:[transition:none]"
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-black tabular-nums" style={{ fontSize: 56, color: low ? C.amber : "#fff" }}>
        {clock?.left ?? 0}
      </span>
    </div>
  );
};
