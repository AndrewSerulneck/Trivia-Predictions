"use client";

// A question on screen and the dots above it: shared by the survey page (/ask) and the Venue Home pop up.
import { useSyncExternalStore, type FormEvent } from "react";
import { QuestionSparks } from "@/components/ask/QuestionSparks";
import type { Survey, SurveyState } from "@/components/ask/useSurvey";
import { SURVEY_COPY as COPY, hasWords } from "@/lib/crowdSourced/survey/page";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

const REDUCE = "(prefers-reduced-motion: reduce)";

export const useReducedMotion = (): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia?.(REDUCE);
      query?.addEventListener("change", onChange);
      return () => query?.removeEventListener("change", onChange);
    },
    () => window.matchMedia?.(REDUCE).matches ?? false,
    () => false,
  );

export const GAP = "gap-[clamp(10px,3.6vw,14px)]";
export const BUTTON = "h-[clamp(46px,13.8vw,54px)] shrink-0 !rounded-[14px] px-4 text-[17px]";
const couldNotSave = ({ failed }: SurveyState): boolean => failed === "answer" || failed === "skip";

/** The dots are this ten; the number runs on through the run (D151). */
export const Dots = ({
  marks, index, before, of,
}: Pick<SurveyState, "marks" | "index" | "before"> & {
  /** The pop up stops at a known number, so it says "of". */
  of?: number;
}) => (
  <div className="flex h-6 shrink-0 items-center justify-between gap-3">
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {marks.map((mark, i) => (
        <span
          key={`${i}-${mark}`}
          className={`block h-2 w-2 rounded-full min-[380px]:h-[9px] min-[380px]:w-[9px] ${mark === "a" ? THEME.dot.answered : mark === "s" ? THEME.dot.skipped : THEME.dot.off} ${mark && i === index - 1 ? "motion-safe:animate-ask-dot motion-reduce:animate-ask-fade" : ""}`}
        />
      ))}
    </div>
    <span className={`text-footnote font-bold tabular-nums ${THEME.muted}`}>
      Question {before + index + 1}
      {of ? ` of ${of}` : null}
    </span>
  </div>
);

export const Question = ({ survey, compact, reduce }: { survey: Survey; compact: boolean; reduce: boolean }) => {
  const { state } = survey;
  const question = state.questions[state.index];
  const failed = couldNotSave(state);
  const ready = failed || hasWords(state.draft);
  // The first question of a sitting slides in; each one after an answer or a skip pops, with sparks after an answer.
  const entrance = state.last ? "motion-safe:animate-ask-q-pop" : "motion-safe:animate-ask-in";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    survey.submit();
  };
  return (
    <form onSubmit={submit} className={`flex shrink-0 flex-col ${GAP} ${compact ? "" : "grow"}`}>
      <div className="relative shrink-0">
        <h1
          key={question.id}
          className={`text-pretty text-[clamp(21px,6.7vw,26px)] font-black leading-tight tracking-tight ${entrance} motion-reduce:animate-ask-fade`}
        >
          {question.question}
        </h1>
        {state.last?.kind === "answer" && !reduce ? <QuestionSparks key={state.last.id} /> : null}
      </div>
      <input
        aria-label={COPY.placeholder}
        placeholder={COPY.placeholder}
        value={state.draft}
        maxLength={RULES.answerMax}
        onChange={(event) => survey.type(event.target.value)}
        autoComplete="off"
        enterKeyHint="send"
        className={`h-[clamp(46px,13.8vw,54px)] w-full shrink-0 px-4 !text-[18px] !font-bold ${THEME.field}`}
      />
      {failed ? (
        <p role="alert" className={`text-[14px] font-bold ${THEME.error}`}>
          {COPY.failed}
        </p>
      ) : null}
      <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="submit"
          aria-disabled={!ready}
          aria-busy={state.busy}
          // Taps the button without closing the keyboard.
          onPointerDown={(event) => event.preventDefault()}
          className={`grow ${BUTTON} ${THEME.primary} ${ready && !state.busy ? "" : "opacity-55"}`}
        >
          {failed ? COPY.retry : COPY.submit}
        </button>
        <button
          type="button"
          onPointerDown={(event) => event.preventDefault()}
          onClick={survey.skip}
          className={`${BUTTON} !px-[18px] !text-[16px] ${THEME.quiet}`}
        >
          {COPY.skip}
        </button>
      </div>
    </form>
  );
};
