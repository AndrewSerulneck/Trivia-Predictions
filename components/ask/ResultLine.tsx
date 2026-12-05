"use client";

import { useEffect, useState } from "react";
import { type Result, SURVEY_COPY, SURVEY_PAGE as PAGE, resultWords } from "@/lib/crowdSourced/survey/page";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

/** Counts up to `to`; at once when there is to be no motion. */
const useCountUp = (to: number, still: boolean): number => {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (still) return;
    let frame = 0;
    const from = performance.now();
    const step = (at: number) => {
      const q = Math.min(1, Math.max(0, (at - from) / PAGE.countUpMs));
      setShown(Math.round(to * (1 - (1 - q) ** 3)));
      if (q < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, still]);
  return still ? to : shown;
};

/** What you typed and how many said it. Give it a new `key` for each result, so it pops once. */
export const ResultLine = ({ result, still }: { result: Result; still: boolean }) => {
  const shown = useCountUp("count" in result ? result.count : 0, still);
  const line = "text-[clamp(14px,4.1vw,16px)] font-bold leading-snug";
  return (
    <span aria-hidden="true" className="flex w-full flex-col items-center gap-0.5 motion-safe:animate-ask-pop motion-reduce:animate-ask-fade">
      {result.kind !== "skip" && result.text ? (
        <span className={`max-w-full truncate text-[clamp(18px,5.6vw,22px)] font-black leading-snug ${THEME.accent}`}>
          “{result.text}”
        </span>
      ) : null}
      {"count" in result ? (
        <span className={line}>
          {resultWords(result)[0]}
          <span className={`font-black tabular-nums ${THEME.accent}`}>{shown}</span>
          {resultWords(result)[1]}
        </span>
      ) : null}
      {result.kind === "first" ? <span className={line}>{SURVEY_COPY.first}</span> : null}
      {result.kind === "skip" ? <span className={`${line} ${THEME.muted}`}>{SURVEY_COPY.skipped}</span> : null}
    </span>
  );
};
