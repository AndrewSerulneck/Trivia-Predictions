import type { StageGroup } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** An answer this long takes both columns, so that the longest is never more than two lines. */
const WIDE = 20;

const CHIPS_LIST = "flex shrink-0 gap-1.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none]";
const CHIP = "min-h-[34px] max-w-[min(300px,100%)] shrink-0 px-2.5 py-1 text-[15px]";

const LIST = {
  /** While the round is played: two columns, or one line that scrolls sideways when there's no room for them. */
  play: "grid shrink-0 grid-cols-2 gap-1.5 group-data-[give~=chips]/frame:flex group-data-[give~=chips]/frame:overflow-x-auto group-data-[give~=chips]/frame:overscroll-x-contain group-data-[give~=chips]/frame:[scrollbar-width:none]",
  /** Every answer, under each other. The only part of the screen that may ever scroll. */
  all: "grid shrink-0 auto-rows-max grid-cols-1 gap-1.5 group-data-[give~=chips]/frame:grid-cols-2 group-data-[give~=status]/frame:gap-1 group-data-[give~=list]/frame:min-h-[96px] group-data-[give~=list]/frame:shrink group-data-[give~=list]/frame:overflow-y-auto",
  typing: `${CHIPS_LIST} group-data-[give~=found]/frame:hidden`,
} as const;

const ROW = {
  play: "min-h-[44px] px-3 py-1.5 text-[17px] group-data-[give~=small]/frame:min-h-[38px] group-data-[give~=chips]/frame:min-h-[34px] group-data-[give~=chips]/frame:max-w-[min(300px,100%)] group-data-[give~=chips]/frame:shrink-0 group-data-[give~=chips]/frame:px-2.5 group-data-[give~=chips]/frame:py-1 group-data-[give~=chips]/frame:text-[15px]",
  all: "min-h-[40px] px-3.5 py-1 text-[17px] group-data-[give~=chips]/frame:min-h-[34px] group-data-[give~=chips]/frame:px-2.5 group-data-[give~=status]/frame:min-h-[28px] group-data-[give~=status]/frame:py-px group-data-[give~=chips]/frame:text-[15px]",
  typing: CHIP,
} as const;

/**
 * The answers on the board and their points, in the order they joined. How many are left to find is never shown or hinted
 * at (docs/crowd-sourced-phone-clarity-plan.md P1, P10).
 */
export const FoundAnswers = ({ groups, as, over = false }: { groups: StageGroup[]; as: keyof typeof LIST; /** Everything is out: none of them is news. */ over?: boolean }) =>
  groups.length ? (
    <ul data-found={as} aria-label="On the board" className={LIST[as]}>
      {groups.map(({ key, label, points, latest, found }) => (
        <li
          key={key}
          data-fx={`label-${key}`}
          data-latest={(latest && !over) || undefined}
          className={`flex items-center justify-between gap-2 rounded-xl border-2 font-extrabold leading-[1.1] ${ROW[as]} ${label.length > WIDE && as !== "typing" ? "col-span-full" : ""} ${
            // The newest is the one to see, so it comes first where they don't all fit.
            latest && !over ? `${THEME.found.latest} ${as === "typing" ? "order-first" : "group-data-[give~=chips]/frame:order-first"}` : found ? THEME.found.row : THEME.found.nobody
          }`}
        >
          <span className="min-w-0 break-words">{label}</span>
          <span data-fx={`count-${key}`} className={`shrink-0 font-black tabular-nums ${found ? THEME.accent : ""}`}>
            {points}
          </span>
        </li>
      ))}
    </ul>
  ) : null;
