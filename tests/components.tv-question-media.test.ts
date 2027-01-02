// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TvQuestionMedia } from "@/components/venue-screen/TvQuestionMedia";

// The TV's picture appears only once it is decoded, in a frame that was there all along.

let decoding: { done: () => void; broken: (reason: Error) => void };
beforeEach(() => {
  HTMLImageElement.prototype.decode = () =>
    new Promise<void>((resolve, reject) => {
      decoding = { done: resolve, broken: reject };
    });
  Object.defineProperty(HTMLImageElement.prototype, "complete", { configurable: true, get: () => complete });
});
let complete = false;
afterEach(() => {
  cleanup();
  complete = false;
  Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  Reflect.deleteProperty(HTMLImageElement.prototype, "complete");
});

const show = (url = "/question-media/a.webp") => {
  const media = { kind: "image", url, credit: "Wikimedia Commons", fit: "contain" } as const;
  return render(React.createElement(TvQuestionMedia, { media, width: 920, height: 690, gap: 72 })).container;
};
const img = (root: HTMLElement) => root.querySelector("img") as HTMLImageElement;

describe("<TvQuestionMedia />", () => {
  it("keeps its frame and credit from the start, and shows the picture once it is decoded", async () => {
    const root = show();
    expect(root.querySelector("figure")?.textContent).toBe("Wikimedia Commons");
    fireEvent.load(img(root));
    expect(img(root).style.opacity).toBe("0");
    await act(async () => decoding.done());
    expect(img(root).style.opacity).toBe("1");
  });

  it("shows a loaded picture even if decoding ahead of time fails", async () => {
    const root = show();
    fireEvent.load(img(root));
    await act(async () => decoding.broken(new Error("busy")));
    expect(img(root).style.opacity).toBe("1");
  });

  it("shows one that had loaded before the page was listening", async () => {
    complete = true;
    const root = show();
    await act(async () => decoding.done());
    expect(img(root).style.opacity).toBe("1");
  });

  it("removes the frame for a broken file, whether it fails before or after the page is listening", async () => {
    const later = show();
    fireEvent.error(img(later));
    expect(later.querySelector("figure")).toBeNull();
    complete = true;
    const earlier = show();
    await act(async () => decoding.broken(new Error("404")));
    expect(earlier.querySelector("figure")).toBeNull();
  });
});
