import { useTvClock } from "@/components/venue-screen/useTvClock";
import type { PublicView } from "@/lib/crowdSourced/view";
import { tvSecondsLeft } from "@/lib/venueScreenCrowdSourcedRound";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

/** Where the ring sits: its middle is the middle of the stage, over the crowd, under the answers. */
export const CLOCK_SIZE = 220;
const R = 96;
const RING = 2 * Math.PI * R;

/** What a game's clock counts from: the view, when the server answered, and its time in that answer. */
export type TvCsClockFrom = { view: PublicView; updatedAt: number; serverNowMs: number };

/** The seconds left. Only for the smallest component that shows them, so a second never draws the game again. */
export const useTvCsSeconds = ({ view, updatedAt, serverNowMs }: TvCsClockFrom): number =>
  useTvClock((nowMs) => tvSecondsLeft(view, updatedAt, nowMs, serverNowMs));

/** The ring, counting by itself. `on`: somebody is answering. */
export const TvCsClock = ({ from, total, on = true }: { from: TvCsClockFrom; total: number; on?: boolean }) => {
  const left = useTvCsSeconds(from);
  return <TvCsClockRing clock={on ? { left, total } : null} />;
};

/** The seconds left, as a ring that empties a step a second. Keeps its place while there's no clock. */
export const TvCsClockRing = ({ clock }: { clock: { left: number; total: number } | null }) => {
  const low = clock !== null && clock.left <= 5;
  return (
    <div className="relative" style={{ width: CLOCK_SIZE, height: CLOCK_SIZE, visibility: clock ? "visible" : "hidden" }} data-testid="tv-cs-clock">
      <svg aria-hidden="true" viewBox="0 0 220 220" className="-rotate-90" style={{ width: CLOCK_SIZE, height: CLOCK_SIZE }}>
        <circle cx="110" cy="110" r={R} fill="none" stroke="rgba(255,248,231,0.14)" strokeWidth="16" />
        <circle
          cx="110" cy="110" r={R} fill="none" stroke={low ? C.amber : C.lime} strokeWidth="16" strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - Math.min(1, (clock?.left ?? 0) / Math.max(1, clock?.total ?? 1)))}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-black tabular-nums" style={{ fontSize: 110, color: low ? C.amber : "#fff" }}>
        {clock?.left ?? 0}
      </span>
    </div>
  );
};
