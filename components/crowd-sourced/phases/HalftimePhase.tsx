import { Countdown } from "@/components/crowd-sourced/Countdown";
import { Scores } from "@/components/crowd-sourced/phases/Scores";
import { halftimeSub, type GameNow } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

export const HalftimePhase = ({ game, offsetMs }: { game: GameNow; offsetMs: number }) => (
  <>
    <div data-fx="title" className="flex shrink-0 flex-col items-center gap-0.5 text-center">
      <h1 className={`text-[34px] font-black leading-[1.1] min-[380px]:text-[40px] group-data-[give~=title]/frame:text-[28px] ${THEME.warm}`}>Halftime</h1>
      <p className={`text-[16px] font-bold min-[380px]:text-[18px] ${THEME.sub}`}>
        {halftimeSub(game.view)}
        {game.view.deadlineAt !== null ? (
          <>
            {" · "}
            <Countdown deadlineAt={game.view.deadlineAt} offsetMs={offsetMs} />
          </>
        ) : null}
      </p>
    </div>
    <Scores game={game} />
  </>
);
