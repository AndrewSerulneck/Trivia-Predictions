import { GAME_THEME } from "@/lib/themeTokens";
import type { SnatchphraseWinnerPublic } from "@/types";

const THEME = GAME_THEME.snatchphrase;

/** Who got it, under the filled-in board. `winner` null = nobody did. */
export const SolvedCard = ({ winner }: { winner: SnatchphraseWinnerPublic | null }) => (
  <div role="status" className={`flex w-full flex-col items-center gap-1 px-4 py-3 text-center ${THEME.panel}`}>
    <p className="max-w-full break-words text-[19px] font-black leading-tight text-slate-50">
      {winner ? (winner.isMe ? "You got it!" : `${winner.name ?? "Someone"} got it`) : "No one got it"}
    </p>
    {winner ? <p className={`text-[26px] font-black tabular-nums leading-none ${THEME.accent}`}>+{winner.points}</p> : null}
  </div>
);
