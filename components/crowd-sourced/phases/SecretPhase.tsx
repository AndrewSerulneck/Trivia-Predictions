"use client";

import { useState } from "react";
import { AnswerBox } from "@/components/crowd-sourced/AnswerBox";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";

/** The Tip-Off and Closing Time: a secret answer from whoever is asked, seen by nobody until it is judged. */
export const SecretPhase = ({ game, onSubmit }: PhaseProps) => {
  const [text, setText] = useState("");
  return game.me?.canSubmit ? <AnswerBox kind="answer" placeholder="Your secret answer" text={text} onText={setText} onSend={onSubmit} /> : null;
};
