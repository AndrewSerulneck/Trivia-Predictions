import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import type { DuoCard } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Two answers side by side. The one that won is outlined in its side's colour, and the line above says so. */
export const Duo = ({ cards }: { cards: DuoCard[] }) => (
  <div className="grid shrink-0 grid-cols-2 gap-2.5">
    {cards.map((card, i) => (
      <div
        key={card.key}
        data-fx={`card-${i}`}
        data-won={card.won || undefined}
        className={`relative flex min-w-0 flex-col gap-0.5 border-2 px-3 py-2.5 ${THEME.panel} ${THEME.line.off}`}
      >
        {card.won ? <span data-fx="card-won" aria-hidden="true" className={`pointer-events-none absolute -inset-[2px] rounded-2xl border-2 ${THEME.line[card.team]}`} /> : null}
        <p className={`flex items-center gap-1.5 text-[14px] font-extrabold ${THEME.teams[card.team].text}`}>
          <TeamMark team={card.team} className="h-2.5 w-2.5" />
          <span data-name className="truncate">{card.who}</span>
        </p>
        <p data-fx="card-answer" className="line-clamp-2 break-words text-[17px] font-black leading-[20px] min-[380px]:text-[20px] min-[380px]:leading-[24px]">{card.answer}</p>
        <p data-fx="card-result" className={`text-[15px] font-extrabold ${card.hit ? THEME.accent : THEME.sub}`}>{card.result}</p>
      </div>
    ))}
  </div>
);
