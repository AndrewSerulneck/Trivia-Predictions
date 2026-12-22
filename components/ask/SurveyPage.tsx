"use client";

// The public survey page, /ask (docs/crowd-sourced-plan.md S3), built from the approved S2 mockup (look A, D106, D107).
// One question on screen; the frame follows the visible part of the screen, so the keyboard never covers the question or
// the box.
import { Share } from "lucide-react";
import { BurstOverlay } from "@/components/ask/BurstOverlay";
import { CrowdPanel } from "@/components/ask/CrowdPanel";
import { BUTTON, Dots, GAP, Question, useReducedMotion } from "@/components/ask/SurveyQuestion";
import { type Survey, useSurvey } from "@/components/ask/useSurvey";
import { useGameFrame } from "@/components/crowd-sourced/useGameFrame";
import { SURVEY_COPY as COPY } from "@/lib/crowdSourced/survey/page";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

const TITLE = "text-[clamp(30px,9.7vw,38px)] font-black leading-[1.08] tracking-tight";
const BODY = `text-[clamp(15px,4.4vw,17px)] font-semibold leading-snug ${THEME.muted}`;
/** The screens that aren't a question: the words sit at the bottom, under a tall crowd. */
const BOTTOM = `flex grow flex-col justify-end ${GAP}`;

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
