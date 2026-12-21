// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GameCatalog, type GameGroup } from "@/components/info/GameCatalog";
import { SPORTS_SHOWCASES, barGames, gameSlug } from "@/components/info/infoContent";

// /info games catalog (docs/info-page-redesign-plan.md Phase 4, D4): one switch between the two lists, a card per
// game, one shared detail view, deep links that switch the list.

const GROUPS: GameGroup[] = [
  { id: "bar-games", label: "Bar Trivia & Party Games", subtitle: "Bar subtitle", games: barGames() },
  { id: "sports-games", label: "Sports Prediction Games", subtitle: "Sports subtitle", games: SPORTS_SHOWCASES, moreComingSoon: true },
];

// jsdom has no modal dialog or scrolling: stand-ins that do what the browser does.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/info");
});

const show = () => render(createElement(GameCatalog, { groups: GROUPS }));
const nextFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

describe("the switch", () => {
  it("is a tablist; Bar Trivia & Party Games first; arrow keys move between lists", () => {
    show();
    const [bar, sports] = screen.getAllByRole("tab");
    expect(bar).toHaveProperty("textContent", "Bar Trivia & Party Games");
    expect(sports).toHaveProperty("textContent", "Sports Prediction Games");
    expect(bar.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("Bar subtitle");

    fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(sports.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(sports);
    expect(screen.getByRole("tabpanel").textContent).toContain("Sports subtitle");
    expect(screen.getByRole("tabpanel").textContent).toContain("More coming soon");
    fireEvent.keyDown(sports, { key: "ArrowRight" });
    expect(bar.getAttribute("aria-selected")).toBe("true");
  });

  it("puts every game in the page, hidden list included, each card under its old slug", () => {
    show();
    for (const game of [...GROUPS[0].games, ...GROUPS[1].games]) {
      expect(document.getElementById(gameSlug(game.name)), game.name).not.toBeNull();
    }
    expect(document.getElementById("live-trivia")).not.toBeNull();
    expect(document.getElementById("pick-em")).not.toBeNull();
  });
});

describe("the detail view", () => {
  it("opens on a card, shows the full description and numbered callouts, moves with prev/next, closes back to the card", () => {
    show();
    const card = within(document.getElementById("speed-trivia") as HTMLElement).getByRole("button");
    fireEvent.click(card);
    const dialog = document.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe("Speed Trivia");
    const speed = GROUPS[0].games[1];
    expect(dialog.textContent).toContain(speed.description);
    for (const c of speed.shots[0].callouts) expect(dialog.textContent).toContain(c.description);
    expect(dialog.querySelectorAll("ol > li")).toHaveLength(speed.shots[0].callouts.length);

    // Prev/next stay inside the list and wrap; the window stays open.
    fireEvent.click(within(dialog).getByRole("button", { name: "Category Blitz" }));
    expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe("Category Blitz");
    expect(dialog.open).toBe(true);

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(dialog.open).toBe(false);
    expect(dialog.textContent).toBe("");
    expect(document.activeElement).toBe(within(document.getElementById("category-blitz") as HTMLElement).getByRole("button"));
  });

  it("switches between a game's two pictures (Prop Bingo's landscape board, with its heading)", () => {
    show();
    fireEvent.click(screen.getAllByRole("tab")[1]);
    fireEvent.click(within(document.getElementById("prop-bingo") as HTMLElement).getByRole("button"));
    const dialog = document.querySelector("dialog") as HTMLDialogElement;
    const [, wide] = SPORTS_SHOWCASES[0].shots;
    expect(dialog.textContent).not.toContain(wide.heading);
    fireEvent.click(within(dialog).getByRole("button", { name: wide.alt }));
    expect(dialog.textContent).toContain(wide.heading);
    expect(dialog.textContent).toContain(wide.blurb);
    for (const c of wide.callouts) expect(dialog.textContent).toContain(c.label);
  });
});

describe("deep links", () => {
  it("/info#prop-bingo opens the sports list and scrolls to the card", async () => {
    window.history.replaceState(null, "", "/info#prop-bingo");
    show();
    await nextFrame();
    expect(screen.getAllByRole("tab")[1].getAttribute("aria-selected")).toBe("true");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("a later #hash change switches back", async () => {
    window.history.replaceState(null, "", "/info#pick-em");
    show();
    await nextFrame();
    act(() => {
      window.history.replaceState(null, "", "/info#live-trivia");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(screen.getAllByRole("tab")[0].getAttribute("aria-selected")).toBe("true");
  });
});

describe("old group links", () => {
  it("/info#sports-games opens the sports list", async () => {
    window.history.replaceState(null, "", "/info#sports-games");
    show();
    await nextFrame();
    expect(screen.getAllByRole("tab")[1].getAttribute("aria-selected")).toBe("true");
  });

  it("#bar-games switches back from sports", async () => {
    window.history.replaceState(null, "", "/info#sports-games");
    show();
    await nextFrame();
    act(() => {
      window.history.replaceState(null, "", "/info#bar-games");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(screen.getAllByRole("tab")[0].getAttribute("aria-selected")).toBe("true");
  });
});

describe("files", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

  it("the page uses the catalog; the old Show more boxes and connector lines are gone", () => {
    const page = read("app/info/page.tsx");
    expect(page).toContain("<GameCatalog");
    expect(page).toContain("games: barGames()");
    expect(existsSync("components/info/AnnotatedScreenshot.tsx")).toBe(false);
    expect(existsSync("components/info/CollapsibleSection.tsx")).toBe(false);
    expect(read("components/info/GameCatalog.tsx")).not.toMatch(/Show (more|less)/);
  });
});
