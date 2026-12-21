"use client";

import { useState } from "react";
import { useFxMoment } from "@/components/venue-screen/fx/useFx";
import { layoutLetterCount, type SnatchphraseLayout } from "@/lib/snatchphraseNormalize";
import { SCREEN_COLORS, withAlpha } from "@/lib/venueScreenBrand";
import type { SnatchphrasePuzzlePublic } from "@/types";

// The Snatchphrase board on the venue TV (docs/snatchphrase-plan.md Phase 4.2). Only the letters in `puzzle.revealed`
// are drawn. A letter flips in once, claimed per puzzle and step (`useFxMoment`), so a poll or a reload never
// replays it. Canvas px (2304×1296); a board too tall for its slot is scaled by the screen's AutoScaleToFit.
// The flip is a CSS animation, not framer: ScreenTransition's `initial={false}` would cancel a framer entrance on the
// first puzzle shown.

/** One tile size for the whole board: bigger when every word is short. Content rules cap a word at 11 letters. */
export const tvTileSize = (layout: SnatchphraseLayout): { width: number; height: number; font: number } => {
  const longest = Math.max(0, ...layout.map((word) => word.word.length));
  return longest <= 8 && layoutLetterCount(layout) <= 14
    ? { width: 188, height: 240, font: 150 }
    : { width: 150, height: 198, font: 120 };
};

const FLIP_STAGGER_MS = 60;

type Seen = { count: number; positions: Set<number>; fresh: number[] };

export const TvSnatchphraseBoard = ({ puzzle }: { puzzle: SnatchphrasePuzzlePublic }) => {
  const letters = new Map(puzzle.revealed.map((cell) => [cell.position, cell.letter]));

  // The letters that arrived since the last change. Whatever is there on mount is already settled.
  const [seen, setSeen] = useState<Seen>(() => ({ count: letters.size, positions: new Set(letters.keys()), fresh: [] }));
  if (letters.size > seen.count) {
    setSeen({
      count: letters.size,
      positions: new Set(letters.keys()),
      fresh: [...letters.keys()].filter((position) => !seen.positions.has(position)),
    });
  }
  const flipping = useFxMoment(seen.fresh.length > 0 ? `snatchphrase:${puzzle.id}:${seen.count}` : null);

  const size = tvTileSize(puzzle.layout);
  const box = { width: size.width, height: size.height, fontSize: size.font };

  return (
    <div className="flex w-full flex-wrap content-center justify-center gap-x-20 gap-y-7" data-testid="tv-snatchphrase-board">
      {puzzle.layout.map((word, wordIndex) => (
        <div key={wordIndex} className="flex gap-3.5">
          {word.word.map((cell, cellIndex) => {
            if (cell.kind === "punct") {
              return (
                <span
                  key={cellIndex}
                  className="flex items-center justify-center font-black leading-none text-white"
                  style={{ ...box, width: size.width / 2 }}
                >
                  {cell.ch}
                </span>
              );
            }
            const letter = letters.get(cell.i);
            const order = flipping ? seen.fresh.indexOf(cell.i) : -1;
            return (
              <span
                // A new key mounts the flip; the tile otherwise stays put.
                key={order >= 0 ? `${cellIndex}:${seen.count}` : cellIndex}
                className={`flex items-center justify-center rounded-3xl border-4 font-black leading-none ${
                  order >= 0 ? "animate-snatchphrase-flip motion-reduce:animate-none" : ""
                }`}
                data-tile={letter ? "shown" : "hidden"}
                style={{
                  ...box,
                  ...(order >= 0 ? { animationDelay: `${order * FLIP_STAGGER_MS}ms`, animationFillMode: "backwards" } : {}),
                  ...(letter
                    ? { background: SCREEN_COLORS.amber300, borderColor: SCREEN_COLORS.amber200, color: SCREEN_COLORS.canvas }
                    : { background: "#1e1b4b", borderColor: withAlpha(SCREEN_COLORS.violet400, 0.55) }),
                }}
              >
                {letter ?? ""}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};
