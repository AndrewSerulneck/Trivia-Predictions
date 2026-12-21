import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.snatchphrase;

// An example for the cards only, never a puzzle.
const CARDS: ReadonlyArray<{ rows: ReadonlyArray<ReadonlyArray<[string, "hidden" | "revealed" | "typed" | "won"]>>; chip?: string }> = [
  {
    rows: [
      [["Y", "revealed"], ["", "hidden"], ["U", "revealed"]],
      [["", "hidden"], ["O", "revealed"], ["T", "revealed"]],
      [["", "hidden"], ["", "hidden"]],
    ],
  },
  {
    rows: [
      [["Y", "revealed"], ["O", "typed"], ["U", "revealed"]],
      [["G", "typed"], ["O", "revealed"], ["T", "revealed"]],
      [["I", "typed"], ["T", "typed"]],
    ],
  },
  {
    rows: [
      [["Y", "won"], ["O", "won"], ["U", "won"]],
      [["G", "won"], ["O", "won"], ["T", "won"]],
      [["I", "won"], ["T", "won"]],
    ],
    chip: "+15",
  },
];

/** Sized from the card's art box (a size container), so the words above always come first. */
export const SnatchphraseTutorialArt = ({ stepIndex }: { stepIndex: number }) => {
  const card = CARDS[stepIndex] ?? CARDS[0];
  return (
    <div aria-hidden="true" className="flex flex-col items-center gap-[2cqh]">
      {card.rows.map((row, rowIndex) => (
        <div key={rowIndex} className="flex gap-[1.5cqw]">
          {row.map(([letter, look], index) => (
            <span
              key={index}
              className={`flex h-[min(21cqh,24cqw)] w-[min(17cqh,19.4cqw)] items-center justify-center rounded-md text-[max(14px,min(12cqh,13.5cqw))] font-black leading-none ${look === "hidden" ? THEME.blank : THEME[look]}`}
            >
              {letter}
            </span>
          ))}
        </div>
      ))}
      {card.chip ? <span className={`text-[max(14px,min(13cqh,15cqw))] font-black leading-none ${THEME.accent}`}>{card.chip}</span> : null}
    </div>
  );
};
