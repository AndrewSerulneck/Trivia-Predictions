"use client";

// What the survey page does (docs/crowd-sourced-plan.md S3). The server decides everything; this holds the sitting on
// screen and turns each reply into the next question and its reward moment (D98, D107).
import { useCallback, useEffect, useRef, useState } from "react";
import { type Reply, type ServedQuestion, answerRequest, nextRequest, startRequest, wait } from "@/components/ask/api";
import type { Moment, MomentKind } from "@/components/ask/scene";
import { SURVEY_COPY, SURVEY_PAGE as PAGE, hasWords, shareLink } from "@/lib/crowdSourced/survey/page";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { haptic } from "@/lib/haptics";
import { sharePayload } from "@/lib/nativeShare";

export type Screen = "welcome" | "question" | "end" | "done" | "off";
export type Mark = "" | "a" | "s";
export type Failure = "start" | "answer" | "skip" | "more";
export type Burst = { kind: "ten"; id: number } | { kind: "milestone"; id: number; n: number };

export interface SurveyState {
  screen: Screen;
  questions: ServedQuestion[];
  index: number;
  /** Questions of this run that came before `questions` (D151). */
  before: number;
  marks: Mark[];
  draft: string;
  /** How the last question ended, while the next one is asked: it pops in, with sparks after an answer. `plain` is a quiet refusal. */
  last: { id: number; kind: "answer" | "skip" | "plain" } | null;
  /** On the end screen: the milestone reached on the run's last answer. */
  reached: number | null;
  busy: boolean;
  failed: Failure | null;
  moment: Moment;
  burst: Burst | null;
  copied: boolean;
  /** Shown to copy by hand, when the phone can neither share nor copy. */
  link: string | null;
}

const INITIAL: SurveyState = {
  screen: "welcome",
  questions: [],
  index: 0,
  before: 0,
  marks: [],
  draft: "",
  last: null,
  reached: null,
  busy: false,
  failed: null,
  moment: { id: 1, kind: "intro", count: 26, ms: PAGE.introMs, done: false },
  burst: null,
  copied: false,
  link: null,
};

/** The screens with no question left to ask: the run is done, nothing is left at all, or the survey is switched off. */
export type FinishedScreen = Extract<Screen, "end" | "done" | "off">;

export interface SurveyOptions {
  /** Questions in a row before it stops, skips included. */
  run?: number;
  /** The tag for where this person came from. Without it, the page's link says (`s`, and whose share link it was, `r`). */
  source?: string;
  /** A start the server fails (5xx) offers another try. Without it the page says the survey is off. */
  retryStart?: boolean;
  /**
   * `answered`: the person's answers ever, as far as the server has said. "done" with 0 is not somebody who has answered
   * everything: it is what a suspected bot is told.
   */
  onFinished?: (screen: FinishedScreen, answered: number) => void;
}

const isFinished = (screen: Screen): screen is FinishedScreen => screen === "end" || screen === "done" || screen === "off";

