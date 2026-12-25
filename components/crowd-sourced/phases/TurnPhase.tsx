"use client";

import { useState } from "react";
import { AnswerBox } from "@/components/crowd-sourced/AnswerBox";
import { Headline } from "@/components/crowd-sourced/Headline";
import { Ideas } from "@/components/crowd-sourced/Ideas";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";

/** A turn or the Swing: one player answers, their teammates send ideas, the other team thinks. */
export const TurnPhase = ({ game, words, compact, onSubmit, onSuggest }: PhaseProps) => {
  const [text, setText] = useState("");
  const { me } = game;
  const mine = Boolean(me?.canSubmit);
  const canHelp = !mine && (me?.suggestionsLeft ?? 0) > 0;
  return (
    <>
      {/* With the keyboard up the words are beside the clock. */}
      {compact ? null : <Headline words={words} />}
      <Ideas game={game} compact={compact} onPick={mine ? (idea) => setText(idea.text) : undefined} />
      {mine ? <AnswerBox kind="answer" placeholder="Type your answer" text={text} onText={setText} onSend={onSubmit} /> : null}
      {canHelp ? <AnswerBox kind="idea" placeholder="Send an idea" text={text} onText={setText} onSend={onSuggest} /> : null}
    </>
  );
};
