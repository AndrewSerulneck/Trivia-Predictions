import { TvSlideCanvas } from "@/components/venue-screen/TvSlideCanvas";
import { TV_MENU_TILES } from "@/components/venue-screen/TvMenu";
import { tvEmptyChannelLine, type TvEmptyChannel } from "@/lib/tvEmptyChannel";

/* ------------------------------------------------------------------ *
 * <TvEmptyChannelSlide /> — a channel with nothing on (docs/tv-live-game-polish-plan.md Phase 7, G6): its name as the
 * menu has it, one line, the venue. Laid out like "Next Live Trivia", which takes its place when a game is scheduled.
 * Still. TvCarousel draws the corner QR; that corner and the bottom 150 px stay empty.
 * ------------------------------------------------------------------ */

export const TvEmptyChannelSlide = ({ channel, venueName }: { channel: TvEmptyChannel; venueName: string }) => (
  <TvSlideCanvas background="transparent" testId="tv-empty-channel">
    <div className="absolute flex flex-col items-center justify-center text-center" style={{ inset: "0 0 96px", gap: 26 }}>
      <div
        style={{
          fontSize: 190,
          fontWeight: 900,
          letterSpacing: "-0.045em",
          lineHeight: 0.94,
          textTransform: "uppercase",
          // Gradient text paints only inside its own box: pad it so nothing is cut.
          padding: "0 0.06em 0.22em",
          marginBottom: "-0.22em",
          backgroundImage: "linear-gradient(100deg, #ffffff 0%, #22d3ee 46%, #fbbf24 100%)",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          whiteSpace: "nowrap",
        }}
      >
        {TV_MENU_TILES[channel.view].name}
      </div>
      <div style={{ fontSize: 84, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{tvEmptyChannelLine(channel)}</div>
      <div style={{ fontSize: 50, fontWeight: 800, color: "#94a3b8" }}>{venueName}</div>
    </div>
  </TvSlideCanvas>
);
