// @vitest-environment jsdom
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIRE_TV_APPSTORE_URL, FIRE_TV_APP_NAME } from "@/lib/tvApp";

// /info leads with Fire TV (docs/info-page-fire-tv-plan.md, Standing rules). Phase 2: new hero + "On your TVs".

const root = process.cwd();
const read = (file: string): string => readFileSync(join(root, file), "utf8");
const page = read("app/info/page.tsx");
const showcase = read("components/info/TvShowcase.tsx");
// JSX writes the apostrophe as &apos;; compare what a visitor reads.
const plain = (source: string): string =>
  source.replace(/&apos;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/\s+/g, " ");
const hero = page.slice(page.indexOf("── HERO ──"), page.indexOf("── SEMANTIC QA ──"));
const TV_PICTURES = ["tv-question", "tv-leaderboard", "tv-pregame", "tv-venue-home"];

describe("/info hero (plan Phase 2)", () => {
  it("leads with TVs and phones, in the approved words", () => {
    const text = plain(hero);
    expect(text).toContain("On your TVs. On their phones.");
    expect(text).toContain("Turn Your TVs Into");
    expect(text).toContain("Game Night");
    expect(text).toContain("Trivia and sports games on your bar's TVs. Guests play on their phones — only at your bar.");
    expect(text).toContain("Works with Amazon Fire TV.");
  });

  it("no longer opens with the old headline (the quote callout further down keeps it)", () => {
    expect(hero).not.toContain("Turn Slow Nights Into");
    expect(hero).not.toContain("Venue Entertainment Platform");
    expect(page).toContain("Turn slow nights into");
  });

  it("swaps See the Games for See It on TV, and the Explore link points at the TV section", () => {
    expect(hero).toMatch(/<a\s+href="#tv"[\s\S]*?See It on TV[\s\S]*?<\/a>/);
    expect(hero).not.toContain("See the Games");
    expect(hero).toMatch(/<a\s+href="#tv"[\s\S]*?Explore what you can do with Hightop Challenge/);
    expect(hero).not.toContain('href="#overview"');
  });

  it("keeps the other three buttons", () => {
    expect(hero).toContain("Play Hightop Challenge");
    expect(hero).toContain("Get Your Venue Started");
    expect(hero).toContain("Partner Login");
  });

  it("shows Amazon's badge whole, linked only to the app's listing, with 40 px+ height and clear space", () => {
    expect(page).toContain('from "@/lib/tvApp"');
    const link = hero.match(/<a\s+href=\{FIRE_TV_APPSTORE_URL\}[\s\S]*?<\/a>/)?.[0] ?? "";
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
    expect(link).toContain('src="/brand/stores/amazon-appstore.png"');
    expect(link).toContain('alt="Available at Amazon Appstore"');
    expect(link).toContain("width={572}");
    expect(link).toContain("height={168}");
    expect(link).toMatch(/\bh-14\b/); // 3.5rem = 45 px on a 13 px root: still >= the README's 40 px
    expect(link).toMatch(/\bw-auto\b/); // proportion kept
    expect(link).not.toMatch(/object-cover|grayscale|invert|opacity-|brightness|hue-rotate|rotate-|skew|scale-/);
    expect(existsSync(join(root, "public/brand/stores/amazon-appstore.png"))).toBe(true);
  });

  it("keeps Square's badge and its 40 px clear space", () => {
    expect(hero).toContain('src="/brand/partners/built-with-square-badge.webp"');
    expect(hero).toMatch(/my-10/);
  });
});

describe("the Appstore link and names", () => {
  it("has one home: lib/tvApp.ts", () => {
    expect(FIRE_TV_APPSTORE_URL).toMatch(/^https:\/\/www\.amazon\.com\/dp\/[A-Z0-9]{10}$/);
    expect(FIRE_TV_APP_NAME).toBe("Hightop Challenge TV");
    expect(existsSync(join(root, "lib/fireTvApp.ts"))).toBe(false);
    for (const [name, source] of [["page", page], ["showcase", showcase], ["layout", read("app/info/layout.tsx")]] as const) {
      expect(source, name).not.toMatch(/amazon\.com\/dp|B0HSPFY1VD/);
    }
  });

  it("writes Amazon's names the way Amazon does, and credits the trademarks", () => {
    for (const [name, source] of [["page", page], ["showcase", showcase], ["layout", read("app/info/layout.tsx")]] as const) {
      expect(source, name).not.toMatch(/fire\s?stick/i);
    }
    expect(page).toContain("trademarks of Amazon.com, Inc. or its affiliates");
  });
});

