import type { Words } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** The one line that says what is happening, and a smaller one that says what comes of it. Read out by `Announcer`. */
export const Headline = ({ words }: { words: Pick<Words, "headline" | "sub" | "tone"> }) =>
  words.headline ? (
    <div data-fx="headline" className="flex shrink-0 flex-col items-center gap-0.5 text-center">
      <p
        className={`text-balance font-black leading-[1.1] ${words.headline.length > 26 ? "text-[18px] min-[380px]:text-[22px]" : "text-[20px] min-[380px]:text-[28px]"} ${THEME.tone[words.tone]}`}
      >
        {words.headline}
      </p>
      {words.sub ? <p className={`text-balance text-[15px] font-bold leading-[20px] min-[380px]:text-[16px] ${THEME.sub}`}>{words.sub}</p> : null}
    </div>
  ) : null;
