"use client";

// The survey pop up on Venue Home (docs/player-survey-invite-plan.md Phase 2): an invite over a dimmed page that grows
// to fill the screen on "Yes". PlayerSurveyInviteGate decides when it opens; this is loaded only then.
import { X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BurstOverlay } from "@/components/ask/BurstOverlay";
import { CrowdPanel } from "@/components/ask/CrowdPanel";
import { BUTTON, Dots, GAP, Question, useReducedMotion } from "@/components/ask/SurveyQuestion";
import { type FinishedScreen, useSurvey } from "@/components/ask/useSurvey";
import { useGameFrame } from "@/components/crowd-sourced/useGameFrame";
import { useNativeBackHandler } from "@/components/navigation/nativeBackButton";
import { INVITE_THANKS_MS, SURVEY_INVITE_COPY as COPY, recordInvite } from "@/lib/crowdSourced/survey/invite";
import { SURVEY_COPY } from "@/lib/crowdSourced/survey/page";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { setScrollLock } from "@/lib/scrollLock";
import { setSurveyInviteOpen } from "@/lib/venueHomeAdGate";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

const SCROLL_LOCK = "survey-invite";

export const PlayerSurveyInvite = ({ source, onClose }: { source: "player-web" | "player-app"; onClose: () => void }) => {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [thanks, setThanks] = useState(false);
  const compact = useGameFrame();
  const reduce = useReducedMotion();

  const onFinished = useCallback(
    (screen: FinishedScreen, answered: number) => {
      // Switched off, or an empty first list: what a suspected bot is told. Close, and keep nothing more.
      if (screen === "off" || (screen === "done" && answered === 0)) {
        onClose();
        return;
      }
      recordInvite(screen === "done" ? "none-left" : "finished", Date.now());
      setThanks(true);
    },
    [onClose],
  );
  const survey = useSurvey({ run: RULES.inviteRun, source, retryStart: true, onFinished });
  const { state } = survey;
  const asking = !thanks && state.screen === "question";
  const invited = !thanks && state.screen === "welcome";
  const full = !invited;
  /** They got as far as the questions, so an iPhone's keyboard may have scrolled Venue Home behind them. */
  const asked = useRef(false);
  useEffect(() => {
    if (full) asked.current = true;
  }, [full]);

  /** "Not now" before the questions; closing part-way keeps the answers given and counts as finishing (P10). */
  const dismiss = useCallback(() => {
    if (!thanks) recordInvite(invited ? "not-now" : "finished", Date.now());
    onClose();
  }, [invited, thanks, onClose]);

  useNativeBackHandler("overlay", dismiss);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss]);

  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    setSurveyInviteOpen(true);
    // "popup" pins the page and puts it back; "modal" doesn't stop an iPhone's keyboard from scrolling it.
    setScrollLock(SCROLL_LOCK, true, "popup");
    return () => {
      setSurveyInviteOpen(false);
      setScrollLock(SCROLL_LOCK, false);
      // Back to the games, wherever the page was.
      if (asked.current) window.scrollTo(0, 0);
      from?.focus?.({ preventScroll: true });
    };
  }, []);

  // Into the dialog on opening, and again when the button that had the focus is gone.
  useEffect(() => {
    dialog.current?.focus({ preventScroll: true });
  }, [state.screen, thanks]);

  useEffect(() => {
    if (!thanks) return;
    const timer = setTimeout(onClose, INVITE_THANKS_MS);
    return () => clearTimeout(timer);
  }, [thanks, onClose]);

  return createPortal(
    <div
      data-tp-scroll-lock="active"
      className="fixed inset-x-0 top-[var(--cs-top,0px)] z-[1700] flex h-[var(--cs-height,100dvh)] flex-col justify-end"
    >
      {/* The dim covers the whole screen, the part behind the keyboard too. A tap on it does nothing. */}
      <div aria-hidden="true" className="fixed inset-0 bg-slate-950/70 motion-safe:animate-ask-fade" />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby={invited || thanks ? titleId : undefined}
        aria-label={invited || thanks ? undefined : COPY.title}
        className={`relative flex min-h-0 basis-auto flex-col overflow-hidden outline-none motion-safe:animate-ask-in motion-safe:transition-[flex-grow] motion-safe:duration-300 motion-reduce:animate-ask-fade ${full ? "grow" : "grow-0 rounded-t-[24px]"} ${THEME.page}`}
      >
        <div className="min-h-0 grow overflow-y-auto overflow-x-hidden overscroll-contain">
          <div
            className={`mx-auto flex w-full max-w-md flex-col px-[clamp(14px,5.1vw,20px)] ${asking ? "h-full" : "min-h-full"} ${compact ? "gap-1.5 py-1" : `pb-[max(env(safe-area-inset-bottom),20px)] ${full ? "pt-[max(env(safe-area-inset-top),20px)]" : "pt-5"} ${GAP}`}`}
          >
            {invited ? (
              <>
                <h2 id={titleId} className="text-[clamp(24px,7.4vw,30px)] font-black leading-tight tracking-tight">
                  {COPY.title}
                </h2>
                <p className={`text-[clamp(15px,4.4vw,17px)] font-semibold leading-snug ${THEME.muted}`}>{COPY.line}</p>
                {state.failed === "start" ? (
                  <p role="alert" className={`text-[14px] font-bold ${THEME.error}`}>
                    {SURVEY_COPY.failed}
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={survey.start}
                  aria-busy={state.busy}
                  className={`${BUTTON} ${THEME.primary} ${state.busy ? "opacity-55" : ""}`}
                >
                  {state.failed === "start" ? SURVEY_COPY.retry : COPY.yes}
                </button>
                <button type="button" onClick={dismiss} className={`${BUTTON} ${THEME.quiet}`}>
                  {COPY.no}
                </button>
                <a href="/privacy" className={`flex min-h-[32px] items-center self-center px-3 text-footnote font-bold ${THEME.muted}`}>
                  {SURVEY_COPY.privacy}
                </a>
              </>
            ) : null}

            {asking ? (
              <>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="min-w-0 grow">
                    <Dots marks={state.marks} index={state.index} before={state.before} of={RULES.inviteRun} />
                  </div>
                  <button
                    type="button"
                    aria-label={COPY.close}
                    onClick={dismiss}
                    className={`-mr-2 flex h-8 w-8 shrink-0 items-center justify-center !p-0 ${THEME.quiet}`}
                  >
                    <X className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
                  </button>
                </div>
                {/* While a question is on screen the crowd is what gives way. */}
                <CrowdPanel
                  moment={state.moment}
                  reduce={reduce}
                  label="A crowd of 100 people"
                  className={compact ? "!min-h-0 shrink grow basis-0" : "!min-h-0 shrink basis-[calc(var(--cs-height,100dvh)*0.24)]"}
                  onTap={survey.skipMoment}
                />
                {/* For screen readers only: nothing about the answer is shown (D116). */}
                <p role="status" className="sr-only">
                  {state.last?.kind === "answer" ? SURVEY_COPY.saved : state.last?.kind === "skip" ? SURVEY_COPY.skipped : ""}
                </p>
                <Question survey={survey} compact={compact} reduce={reduce} />
              </>
            ) : null}

            {thanks ? (
              <button type="button" onClick={onClose} className={`flex grow flex-col items-center justify-center !border-0 bg-transparent ${GAP}`}>
                <span id={titleId} className="text-[clamp(30px,9.7vw,38px)] font-black leading-tight tracking-tight motion-safe:animate-ask-in motion-reduce:animate-ask-fade">
                  {COPY.thanks}
                </span>
              </button>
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
        {state.burst ? <BurstOverlay key={state.burst.id} burst={state.burst} reduce={reduce} onDone={survey.endBurst} /> : null}
      </div>
    </div>,
    document.body,
  );
};
