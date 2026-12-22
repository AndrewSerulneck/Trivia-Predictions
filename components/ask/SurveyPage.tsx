"use client";

// The public survey page, /ask (docs/crowd-sourced-plan.md S3), built from the approved S2 mockup (look A, D106, D107).
// One question on screen; the frame follows the visible part of the screen, so the keyboard never covers the question or
// the box.
import { Share } from "lucide-react";
import { useSyncExternalStore, type FormEvent } from "react";
import { BurstOverlay } from "@/components/ask/BurstOverlay";
import { CrowdPanel } from "@/components/ask/CrowdPanel";
import { QuestionSparks } from "@/components/ask/QuestionSparks";
import { type Survey, type SurveyState, useSurvey } from "@/components/ask/useSurvey";
import { useGameFrame } from "@/components/crowd-sourced/useGameFrame";
import { SURVEY_COPY as COPY, hasWords } from "@/lib/crowdSourced/survey/page";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

const REDUCE = "(prefers-reduced-motion: reduce)";

const useReducedMotion = (): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia?.(REDUCE);
      query?.addEventListener("change", onChange);
      return () => query?.removeEventListener("change", onChange);
    },
    () => window.matchMedia?.(REDUCE).matches ?? false,
    () => false,
  );

const GAP = "gap-[clamp(10px,3.6vw,14px)]";
const BUTTON = "h-[clamp(46px,13.8vw,54px)] shrink-0 !rounded-[14px] px-4 text-[17px]";
const TITLE = "text-[clamp(30px,9.7vw,38px)] font-black leading-[1.08] tracking-tight";
const BODY = `text-[clamp(15px,4.4vw,17px)] font-semibold leading-snug ${THEME.muted}`;
/** The screens that aren't a question: the words sit at the bottom, under a tall crowd. */
const BOTTOM = `flex grow flex-col justify-end ${GAP}`;

const couldNotSave = ({ failed }: SurveyState): boolean => failed === "answer" || failed === "skip";

/** The dots are this ten; the number runs on through the run (D151). */
const Dots = ({ marks, index, before }: Pick<SurveyState, "marks" | "index" | "before">) => (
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
    </span>
  </div>
);

const Question = ({ survey, compact, reduce }: { survey: Survey; compact: boolean; reduce: boolean }) => {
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

const ShareButton = ({ survey }: { survey: Survey }) => (
  <>
    <button
      type="button"
      onClick={() => void survey.share()}
      className={`flex h-[clamp(53px,15.9vw,62px)] shrink-0 items-center justify-center gap-2.5 !rounded-2xl px-4 text-[19px] ${THEME.primary}`}
    >
      <Share className="h-[22px] w-[22px]" strokeWidth={2.4} aria-hidden="true" />
      {COPY.share}
    </button>
    {survey.state.link ? <p className="select-all break-all text-center text-footnote font-bold">{survey.state.link}</p> : null}
  </>
);

export const SurveyPage = () => {
  const survey = useSurvey();
  const compact = useGameFrame();
  const reduce = useReducedMotion();
  const { state } = survey;
  const asking = state.screen === "question";
  // While a question is on screen the crowd is what gives way: the question, the box and the buttons always fit.
  const height = asking
    ? compact ? "!min-h-0 shrink grow basis-0" : "!min-h-0 shrink basis-[calc(var(--cs-height,100dvh)*0.24)]"
    : compact ? "shrink-0 h-[calc(var(--cs-height,100dvh)*0.28)]" : "shrink-0 h-[calc(var(--cs-height,100dvh)*0.42)]";

  return (
    <div className={`fixed inset-x-0 top-[var(--cs-top,0px)] h-[var(--cs-height,100dvh)] overflow-hidden ${THEME.page}`}>
      <div className="h-full overflow-y-auto overflow-x-hidden overscroll-contain">
        <div
          className={`mx-auto flex w-full max-w-md flex-col px-[clamp(14px,5.1vw,20px)] ${asking ? "h-full" : "min-h-full"} ${compact ? "gap-1.5 py-1" : `pb-[max(env(safe-area-inset-bottom),20px)] pt-[max(env(safe-area-inset-top),20px)] ${GAP}`}`}
        >
          {asking ? <Dots marks={state.marks} index={state.index} before={state.before} /> : null}
          <CrowdPanel moment={state.moment} reduce={reduce} label="A crowd of 100 people" className={height} onTap={survey.skipMoment} />

          {asking ? (
            <>
              {/* For screen readers only: nothing about the answer is shown (D116). */}
              <p role="status" className="sr-only">
                {state.last?.kind === "answer" ? COPY.saved : state.last?.kind === "skip" ? COPY.skipped : ""}
              </p>
              <Question survey={survey} compact={compact} reduce={reduce} />
            </>
          ) : null}

          {state.screen === "welcome" ? (
            <div className={BOTTOM}>
              <h1 className={TITLE}>{COPY.headline}</h1>
              <p className={BODY}>{COPY.subline}</p>
              <button type="button" onClick={survey.start} aria-busy={state.busy} className={`${BUTTON} ${THEME.primary} ${state.busy ? "opacity-55" : ""}`}>
                {state.failed === "start" ? COPY.retry : COPY.adult}
              </button>
              <a href="/privacy" className={`flex min-h-[32px] items-center self-center px-3 text-footnote font-bold ${THEME.muted}`}>
                {COPY.privacy}
              </a>
            </div>
          ) : null}

          {state.screen === "end" ? (
            <div className={BOTTOM}>
              <h1 className={`${TITLE} motion-safe:animate-ask-in motion-reduce:animate-ask-fade`}>
                {state.reached ? `${state.reached} answers.` : `${state.before + state.index + 1} done.`}
              </h1>
              <p className={BODY}>{COPY.friends}</p>
              <ShareButton survey={survey} />
              <button type="button" onClick={survey.more} aria-busy={state.busy} className={`${BUTTON} ${THEME.outline} ${state.busy ? "opacity-55" : ""}`}>
                {state.failed === "more" ? COPY.retry : COPY.more}
              </button>
            </div>
          ) : null}

          {state.screen === "done" ? (
            <div className={BOTTOM}>
              <h1 className={TITLE}>{COPY.allDone}</h1>
              <ShareButton survey={survey} />
            </div>
          ) : null}

          {state.screen === "off" ? (
            <div className={`${BOTTOM} pb-6`}>
              <h1 className={TITLE}>{COPY.off}</h1>
            </div>
          ) : null}
        </div>
      </div>

      <input
        name="ht-extra"
        tabIndex={-1}
        aria-hidden="true"
        autoComplete="off"
        onChange={(event) => survey.setTrap(event.target.value)}
        className="absolute -left-[9999px] top-0 h-px w-px opacity-0"
      />

      {state.copied ? (
        <p role="status" className={`absolute bottom-7 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-[18px] py-2.5 text-[15px] font-extrabold motion-safe:animate-ask-fade ${THEME.toast}`}>
          {COPY.copied}
        </p>
      ) : null}
      {state.burst ? <BurstOverlay key={state.burst.id} burst={state.burst} reduce={reduce} onDone={survey.endBurst} /> : null}
    </div>
  );
};