/** With no options it is the /ask page. */
export const useSurvey = ({ run = RULES.run, source, retryStart = false, onFinished }: SurveyOptions = {}) => {
  const [state, setState] = useState<SurveyState>(INITIAL);
  // What the next tap acts on, always current: a reply can arrive between a render and a tap.
  const now = useRef<SurveyState>(INITIAL);
  const sending = useRef(false);
  const person = useRef({ code: "", answered: 0, sitting: "" });
  const clock = useRef({ served: 0, sent: 0 });
  const momentId = useRef(INITIAL.moment.id);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The hidden field only a form-filling bot would touch. */
  const trap = useRef("");

  const finished = useRef(onFinished);
  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  const patch = useCallback((change: Partial<SurveyState>) => {
    const from = now.current.screen;
    now.current = { ...now.current, ...change };
    setState(now.current);
    const { screen } = now.current;
    if (screen !== from && isFinished(screen)) finished.current?.(screen, person.current.answered);
  }, []);

  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
  }, []);

  const moment = (kind: MomentKind, count = 0, ms: number = PAGE.momentMs): Moment => {
    momentId.current += 1;
    return { id: momentId.current, kind, count, ms, done: false };
  };

  /** Questions of this run already behind the person: none, unless one is on screen. */
  const behind = (): number => (now.current.screen === "question" ? now.current.before + now.current.index : 0);

  /** A sitting from the server; none left means every question is answered. `played`: how the last question ended, mid-run. */
  const open = (reply: Reply, before = behind(), played: Partial<SurveyState> = {}): void => {
    const questions = reply.body.questions ?? [];
    person.current.sitting = reply.body.sitting ?? "";
    person.current.answered = reply.body.answered ?? 0;
    clock.current.served = Date.now();
    const fresh = { index: 0, before, marks: questions.map((): Mark => ""), draft: "", last: null, reached: null, failed: null, burst: null };
    patch(questions.length
      ? { ...fresh, screen: "question", questions, moment: moment("none", 0, 0), ...played }
      : { ...fresh, screen: "done", questions, moment: moment("all", 0, 0) });
  };

  /** Finds or makes the person. Only ever after "I'm 18 or older" has been tapped. */
  const join = async (): Promise<void> => {
    const link = new URLSearchParams(source === undefined ? window.location.search : "");
    const reply = await startRequest({
      adult: true, s: source ?? link.get("s") ?? undefined, r: link.get("r") ?? undefined, website: trap.current,
    });
    if (reply.status === 200 && reply.body.ok) {
      person.current.code = reply.body.code ?? "";
      open(reply);
    } else if (reply.status === 404 || (reply.status >= 500 && !retryStart)) {
      patch({ screen: "off", moment: moment("none", 0, 0), burst: null });
    } else {
      patch({ failed: now.current.screen === "welcome" ? "start" : now.current.screen === "end" ? "more" : "answer" });
    }
  };

  /** One request at a time: a second tap while one is out does nothing. */
  const guard = async (task: () => Promise<void>): Promise<void> => {
    if (sending.current) return;
    sending.current = true;
    patch({ busy: true, failed: null });
    try {
      await task();
    } finally {
      sending.current = false;
      patch({ busy: false });
    }
  };

  const more = async (): Promise<void> => {
    const reply = await nextRequest();
    if (reply.status === 200 && reply.body.ok) open(reply);
    else if (reply.status === 401) await join();
    else if (reply.status === 404) patch({ screen: "off", moment: moment("none", 0, 0), burst: null });
    else patch({ failed: now.current.screen === "end" ? "more" : "answer" });
  };

  /**
   * The question is saved: its moment, then the next question. After a sitting's last one, the next sitting comes by
   * itself (D151); the end screen shows once the run is done, or if no more questions could be fetched.
   */
  const advance = async (reply: Reply, skip: boolean): Promise<void> => {
    const skipped = skip || reply.body.skipped === true;
    const counted = !skipped && reply.body.saved === true;
    if (counted) person.current.answered += 1;
    const reached = counted && PAGE.milestones.includes(person.current.answered) ? person.current.answered : null;

    const { index, questions } = now.current;
    const marks = [...now.current.marks];
    marks[index] = skipped ? "s" : "a";

    const ending = () => {
      const played = moment(skipped ? "skip" : counted ? "cheer" : "none");
      return { played, last: { id: played.id, kind: skipped ? "skip" : counted ? "answer" : "plain" } as const };
    };

    const passed = now.current.before + index + 1;
    const last = index + 1 >= questions.length;
    if (last && passed < run) {
      patch({ marks });
      const next = await nextRequest();
      if (next.status === 200 && next.body.ok) {
        haptic("success");
        const { played, last: ended } = ending();
        open(next, passed, {
          last: ended, moment: played,
          burst: reached ? { kind: "milestone", id: played.id, n: reached } : { kind: "ten", id: played.id },
        });
        return;
      }
    }
    if (last || passed >= run) {
      haptic("success");
      const everyone = moment("all", 0, PAGE.endCrowdMs);
      patch({ screen: "end", marks, draft: "", last: null, reached, moment: everyone, burst: { kind: "ten", id: everyone.id } });
      return;
    }
    const { played, last: ended } = ending();
    patch({
      index: index + 1, marks, draft: "", last: ended, moment: played,
      burst: reached ? { kind: "milestone", id: played.id, n: reached } : null,
    });
  };

  const send = async (skip: boolean): Promise<void> => {
    const { questions, index, draft } = now.current;
    const question = questions[index];
    const text = draft.trim();
    if (!question || (!skip && !hasWords(text))) return;
    await guard(async () => {
      if (!skip) {
        haptic("selection");
        const early = Math.max(clock.current.served, clock.current.sent) + PAGE.sendGapMs - Date.now();
        if (early > 0) await wait(early);
      }
      const base = { sitting: person.current.sitting, questionId: question.id, website: trap.current };
      const reply = await answerRequest(skip ? { ...base, skip: true } : { ...base, answer: text });
      const { code } = reply.body;
      if (reply.status === 200 && reply.body.ok) {
        clock.current.sent = Date.now();
        await advance(reply, skip);
      } else if (reply.status === 401) {
        await join();
      } else if (code === "unknown_question") {
        // Switched off or deleted while it was on screen: on to the next one, like a skip.
        await advance(reply, true);
      } else if (code === "stale") {
        // The sitting ran out (a day old): fresh questions.
        await more();
      } else if (reply.status === 404) {
        patch({ screen: "off", moment: moment("none", 0, 0), burst: null });
      } else {
        patch({ failed: skip ? "skip" : "answer" });
      }
    });
  };

  return {
    state,
    setTrap: (value: string) => {
      trap.current = value;
    },
    start: () => void guard(join),
    more: () => void guard(more),
    submit: () => void send(now.current.failed === "skip" && !hasWords(now.current.draft)),
    skip: () => void send(true),
    type: (draft: string) => {
      // While an answer is on its way the box keeps it, and the keyboard stays up.
      if (!sending.current) patch({ draft });
    },
    skipMoment: () => patch({ moment: { ...now.current.moment, done: true } }),
    endBurst: (id: number) => {
      if (now.current.burst?.id === id) patch({ burst: null });
    },
    share: async (): Promise<void> => {
      const url = shareLink(person.current.code);
      const outcome = await sharePayload({ title: SURVEY_COPY.headline, text: SURVEY_COPY.headline, url });
      if (outcome === "failed") patch({ link: url });
      if (outcome !== "copied") return;
      patch({ copied: true });
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => patch({ copied: false }), PAGE.toastMs);
    },
  };
};

export type Survey = ReturnType<typeof useSurvey>;
