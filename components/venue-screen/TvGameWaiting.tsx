"use client";

import { LightStreak } from "@/components/venue-screen/fx/MomentOverlays";
import { useFxMoment } from "@/components/venue-screen/fx/useFx";
import { TvJoinSteps } from "@/components/venue-screen/TvLiveTriviaPregame";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import type { VenueScreenState } from "@/lib/venueScreen";
import { SCREEN_COLORS } from "@/lib/venueScreenBrand";

// A TV set to Category Blitz or Snatchphrase while nobody is playing (docs/tv-remote-control-plan.md D18, mockup frames
// 7A / 7B): the game's name, then the pre-game's three steps (get the app, sign in, tap the game). The step-1 QR is the
// screen's only QR. The engine picks this screen (`selectVenueScreenState`); it only draws what it is handed.

type WaitingState = Extract<VenueScreenState, { mode: "waiting" }>;

const LOOK = {
  "category-blitz": {
    name: "Category Blitz",
    gradient: `linear-gradient(100deg, #ffffff 0%, ${SCREEN_COLORS.fuchsia300} 46%, ${SCREEN_COLORS.lime400} 100%)`,
  },
  snatchphrase: {
    name: SNATCHPHRASE_NAME,
    gradient: `linear-gradient(100deg, #ffffff 0%, ${SCREEN_COLORS.amber300} 50%, ${SCREEN_COLORS.violet400} 100%)`,
  },
} as const;

export const TvGameWaiting = ({ state, accent }: { state: WaitingState; accent: string }) => {
  const { game } = state.waiting;
  const look = LOOK[game];
  const entered = useFxMoment(`waiting:${game}`);

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden" style={{ padding: "24px 96px 64px" }}>
      {entered ? <LightStreak color={`${accent}99`} /> : null}
      <div className="flex flex-col items-center text-center" style={{ marginTop: 72, marginBottom: 64 }}>
        <p
          data-testid="waiting-title"
          className="font-black uppercase"
          style={{
            fontSize: 150,
            letterSpacing: "-0.045em",
            lineHeight: 0.94,
            // Gradient text paints only inside its own box: pad it so descenders keep their tails.
            paddingBottom: "0.22em",
            marginBottom: "-0.22em",
            backgroundImage: look.gradient,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            whiteSpace: "nowrap",
          }}
        >
          {look.name}
        </p>
      </div>
      <TvJoinSteps gameKey={game} gameName={look.name} shine={entered} />
    </section>
  );
}
