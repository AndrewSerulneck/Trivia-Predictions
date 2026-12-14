"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { CatchphraseGame } from "@/components/catchphrase/CatchphraseGame";
import { CatchphraseTutorialArt } from "@/components/catchphrase/TutorialArt";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { GameLandingExperience } from "@/components/venue/GameLandingExperience";
import { createCatchphraseTransport } from "@/lib/catchphraseTransport";
import { getUserId, getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.catchphrase;

/** A made-up game that runs in the browser, for trying the screens. Left out of a production build. */
const DevCatchphrase =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("@/components/catchphrase/DevCatchphrase").then((m) => m.DevCatchphrase), { ssr: false })
    : null;

const cardArt = (stepIndex: number) => <CatchphraseTutorialArt stepIndex={stepIndex} />;

/** The page: the tutorial cards, then the game, inside the wrapper and venue presence gate other venue games use. */
export const Catchphrase = ({ demo = false }: { demo?: boolean }) => {
  /** Undefined until this phone's storage has been read. */
  const [player, setPlayer] = useState<{ userId: string; venueId: string } | null | undefined>(undefined);
  useEffect(() => {
    const userId = getUserId() || "";
    const venueId = getVenueId() || "";
    Promise.resolve().then(() => setPlayer(userId && venueId ? { userId, venueId } : null));
  }, []);
  const transport = useMemo(() => (player ? createCatchphraseTransport(player.venueId, player.userId) : null), [player]);

  if (demo && DevCatchphrase) return <DevCatchphrase />;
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
      gameKey="catchphrase"
      skipLabel="Skip"
      renderCardArt={cardArt}
      autoResume={false}
      showPlayingBackButton={false}
      showShellUserStatus={false}
      showShellAlerts={false}
      playingHidesShellNav
      playingContainerClassName="p-0"
    >
      <CatchphraseGame transport={transport} />
    </GameLandingExperience>
  );
};
