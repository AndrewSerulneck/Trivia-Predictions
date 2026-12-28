"use client";

import { useState } from "react";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { devGame, devMoments, devStates } from "@/components/crowd-sourced/fx/devGames";
import { GameRoom } from "@/components/crowd-sourced/GameRoom";
import type { CrowdSourcedApi } from "@/lib/crowdSourced/client";
import type { GamePayload } from "@/lib/crowdSourced/live";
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

/** The lobby as the player who names the team sees it, on a server that agrees to everything (`&state=lobby-naming`). */
const DevLobby = () => {
  const [{ api, initial }] = useState(() => {
    const game = devGame({ phase: "lobby", teamNamers: { regulars: "r2", walk_ins: "w1" } });
    const payload: GamePayload = {
      ...game, ok: true, gameId: "dev", code: "KRVT", showOnTv: true, serverNowMs: Date.now(), channels: { game: "dev", team: null }, changed: true,
    };
    const answer = async () => ({ ok: true as const, body: payload });
    return { initial: payload, api: { view: answer, act: answer, advance: answer } as unknown as CrowdSourcedApi };
  });
  return <GameRoom api={api} initial={initial} notice={null} onGone={() => {}} onPresenceFailure={() => {}} onRematch={null} />;
};

const AWAY_MS = 1_500;

/** An answer or an idea is taken, and the player types the next one: `&state=turn-again`, `&state=turn-teammate-again`. */
const DevAgain = ({ name }: { name: string }) => {
  const [{ mine, theirs }] = useState(() => {
    const states = devStates();
    return { mine: startNow(states[name === "turn-again" ? "turn-answering" : "turn-teammate"]), theirs: startNow(states["steal-checking"]) };
  });
  const [game, setGame] = useState(mine);
  const send = async () => {
    setGame(theirs);
    setTimeout(() => setGame(mine), AWAY_MS);
    return null;
  };
  return (
    <CrowdSourcedGame
      game={game} offsetMs={0} offline={false} message={null} moments={NONE}
      onBack={() => {}} onSubmit={send} onSuggest={nothing} onRematch={nothing} onLobby={() => {}}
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
  if (state === "lobby-naming") return <DevLobby />;
  if (state?.endsWith("-again")) return <DevAgain name={state} />;
  if (state !== null) return <DevState name={state} />;
  return (
    <div className="h-full overflow-y-auto bg-slate-950 text-slate-50">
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
