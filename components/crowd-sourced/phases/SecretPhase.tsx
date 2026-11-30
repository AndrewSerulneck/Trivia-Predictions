"use client";

import { useState } from "react";
import { AnswerBox } from "@/components/crowd-sourced/AnswerBox";
import { Headline } from "@/components/crowd-sourced/Headline";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";

/** The Tip-Off and Closing Time: a secret answer from whoever is asked, seen by nobody until it is judged. */
export const SecretPhase = ({ game, words, compact, onSubmit }: PhaseProps) => {
  const [text, setText] = useState("");
  const asked = Boolean(game.me?.canSubmit);
  return (
    <>
      {asked && compact ? null : <Headline words={words} />}
      {asked ? <AnswerBox kind="answer" placeholder="Your secret answer" text={text} onText={setText} onSend={onSubmit} /> : null}
    </>
  );
};
