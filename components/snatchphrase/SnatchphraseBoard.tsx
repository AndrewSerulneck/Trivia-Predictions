"use client";

import type { SnatchphraseBoardState } from "@/lib/snatchphraseBoard";
import { GAME_THEME } from "@/lib/themeTokens";
import type { SnatchphraseLayout } from "@/types";

const THEME = GAME_THEME.snatchphrase;

/**
 * One size for the whole board, set by its longest word, so a word never breaks and the narrowest phone (289px) still
 * fits it. Tiles may shrink a little more when punctuation makes a word wider still.
 */
export const tileSizeFor = (layout: SnatchphraseLayout): { tile: string; punct: string } => {
  const longest = Math.max(0, ...layout.map(({ word }) => word.length));
  if (longest <= 7) {
    return {
      tile: "h-[40px] w-[30px] text-[22px] min-[380px]:h-[48px] min-[380px]:w-[38px] min-[380px]:text-[28px]",
      punct: "text-[22px] min-[380px]:text-[28px]",
    };
  }
  if (longest <= 9) {
    return {
      tile: "h-[36px] w-[25px] text-[19px] min-[380px]:h-[44px] min-[380px]:w-[34px] min-[380px]:text-[24px]",
      punct: "text-[19px] min-[380px]:text-[24px]",
    };
  }
  return {
    tile: "h-[32px] w-[21px] text-[16px] min-[380px]:h-[40px] min-[380px]:w-[28px] min-[380px]:text-[20px]",
    punct: "text-[16px] min-[380px]:text-[20px]",
  };
};

/** Smaller tiles when the game's frame is very short (sideways with the keyboard up). Outside that frame, never. */
const SHORT_FRAME_TILE =
  "[@container(max-height:299px)]:h-[32px] [@container(max-height:299px)]:w-[24px] [@container(max-height:299px)]:text-[18px]";

/**
 * The tiles. Plain spans, not buttons: typing goes to one hidden field (TileKeyboardInput), and a tap here only moves the
 * cursor. Words wrap as wholes. `onTap` is called with null for a tap between tiles, so any tap opens the keyboard.
 */
export const SnatchphraseBoard = ({
  layout,
  board,
  editing,
  showTyped,
  won,
  onTap,
}: {
  layout: SnatchphraseLayout;
  board: SnatchphraseBoardState;
  /** The player can type: the cursor shows and taps move it. */
  editing: boolean;
  showTyped: boolean;
  /** The player solved it. */
  won: boolean;
  onTap?: (position: number | null) => void;
}) => {
  const size = tileSizeFor(layout);
  const spoken = layout
    .map(({ word }) =>
      word.map((cell) => (cell.kind === "punct" ? cell.ch : (board.revealed[cell.i] ?? (showTyped ? board.typed[cell.i] : null) ?? "blank"))).join(" "),
    )
    .join(", ");
  return (
    <div
      role="img"
      aria-label={`Puzzle: ${spoken}`}
      data-testid="snatchphrase-board"
      // Keeps the keyboard up: a tap must not take focus from the hidden field.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onTap?.(null)}
      className="flex w-full select-none flex-wrap items-center justify-center gap-x-4 gap-y-2 py-1 [perspective:600px] [@container(max-height:299px)]:gap-y-1"
    >
      {layout.map(({ word }, wordIndex) => (
        <span key={wordIndex} className="flex max-w-full items-center gap-[2px] min-[380px]:gap-[3px]">
          {word.map((cell, cellIndex) => {
            if (cell.kind === "punct") {
              return (
                <span key={`p${cellIndex}`} className={`min-w-0 shrink px-px font-black text-slate-50 ${size.punct}`}>
                  {cell.ch}
                </span>
              );
            }
            const revealed = board.revealed[cell.i] ?? null;
            const typed = showTyped ? (board.typed[cell.i] ?? null) : null;
            const look = won ? THEME.won : revealed ? THEME.revealed : typed ? THEME.typed : THEME.blank;
            const cursor = editing && board.cursor === cell.i ? THEME.cursor : "";
            return (
              <span
                // A new key when the letter arrives, so its flip plays once.
                key={`${cell.i}-${revealed ? "shown" : "hidden"}`}
                data-position={cell.i}
                data-state={revealed ? "revealed" : typed ? "typed" : "blank"}
                data-cursor={cursor ? "true" : undefined}
                onClick={(event) => {
                  event.stopPropagation();
                  onTap?.(cell.i);
                }}
                className={`flex min-w-0 shrink items-center justify-center rounded-md font-black leading-none ${size.tile} ${SHORT_FRAME_TILE} ${look} ${cursor} ${revealed ? "motion-safe:animate-snatchphrase-flip" : ""}`}
              >
                {revealed ?? typed ?? ""}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
};
