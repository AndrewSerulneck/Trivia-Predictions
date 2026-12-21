// @vitest-environment jsdom
// Snatchphrase's TV tile flip (docs/snatchphrase-plan.md Phase 4.2): a letter that arrives while watching flips once;
// letters already on screen, and repeated polls, never do.
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TvSnatchphraseBoard } from "@/components/venue-screen/TvSnatchphraseBoard";
import { FxProvider } from "@/components/venue-screen/fx/FxCanvas";
import { buildLayout } from "@/lib/snatchphraseNormalize";
import type { SnatchphrasePuzzlePublic } from "@/types";

const puzzle = (revealed: Array<[number, string]>): SnatchphrasePuzzlePublic =>
  ({
    id: "p1",
    layout: buildLayout("Tile Board"),
    revealed: revealed.map(([position, letter]) => ({ position, letter })),
  }) as SnatchphrasePuzzlePublic;

const view = (revealed: Array<[number, string]>) =>
  React.createElement(
    FxProvider,
    // Children go in as the third argument; the cast satisfies the props type that requires them.
    { armed: true } as React.ComponentProps<typeof FxProvider>,
    React.createElement(TvSnatchphraseBoard, { puzzle: puzzle(revealed) }),
  );

const tiles = () => [...document.querySelectorAll<HTMLElement>('[data-tile="shown"]')];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("tile flip", () => {
  it("remounts only the tile that just arrived, once", () => {
    const { rerender } = render(view([[0, "T"]]));
    act(() => void vi.advanceTimersByTime(1_500));
    const settled = tiles()[0];

    rerender(view([[0, "T"], [1, "I"]]));
    const before = tiles()[1];
    act(() => void vi.advanceTimersByTime(1));
    const after = tiles()[1];
    expect(after).not.toBe(before);
    expect(after.className).toContain("animate-snatchphrase-flip");
    expect(settled.className).not.toContain("animate-snatchphrase-flip");
    expect(tiles()[0]).toBe(settled);

    rerender(view([[0, "T"], [1, "I"]]));
    act(() => void vi.advanceTimersByTime(1));
    expect(tiles()[1]).toBe(after);
  });

  it("does not flip what was there when the page opened", () => {
    render(view([[0, "T"]]));
    const first = tiles()[0];
    act(() => void vi.advanceTimersByTime(1_500));
    expect(tiles()[0]).toBe(first);
    expect(first.className).not.toContain("animate-snatchphrase-flip");
  });
});