describe("the On your TVs section", () => {
  it("is always open, with id tv, right after the hero and before the overview", () => {
    expect(showcase).toMatch(/<section\s+id="tv"/);
    expect(showcase).not.toMatch(/CollapsibleSection|aria-expanded|Show more/);
    expect(page).toContain('import { TvShowcase } from "@/components/info/TvShowcase"');
    const at = (needle: string) => page.indexOf(needle);
    expect(at("<TvShowcase />")).toBeGreaterThan(at("── HERO ──"));
    expect(at("<TvShowcase />")).toBeLessThan(at('id="overview"'));
  });

  it("says what the plan approved", () => {
    const text = plain(showcase);
    for (const line of [
      "Fire TV",
      "Live Trivia on the big screen",
      "Questions, answers and the leaderboard, for the whole room.",
      "Sports between games",
      "Pick 'Em board, live scores, leaderboard and prizes on rotation.",
      "Every screen recruits",
      "A QR code on screen turns watchers into players.",
      "Plug in a Fire TV Stick",
      "Open ",
      "Scan to connect",
      "Fire TV Stick sold separately. No Fire TV? Any TV with a web browser works.",
    ]) {
      expect(text, line).toContain(line);
    }
    expect(text).toContain("FIRE_TV_APP_NAME");
  });

  it("advertises only screens the TV shows today (D6), never says Reward, and prints no Stick price (D5)", () => {
    expect(showcase).not.toMatch(/bingo|category blitz|squares|march madness|bracket/i);
    expect(showcase).not.toMatch(/\bReward/);
    expect(showcase).not.toMatch(/\$\s?\d/);
  });

  it("shows the four pictures, small and lazy, and never becomes the page's LCP", () => {
    for (const name of TV_PICTURES) {
      expect(showcase).toContain(`/info/tv/${name}.webp`);
      const file = join(root, `public/info/tv/${name}.webp`);
      expect(existsSync(file), name).toBe(true);
      expect(statSync(file).size, name).toBeLessThanOrEqual(80 * 1024);
    }
    expect(showcase).toContain("/info/live-trivia-question.png");
    expect(showcase).not.toMatch(/\bpriority\b/);
    expect(showcase).toContain('loading="lazy"');
  });

  it("follows the styling rules: Tailwind only, no inline style, no tiny text, scroll-in classes reused", () => {
    expect(showcase).not.toMatch(/style=\{\{|<style|className=\{?["'`][^"'`]*\btext-\[/);
    expect(showcase).toMatch(/htm-reveal/);
    expect(showcase).toMatch(/data-reveal/);
    expect(showcase).toMatch(/scroll-mt-/); // clears the fixed header
    expect(showcase).not.toMatch(/from "\.\.?\//);
  });

  it("stops the slideshow for reduced motion and a hidden tab", () => {
    expect(showcase).toContain("prefers-reduced-motion");
    expect(showcase).toContain("visibilitychange");
  });
});

describe("the rest of the page (plan Phase 3)", () => {
  const text = plain(page);
  it('no "No hardware required" anywhere on /info', () => {
    expect(text.toLowerCase()).not.toContain("no hardware required");
  });

  it("features, How It Works, Overview Q&A and pricing use the approved Fire TV copy", () => {
    expect(text).toContain("Just a Fire TV Stick");
    expect(text).toContain("Your TVs run the show. Guests use their own phones.");
    expect(text).toContain("Plug in Fire TV");
    expect(text).toContain("Open Hightop Challenge TV and scan to connect.");
    expect(text).toContain("Guests scan the QR");
    expect(text).toContain("They compete on their phones");
    expect(text).toContain("Games run on your TVs through Amazon Fire TV.");
    expect(text).toContain("Runs on your TVs with Amazon Fire TV — guests play on their phones");
  });

  it("On TV is first in the desktop nav, the phone menu and the footer Platform list", () => {
    expect(page).toMatch(/<nav className="hidden xl:flex[^>]*>\s*<a href="#tv"[^>]*>On TV<\/a>/);
    expect(page).toMatch(/\{mobileMenuOpen && \([\s\S]*?<a href="#tv"[\s\S]*?>On TV<\/a>/);
    expect(page).toContain('[["On TV", "#tv"], ["Features", "#features"]');
  });
});

describe("the TV slideshow", () => {
  const motion = (reduce: boolean) =>
    vi.stubGlobal("matchMedia", () => ({ matches: reduce, addEventListener() {}, removeEventListener() {} }));
  const visibility = (state: "visible" | "hidden") => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange"));
  };
  const activeIndex = (container: HTMLElement): number =>
    [...container.querySelectorAll("[data-tv-slide]")].findIndex((el) => el.getAttribute("aria-hidden") === "false");

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    visibility("visible");
  });

  const mount = async () => {
    const { TvShowcase } = await import("@/components/info/TvShowcase");
    return render(createElement(TvShowcase));
  };

  it("renders four slides, the first showing, and the section id", async () => {
    motion(false);
    vi.useFakeTimers();
    const { container } = await mount();
    expect(container.querySelector("section#tv")).not.toBeNull();
    expect(container.querySelectorAll("[data-tv-slide]")).toHaveLength(TV_PICTURES.length);
    expect(activeIndex(container)).toBe(0);
    expect(container.textContent).toContain("Your TV hosts. Their phones play.");
    expect(container.textContent).toContain(`Open ${FIRE_TV_APP_NAME}`);
  });

  it("cycles through the pictures and wraps", async () => {
    motion(false);
    vi.useFakeTimers();
    const { container } = await mount();
    await act(async () => void vi.advanceTimersByTime(4000));
    expect(activeIndex(container)).toBe(1);
    await act(async () => void vi.advanceTimersByTime(4000 * 3));
    expect(activeIndex(container)).toBe(0);
  });

  it("holds still for reduced motion", async () => {
    motion(true);
    vi.useFakeTimers();
    const { container } = await mount();
    await act(async () => void vi.advanceTimersByTime(30000));
    expect(activeIndex(container)).toBe(0);
  });

  it("pauses while the tab is hidden and goes on when it is back", async () => {
    motion(false);
    vi.useFakeTimers();
    const { container } = await mount();
    await act(async () => visibility("hidden"));
    await act(async () => void vi.advanceTimersByTime(30000));
    expect(activeIndex(container)).toBe(0);
    await act(async () => visibility("visible"));
    await act(async () => void vi.advanceTimersByTime(4000));
    expect(activeIndex(container)).toBe(1);
  });

  it("leaves no timer behind when it goes away", async () => {
    motion(false);
    vi.useFakeTimers();
    await mount();
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
});

// Phase 4: metadata and structured data (app/info/layout.tsx).
describe("/info metadata and structured data (plan Phase 4)", () => {
  it("title and descriptions name TVs, Fire TV, phones and bars, within length limits", async () => {
    const { metadata } = await import("@/app/info/layout");
    const title = String(metadata.title);
    const description = String(metadata.description);
    const ogDescription = String(metadata.openGraph?.description);
    const twitterDescription = String(metadata.twitter?.description);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toContain("TVs");
    for (const text of [description, ogDescription, twitterDescription]) {
      expect(text).toContain("Fire TV");
      expect(text).toContain("phones");
      expect(text).not.toMatch(/browser-based/i);
    }
    expect(description.length).toBeLessThanOrEqual(155);
  });

  it("JSON-LD parses and includes the Fire TV app", async () => {
    const { default: InfoLayout } = await import("@/app/info/layout");
    const { container } = render(createElement(InfoLayout, null, null));
    const blocks = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((node) =>
      JSON.parse(node.textContent ?? "null"),
    );
    const webApp = blocks.find((block) => block["@type"] === "WebApplication");
    const tvApp = blocks.find((block) => block["@type"] === "SoftwareApplication");
    expect(webApp.featureList).toContain("Venue TV display on Amazon Fire TV");
    expect(webApp.featureList).not.toContain("Browser-based play with no app download");
    expect(tvApp.name).toBe(FIRE_TV_APP_NAME);
    expect(tvApp.url).toBe(FIRE_TV_APPSTORE_URL);
    expect(tvApp).not.toHaveProperty("offers");
  });
});
