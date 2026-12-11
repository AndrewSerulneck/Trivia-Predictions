"use client";

// What the survey page does (docs/crowd-sourced-plan.md S3). The server decides everything; this holds the sitting on
// screen and turns each reply into the next question and its reward moment (D98, D107).
import { useCallback, useEffect, useRef, useState } from "react";
import { type Reply, type ServedQuestion, answerRequest, nextRequest, startRequest, wait } from "@/components/ask/api";
import type { Moment, MomentKind } from "@/components/ask/scene";
import { type Result, SURVEY_COPY, SURVEY_PAGE as PAGE, hasWords, resultOf, shareLink } from "@/lib/crowdSourced/survey/page";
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
  marks: Mark[];
  draft: string;
  /** The last question's result, shown while the next one is asked. */
  result: (Result & { id: number }) | null;
  /** On the end screen: the milestone reached on the sitting's last answer. */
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
  marks: [],
  draft: "",
  result: null,
  reached: null,
  busy: false,
  failed: null,
  moment: { id: 1, kind: "intro", count: 26, ms: PAGE.introMs, done: false },
  burst: null,
  copied: false,
  link: null,
};

export const useSurvey = () => {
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

  const patch = useCallback((change: Partial<SurveyState>) => {
    now.current = { ...now.current, ...change };
    setState(now.current);
  }, []);

  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
  }, []);

  const moment = (kind: MomentKind, count = 0, ms: number = PAGE.momentMs): Moment => {
    momentId.current += 1;
    return { id: momentId.current, kind, count, ms, done: false };
  };

  /** A sitting from the server; none left means every question is answered. */
  const open = (reply: Reply): void => {
    const questions = reply.body.questions ?? [];
    person.current.sitting = reply.body.sitting ?? "";
    person.current.answered = reply.body.answered ?? 0;
    clock.current.served = Date.now();
    const fresh = { index: 0, marks: questions.map((): Mark => ""), draft: "", result: null, reached: null, failed: null, burst: null };
    patch(questions.length
      ? { ...fresh, screen: "question", questions, moment: moment("none", 0, 0) }
      : { ...fresh, screen: "done", questions, moment: moment("all", 0, 0) });
  };

  /** Finds or makes the person. Only ever after "I'm 18 or older" has been tapped. */
  const join = async (): Promise<void> => {
    const params = new URLSearchParams(window.location.search);
    const reply = await startRequest({
      adult: true, s: params.get("s") ?? undefined, r: params.get("r") ?? undefined, website: trap.current,
    });
    if (reply.status === 200 && reply.body.ok) {
      person.current.code = reply.body.code ?? "";
      open(reply);
    } else if (reply.status === 404 || reply.status >= 500) {
      patch({ screen: "off", moment: moment("none", 0, 0), burst: null });
    } else {
      patch({ failed: now.current.screen === "welcome" ? "start" : now.current.screen === "end" ? "more" : "answer" });
    }
  };

  /** One request at a time: a second tap while one is out does nothing. */
  const guard = async (run: () => Promise<void>): Promise<void> => {
    if (sending.current) return;
    sending.current = true;
    patch({ busy: true, failed: null });
    try {
      await run();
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

  /** The question is saved: its moment, then the next question or the end of the sitting. */
  const advance = (reply: Reply, text: string, skip: boolean): void => {
    const { same, total } = reply.body;
    const result: Result = skip || reply.body.skipped
      ? { kind: "skip" }
      : typeof same === "number" && typeof total === "number" ? resultOf(text, same, total) : { kind: "plain", text };
    const counted = result.kind === "common" || result.kind === "rare" || result.kind === "first";
    if (counted) person.current.answered += 1;
    const reached = counted && PAGE.milestones.includes(person.current.answered) ? person.current.answered : null;

    const { index, questions } = now.current;
    const marks = [...now.current.marks];
    marks[index] = result.kind === "skip" ? "s" : "a";

    if (index + 1 >= questions.length) {
      haptic("success");
      const everyone = moment("all", 0, PAGE.endCrowdMs);
      patch({ screen: "end", marks, draft: "", result: null, reached, moment: everyone, burst: { kind: "ten", id: everyone.id } });
      return;
    }
    const played = moment(result.kind === "plain" ? "none" : result.kind, "count" in result ? result.count : 0);
    patch({
      index: index + 1, marks, draft: "", result: { ...result, id: played.id }, moment: played,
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
        advance(reply, text, skip);
      } else if (reply.status === 401) {
        await join();
      } else if (code === "unknown_question" && index + 1 < questions.length) {
        // Switched off or deleted while it was on screen: on to the next one of this sitting, like a skip.
        advance(reply, text, true);
      } else if (code === "stale" || code === "unknown_question") {
        // The sitting ran out (a day old), or nothing is left of it: fresh questions.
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
