"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Sent } from "@/components/crowd-sourced/useCrowdSourcedGame";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { playMessage } from "@/lib/crowdSourced/words";
import { haptic } from "@/lib/haptics";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

export interface AnswerBoxProps {
  kind: "answer" | "idea";
  placeholder: string;
  text: string;
  onText: (text: string) => void;
  onSend: (text: string) => Promise<Sent>;
}

/** Where a player types. Keeps the words until the server has them, so a dropped connection loses nothing. */
export const AnswerBox = ({ kind, placeholder, text, onText, onSend }: AnswerBoxProps) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const sending = useRef(false);
  const ready = text.trim().length > 0 && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || sending.current) return;
    sending.current = true;
    setBusy(true);
    setMessage(null);
    haptic("commit");
    const refused = await onSend(text);
    sending.current = false;
    setBusy(false);
    if (refused === null) return onText("");
    if (refused) {
      haptic("warning");
      setMessage(playMessage(refused));
    }
  };

  const mine = kind === "answer";
  return (
    <div className="flex shrink-0 flex-col gap-1 group-data-[typing]/frame:order-1">
      <form onSubmit={(event) => void submit(event)} className="flex gap-2">
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={text}
          maxLength={RULES.answerMaxChars}
          onChange={(event) => onText(event.target.value)}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          className={`h-[52px] min-w-0 flex-1 px-3 !text-[17px] font-bold ${THEME.field} ${mine ? THEME.fieldMine : THEME.fieldIdea}`}
        />
        <button
          type="submit"
          disabled={!ready}
          aria-busy={busy}
          // Taps the button without closing the keyboard.
          onPointerDown={(event) => event.preventDefault()}
          className={`tp-player-hit-target tp-player-pressable h-[52px] shrink-0 whitespace-nowrap px-3.5 text-[17px] !font-black min-[380px]:px-5 ${mine && ready ? THEME.primary : THEME.inactive}`}
        >
          {mine ? "Lock it" : "Send"}
        </button>
      </form>
      <p role="alert" className="text-center text-[15px] font-bold text-slate-200 empty:hidden">
        {message}
      </p>
    </div>
  );
};
