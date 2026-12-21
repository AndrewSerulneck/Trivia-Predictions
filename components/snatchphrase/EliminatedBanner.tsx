import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.snatchphrase;

/** A wrong guess: out until the next puzzle. Sits where Submit was, so nothing moves. */
export const EliminatedBanner = () => (
  <p role="status" className={`flex min-h-[52px] w-full items-center justify-center text-[17px] font-black ${THEME.out}`}>
    Out this round.
  </p>
);
