import { SCREEN_COLORS } from "@/lib/venueScreenBrand";

// The top of a Fire TV remote: the ring (four arrow ticks) and the middle button, lit. Every prompt on the TV that asks
// for a press shows it beside plain words (docs/tv-remote-control-plan.md D16).
export const TvRemoteRing = ({ size }: { size: number }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" data-testid="tv-remote-ring" aria-hidden>
    <circle cx="24" cy="24" r="21" fill={SCREEN_COLORS.surface} stroke="#e2e8f0" strokeWidth="2.4" />
    <path d="M24 6.5l-2.6 3.2h5.2zM24 41.5l-2.6-3.2h5.2zM6.5 24l3.2-2.6v5.2zM41.5 24l-3.2-2.6v5.2z" fill="#94a3b8" />
    <circle cx="24" cy="24" r="10.5" fill={SCREEN_COLORS.cyan400} stroke={SCREEN_COLORS.white} strokeWidth="2" />
  </svg>
);
