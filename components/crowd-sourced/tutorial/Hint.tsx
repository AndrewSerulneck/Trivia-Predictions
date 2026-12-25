"use client";

import { useEffect, useState } from "react";
import { CROWD_SOURCED_HINTS, type CrowdSourcedHint } from "@/lib/crowdSourced/howToPlay";
import { hasLearned, markLearned } from "@/lib/crowdSourced/learned";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** One line, the first time. It stays for as long as it is mounted, and never comes back. Key it by `hint`. */
export const Hint = ({ hint, hidden = false }: { hint: CrowdSourcedHint; hidden?: boolean }) => {
  const [first] = useState(() => !hasLearned(`hint:${hint}`));
  // Counted only once it has been seen: with the keyboard up there's no room for it.
  useEffect(() => {
    if (first && !hidden) markLearned(`hint:${hint}`);
  }, [first, hidden, hint]);
  return first && !hidden ? (
    <p data-hint={hint} className={`shrink-0 group-data-[give~=chips]/frame:hidden rounded-xl border border-lime-300/50 px-3 py-1.5 text-balance text-center text-[14px] font-extrabold leading-[18px] ${THEME.accent}`}>
      {CROWD_SOURCED_HINTS[hint]}
    </p>
  ) : null;
};
