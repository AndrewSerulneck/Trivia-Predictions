"use client";

import { useState, type FormEvent } from "react";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { shapeTeamName } from "@/lib/crowdSourced/teamName";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** The box where the first player on a side names it (D144). It never holds up the game. */
export const NameTeam = ({
  initial,
  focus,
  busy,
  onSave,
}: {
  initial: string;
  focus: boolean;
  busy: boolean;
  /** Says why when the name wasn't taken. */
  onSave: (name: string) => Promise<string | null>;
}) => {
  const [text, setText] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const ready = shapeTeamName(text) !== "" && !busy;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setMessage(null);
    setMessage(await onSave(text));
  };
  return (
    <form onSubmit={(event) => void save(event)} className="flex shrink-0 flex-col gap-1.5">
      <label htmlFor="crowd-sourced-team-name" className="text-[15px] font-extrabold">
        Name your team
      </label>
      <div className="flex gap-2">
        <input
          id="crowd-sourced-team-name"
          value={text}
          maxLength={RULES.teamNameMaxChars}
          autoFocus={focus}
          autoComplete="off"
          enterKeyHint="done"
          onFocus={(event) => event.target.select()}
          // iPhones drop the selection when the finger lifts.
          onMouseUp={(event) => event.preventDefault()}
          onChange={(event) => setText(event.target.value)}
          className={`min-h-[48px] min-w-0 flex-1 px-3 text-[17px] font-extrabold ${THEME.field} ${THEME.fieldIdea}`}
        />
        <button
          type="submit"
          disabled={!ready}
          className={`tp-player-hit-target tp-player-pressable min-h-[48px] shrink-0 px-4 text-[16px] !font-black ${ready ? THEME.primary : THEME.inactive}`}
        >
          Save
        </button>
      </div>
      <p role="alert" className="text-center text-[15px] font-bold text-slate-200 empty:hidden">
        {message}
      </p>
    </form>
  );
};
