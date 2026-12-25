"use client";

import { useReducedMotion } from "framer-motion";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useFxMoment } from "@/components/venue-screen/fx/useFx";
import { TV_MENU_STROKE as stroke, TvSideMark } from "@/components/venue-screen/TvMenuParts";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import type { TvGroupGames } from "@/lib/tvGroupGames";
import { SCREEN_GROUP_SIDES } from "@/lib/venueScreenBrand";

// The bar while flipping between groups' games (docs/tv-channels-plan.md C18, C19; mockup frame 4): whose game this is,
// with an arrow at each end. The screen under it shrinks to make room, so the bar never covers a clock, a question or a
// score. It reads only `TvGroupGames` and never names a particular game (C6). Drawn in 1920×1080 design pixels.

/** How long the bar stays after the channel opens or a flip. */
export const TV_GAME_BAR_MS = 4_000;

/** The game on screen, with its team names: what the bar shows of a finished one, which has left the list. */
export type TvGameOnScreen = { id: string; teams: string[] };

/** `position` is "Game 2 of 3", or null for a game that isn't in the list. */
export type TvGameBarContent = { teams: string[]; position: string | null };

/**
 * What the bar says, or null with fewer than two games. `askedId` is the game a person last asked for: its names show at
 * once, before the server answers. One that isn't listed (none, or over) leaves the bar on the game on screen.
 */
export const tvGameBarContent = (
  groupGames: TvGroupGames | undefined,
  askedId: string | null,
  onScreen: TvGameOnScreen | null,
): TvGameBarContent | null => {
  if (!groupGames || groupGames.games.length < 2) return null;
  const { games, shownId } = groupGames;
  const id = games.some((game) => game.id === askedId) ? askedId : shownId;
  const at = games.findIndex((game) => game.id === id);
  if (at >= 0) return { teams: games[at].teams.map((team) => team.name), position: `Game ${at + 1} of ${games.length}` };
  return onScreen && onScreen.id === id ? { teams: onScreen.teams, position: null } : null;
};

// The frame's 1920×1080 translate(106.67px, 120px) as percentages, so it holds on the stage's own canvas.
const SHRUNK = "translate(5.5556%, 11.1111%) scale(0.88889)";
const SHRUNK_RADIUS = 34;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

const Arrow = ({ path }: { path: string }) => (
  <span className="flex shrink-0 items-center justify-center rounded-full bg-white text-slate-950" style={{ width: 84, height: 84 }}>
    <svg viewBox="0 0 24 24" width={46} height={46} {...stroke} strokeWidth={3.4} aria-hidden>
      <path d={path} />
    </svg>
  </span>
);

const Bar = ({ content, shown, still }: { content: TvGameBarContent; shown: boolean; still: boolean }) => (
  <TvDesignFrame className="pointer-events-none">
    <div
      data-testid="tv-game-bar"
      data-shown={shown}
      aria-hidden={!shown}
      className="absolute flex items-center justify-between whitespace-nowrap font-black text-white"
      style={{
        left: 107,
        right: 107,
        top: 12,
        height: 96,
        gap: 36,
        fontSize: 48,
        opacity: shown ? 1 : 0,
        transform: shown || still ? "none" : "translateY(-130px)",
        transition: still ? "opacity 0.3s" : `opacity 0.3s, transform 0.35s ${EASE}`,
      }}
    >
      <Arrow path="M15 5l-7 7 7 7" />
      <div className="flex min-w-0 items-center justify-center" style={{ gap: 30 }}>
        {content.teams.map((name, index) => {
          const { color, mark } = SCREEN_GROUP_SIDES[index % SCREEN_GROUP_SIDES.length];
          return (
            <Fragment key={index}>
              {index > 0 ? <span style={{ color: "#64748b" }}>vs</span> : null}
              <span className="flex min-w-0 items-center" style={{ gap: 14, color }}>
                <TvSideMark mark={mark} />
                <span className="truncate">{name}</span>
              </span>
            </Fragment>
          );
        })}
        {content.position ? (
          <>
            <span className="shrink-0" style={{ width: 3, height: 56, background: "rgba(148,163,184,0.35)" }} />
            <span className="shrink-0" style={{ fontSize: 40, color: "#94a3b8" }}>
              {content.position}
            </span>
          </>
        ) : null}
      </div>
      <Arrow path="M9 5l7 7-7 7" />
    </div>
  </TvDesignFrame>
);

type TvGameBarStageProps = {
  /** Names this showing of the bar: a new one for each pick, null when there is none. A poll never replays one. */
  moment: string | null;
  content: TvGameBarContent | null;
  /** The screen layers. */
  children: ReactNode;
};

/** The screens, and the bar above them for 4 s. Inside the display's `FxProvider`, which decides whether it plays. */
export const TvGameBarStage = ({ moment, content, children }: TvGameBarStageProps) => {
  const still = Boolean(useReducedMotion());
  const playing = useFxMoment(moment);
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setTimeout(() => setOver(moment), TV_GAME_BAR_MS);
    return () => window.clearTimeout(id);
  }, [moment, playing]);
  const shown = playing && over !== moment && content !== null;
  return (
    <>
      <div
        data-testid="tv-game-stage"
        data-shrunk={shown}
        className="absolute inset-0 overflow-hidden"
        style={{
          transformOrigin: "top left",
          transform: shown ? SHRUNK : "none",
          borderRadius: shown ? SHRUNK_RADIUS : 0,
          transition: still ? undefined : `transform 0.35s ${EASE}, border-radius 0.35s`,
        }}
      >
        {children}
      </div>
      {content ? <Bar content={content} shown={shown} still={still} /> : null}
    </>
  );
};
