"use client";

import { useState } from "react";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { devMoments, devStates } from "@/components/crowd-sourced/fx/devGames";
import type { GameNow } from "@/lib/crowdSourced/words";

const BEFORE_MS = 500;
const NONE: readonly string[] = [];

let lastId = 0;
const nextId = (): number => (lastId += 1);

/** Deadlines in the made-up games are lengths. */
const startNow = (game: GameNow): GameNow => ({
  ...game,
  view: { ...game.view, deadlineAt: game.view.deadlineAt === null ? null : Date.now() + game.view.deadlineAt },
});

const nothing = async () => null;

/** One screen held still, named by `&state=`, for scripts/crowd-sourced-screens.cjs. */
const DevState = ({ name }: { name: string }) => {
  // `&offline`: the same with the connection gone.
  const [offline] = useState(() => new URLSearchParams(window.location.search).has("offline"));
  // `&play`: as it lands, not as it stays.
  const [plays] = useState(() => new URLSearchParams(window.location.search).has("play"));
  const [game] = useState(() => {
    const held = devStates()[name];
    return held ? startNow(held) : null;
  });
  const [moments] = useState(() => (plays && game ? [game.view.moment] : NONE));
  if (!game) return <p>{Object.keys(devStates()).join(" ")}</p>;
  return (
    <CrowdSourcedGame
      game={game} offsetMs={0} offline={offline} message={null} moments={moments}
      onBack={() => {}} onSubmit={nothing} onSuggest={nothing} onRematch={nothing} onLobby={() => {}} onReport={() => {}}
    />
  );
};

/** Dev only, at /crowd-sourced?moments: plays any moment on the real screens, with no game and no server. */
export const DevMoments = () => {
  const [playing, setPlaying] = useState<{ id: number; game: GameNow; moments: readonly string[] } | null>(null);
  const [state] = useState(() => new URLSearchParams(window.location.search).get("state"));
  const trigger = (index: number) => {
    const { before, after } = devMoments()[index];
    const id = nextId();
    const go = () => setPlaying({ id, game: startNow(after), moments: [after.view.moment] });
    if (before.view.phase === "lobby") return go();
    setPlaying({ id, game: startNow(before), moments: NONE });
    setTimeout(go, BEFORE_MS);
  };
  if (state !== null) return <DevState name={state} />;
  return (
    <div className="bg-slate-950 text-slate-50">
      {playing ? (
        <CrowdSourcedGame
          key={playing.id}
          game={playing.game}
          offsetMs={0}
          offline={false}
          message={null}
          moments={playing.moments}
          onBack={() => setPlaying(null)}
          onSubmit={async () => null}
          onSuggest={async () => null}
          onRematch={async () => null}
          onLobby={() => setPlaying(null)}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2 p-3">
          {devMoments().map(({ name }, i) => (
            <button key={name} type="button" onClick={() => trigger(i)} className="min-h-[44px] rounded-xl bg-slate-800 px-3 text-left text-[15px] font-bold">
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
