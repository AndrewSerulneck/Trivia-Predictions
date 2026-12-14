"use client";

import { useEffect, useState } from "react";
import { SURVEY_PAGE as PAGE } from "@/lib/crowdSourced/survey/page";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

/** Where each spark starts on the question's edge, and the way it flies. Fixed classes, so Tailwind sees every one. */
const SPARKS = [
  "left-1/2 top-0 rotate-[0deg]", "left-[92%] top-0 rotate-[45deg]", "left-full top-1/2 rotate-[90deg]", "left-[92%] top-full rotate-[135deg]",
  "left-1/2 top-full rotate-[180deg]", "left-[8%] top-full rotate-[225deg]", "left-0 top-1/2 rotate-[270deg]", "left-[8%] top-0 rotate-[315deg]",
];

/** A ring of sparks over the question as it pops in. Give it a new `key` for each answer; it removes itself. */
export const QuestionSparks = () => {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), PAGE.sparkMs);
    return () => clearTimeout(timer);
  }, []);
  if (gone) return null;
  return (
    <span data-sparks="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {SPARKS.map((spot, i) => (
        <span key={spot} className={`absolute block h-0 w-0 ${spot}`}>
          <span className={`absolute -left-[5px] -top-[5px] block h-[10px] w-[10px] rounded-full motion-safe:animate-ask-spark motion-reduce:hidden ${THEME.spark[i % 2]}`} />
        </span>
      ))}
    </span>
  );
};
