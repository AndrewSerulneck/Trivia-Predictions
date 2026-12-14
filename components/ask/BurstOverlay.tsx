"use client";

import { useEffect, useRef } from "react";
import { drawBurst, flyers, prepare } from "@/components/ask/scene";
import type { Burst } from "@/components/ask/useSurvey";
import { SURVEY_PAGE as PAGE } from "@/lib/crowdSourced/survey/page";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

/** With Reduce Motion the number still shows, this long. */
const STILL_MS = 900;

/** The bigger celebration: every 10 questions, and the number at 25, 50 and 100 answers. A tap ends it. */
export const BurstOverlay = ({ burst, reduce, onDone }: { burst: Burst; reduce: boolean; onDone: (id: number) => void }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const { id, kind } = burst;

  useEffect(() => {
    const full = kind === "ten" ? PAGE.tenBurstMs : PAGE.milestoneBurstMs;
    // Without motion the ten has nothing to show.
    const ms = reduce ? (kind === "ten" ? 0 : STILL_MS) : full;
    const timer = setTimeout(() => done.current(id), ms);
    let frame = 0;
    const element = canvas.current;
    if (element && !reduce) {
      const size = { w: element.clientWidth, h: element.clientHeight };
      const people = flyers(size, kind === "ten" ? 70 : 36, id);
      const from = performance.now();
      const draw = (at: number) => {
        const context = prepare(element, size.w, size.h);
        if (!context) return;
        drawBurst(context, size, people, at - from, full);
        if (at - from < full) frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    }
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [id, kind, reduce]);

  return (
    <button
      type="button"
      aria-label="Skip"
      data-burst={kind}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => onDone(id)}
      className="absolute inset-0 z-10 block h-full w-full !rounded-none !border-0 bg-transparent !p-0"
    >
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 block !h-full w-full" />
      {burst.kind === "milestone" ? (
        <>
          <span
            aria-hidden="true"
            className={`absolute left-1/2 top-[38%] -ml-[100px] -mt-[100px] h-[200px] w-[200px] rounded-full border-[6px] motion-safe:animate-ask-ring motion-reduce:hidden ${THEME.ring}`}
          />
          <span className="absolute inset-x-0 top-[38%] block -translate-y-1/2">
            <span className="flex flex-col items-center motion-safe:animate-ask-big motion-reduce:animate-ask-fade">
              <span className={`text-[104px] font-black leading-none tabular-nums ${THEME.accent}`}>{burst.n}</span>
              <span className="text-[20px] font-black">answers</span>
            </span>
          </span>
        </>
      ) : null}
    </button>
  );
};
