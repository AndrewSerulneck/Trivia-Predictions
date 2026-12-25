"use client";

import { Fragment, memo } from "react";
import { TvMenuCheck, TvMenuRing } from "@/components/venue-screen/TvMenuParts";
import type { TvMenuList } from "@/components/venue-screen/useTvMenu";
import type { TvGroupGame } from "@/lib/tvGroupGames";
import { SCREEN_GROUP_SIDES } from "@/lib/venueScreenBrand";

// "Which game?" (docs/tv-channels-plan.md C5, C17; mockup frames 2 and 3): one row per group playing here, in the menu's
// sheet and its 1920×1080 design pixels. Eight rows fit. It never names a particular game (C6). Two games can have the
// same team names, so the players' names tell them apart. As in the menu, a press re-renders only the two rows whose
// focus changed, and only switches their rings' opacity.

const ROW_RADIUS = 24;
/** A name longer than this is cut, so one long name never hides the rest of its team. */
const NAME_MAX = 12;

const shortName = (name: string): string => {
  const letters = Array.from(name);
  return letters.length > NAME_MAX ? `${letters.slice(0, NAME_MAX - 1).join("").trimEnd()}…` : name;
};

const SideMark = ({ mark }: { mark: (typeof SCREEN_GROUP_SIDES)[number]["mark"] }) => (
  <svg viewBox="0 0 24 24" width={22} height={22} fill="currentColor" className="shrink-0" aria-hidden>
    {mark === "circle" ? <circle cx="12" cy="12" r="10" /> : <path d="M12 0l12 12-12 12L0 12z" />}
  </svg>
);

const Side = ({ team, index }: { team: TvGroupGame["teams"][number]; index: number }) => {
  const { color, mark } = SCREEN_GROUP_SIDES[index % SCREEN_GROUP_SIDES.length];
  return (
    <span className="min-w-0 flex-1 text-left" style={{ lineHeight: 1.18 }}>
      <span className="flex items-center font-black" style={{ gap: 12, fontSize: 32, color }}>
        <SideMark mark={mark} />
        <span className="truncate">{team.name}</span>
      </span>
      <span className="block truncate font-extrabold" style={{ fontSize: 36, minHeight: "1.18em" }}>
        {team.players.map(shortName).join(", ")}
      </span>
    </span>
  );
};

type GameRowProps = {
  game: TvGroupGame;
  shown: boolean;
  focused: boolean;
  onSelect: (gameId: string) => void;
};

const GameRow = memo(({ game, shown, focused, onSelect }: GameRowProps) => (
  <button
    type="button"
    role="menuitemradio"
    aria-checked={shown}
    data-focused={focused}
    onClick={() => onSelect(game.id)}
    className="relative isolate flex w-full items-center outline-none"
    style={{
      height: 100,
      borderRadius: ROW_RADIUS,
      border: "4px solid rgba(148,163,184,0.2)",
      background: "rgba(255,255,255,0.04)",
      padding: "0 24px 0 16px",
    }}
  >
    <TvMenuRing on={focused} radius={ROW_RADIUS} />
    <span className="shrink-0" style={{ width: 80 }}>
      {shown ? <TvMenuCheck size={56} /> : null}
    </span>
    {game.teams.map((team, index) => (
      <Fragment key={index}>
        {index > 0 ? (
          <span className="shrink-0 text-center font-extrabold" style={{ width: 90, fontSize: 30, color: "#64748b" }}>
            vs
          </span>
        ) : null}
        <Side team={team} index={index} />
      </Fragment>
    ))}
    <span className="flex shrink-0 justify-end" style={{ width: 340 }}>
      {game.status === "lobby" ? (
        <span
          className="whitespace-nowrap rounded-full font-black"
          style={{ fontSize: 30, color: "#fde68a", border: "3px solid rgba(253,230,138,0.45)", padding: "6px 24px" }}
        >
          Waiting for players
        </span>
      ) : null}
    </span>
  </button>
));
GameRow.displayName = "GameRow";

export const TvGameList = ({ list, onSelect }: { list: TvMenuList; onSelect: (gameId: string) => void }) => (
  <div data-testid="tv-game-list" className="flex flex-col" style={{ gap: 10 }}>
    <div className="font-black" style={{ fontSize: 56, lineHeight: 1.15, marginBottom: 8 }}>
      Which game?
    </div>
    {list.games.map((game) => (
      <GameRow
        key={game.id}
        game={game}
        shown={game.id === list.shownId}
        focused={game.id === list.gameId}
        onSelect={onSelect}
      />
    ))}
  </div>
);
