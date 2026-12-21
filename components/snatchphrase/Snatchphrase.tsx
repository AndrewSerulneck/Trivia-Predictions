"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { SnatchphraseGame } from "@/components/snatchphrase/SnatchphraseGame";
import { SnatchphraseTutorialArt } from "@/components/snatchphrase/TutorialArt";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { GameLandingExperience } from "@/components/venue/GameLandingExperience";
import { createSnatchphraseTransport } from "@/lib/snatchphraseTransport";
import { getUserId, getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.snatchphrase;

/** A made-up game that runs in the browser, for trying the screens. Left out of a production build. */
const DevSnatchphrase =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("@/components/snatchphrase/DevSnatchphrase").then((m) => m.DevSnatchphrase), { ssr: false })
    : null;

const cardArt = (stepIndex: number) => <SnatchphraseTutorialArt stepIndex={stepIndex} />;

/** The page: the tutorial cards, then the game, inside the wrapper and venue presence gate other venue games use. */
export const Snatchphrase = ({ demo = false }: { demo?: boolean }) => {
  /** Undefined until this phone's storage has been read. */
  const [player, setPlayer] = useState<{ userId: string; venueId: string } | null | undefined>(undefined);
  useEffect(() => {
    const userId = getUserId() || "";
    const venueId = getVenueId() || "";
    Promise.resolve().then(() => setPlayer(userId && venueId ? { userId, venueId } : null));
  }, []);
  const transport = useMemo(() => (player ? createSnatchphraseTransport(player.venueId, player.userId) : null), [player]);

  if (demo && DevSnatchphrase) return <DevSnatchphrase />;
  if (player === undefined) return <div className={`min-h-[100dvh] ${THEME.pageBg}`} />;
  if (!transport) {
    return (
      <div className={`flex min-h-[100dvh] flex-col gap-3 px-3 pt-[max(env(safe-area-inset-top),12px)] text-slate-50 ${THEME.pageBg}`}>
        <ExitBackButton venueHomeFallback />
        <h1 className="py-10 text-center text-[22px] font-black">Open this from your venue</h1>
      </div>
    );
  }
  return (
    <GameLandingExperience
      gameKey="snatchphrase"
      skipLabel="Skip"
      renderCardArt={cardArt}
      autoResume={false}
      showPlayingBackButton={false}
      showShellUserStatus={false}
      showShellAlerts={false}
      playingHidesShellNav
      playingContainerClassName="p-0"
    >
      <SnatchphraseGame transport={transport} />
    </GameLandingExperience>
  );
};
