import type { ReactNode } from "react";
import type { Words } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** The same line beside the clock, while the keyboard is up. The smaller line stays only when it says why to try again. */
export const TypingHeadline = ({ words, retry, filled = false }: { words: Pick<Words, "headline" | "sub" | "tone">; retry: boolean; /** On a panel in the team's colour, whose ink it takes. */ filled?: boolean }) => (
  <p data-fx="headline" className={`min-w-0 flex-1 text-pretty break-words text-[16px] font-black leading-[18px] ${words.headline.length > 26 ? "" : "min-[380px]:text-[20px] min-[380px]:leading-[22px]"} ${filled ? "" : THEME.tone[words.tone]}`}>
    {words.headline}
    {(retry || filled) && words.sub ? <span className={`block text-[15px] leading-[18px] ${filled ? "font-extrabold" : `font-bold ${THEME.sub}`}`}>{words.sub}</span> : null}
  </p>
);

/** The fewer the words, the larger. */
const sizeOf = (length: number): string =>
  length <= 22
    ? "text-[46px] group-data-[give~=small]/frame:text-[28px] group-data-[give~=status]/frame:text-[20px]"
    : length <= 48
      ? "text-[36px] group-data-[give~=small]/frame:text-[23px] group-data-[give~=status]/frame:text-[20px]"
      : "text-[26px] group-data-[give~=small]/frame:text-[20px] group-data-[give~=status]/frame:text-[18px]";

/** The one line that says what is happening, and a smaller one that says what comes of it. Read out by `Announcer`. */
export const Headline = ({ words, filled = false, clock = null }: { words: Pick<Words, "headline" | "sub" | "tone" | "foot">; filled?: boolean; /** Counts down after `foot.next`. */ clock?: ReactNode }) =>
  words.headline ? (
    <div data-fx="headline" className="flex max-w-full flex-col items-center gap-2 text-center group-data-[give~=status]/frame:gap-0.5">
      <p className={`w-full text-balance break-words font-black leading-[1.06] ${sizeOf(words.headline.length)} ${filled ? "" : THEME.tone[words.tone]}`}>{words.headline}</p>
      {words.sub ? (
        <p className={`w-full text-balance break-words text-[21px] leading-[1.25] group-data-[give~=small]/frame:text-[16px] group-data-[give~=status]/frame:text-[15px] ${filled ? "font-extrabold" : `font-bold ${THEME.sub}`}`}>{words.sub}</p>
      ) : null}
      {words.foot ? (
        // One line where it fits, two where it doesn't.
        <p className="flex w-full flex-wrap justify-center gap-x-3 text-[17px] font-black leading-[1.3] group-data-[give~=small]/frame:text-[15px]">
          <span>{words.foot.lead}</span>
          <span className={THEME.sub}>
            {words.foot.next} {clock}
          </span>
        </p>
      ) : null}
    </div>
  ) : null;
