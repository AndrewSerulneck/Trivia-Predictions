import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tileSizeFor } from "@/components/catchphrase/CatchphraseBoard";
import { gameTypeForPath } from "@/lib/analytics";
import { buildLayout } from "@/lib/catchphraseNormalize";
import { MAX_WORD_LETTERS } from "@/lib/catchphraseShared";
import { inferVenueGameKeyFromPath, VENUE_HOME_GAME_KEYS } from "@/lib/venueGameCards";

// Catchphrase's phone game (docs/catchphrase-plan.md Phase 3): what must stay true of its wiring.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/catchphrase",
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/components/catchphrase/Catchphrase", () => ({ Catchphrase: () => null }));

const read = (file: string): string => readFileSync(file, "utf8");
const FOLDER = "components/catchphrase";
const clientFiles = [
  ...readdirSync(FOLDER).map((name) => `${FOLDER}/${name}`),
  "lib/catchphraseBoard.ts",
  "lib/catchphraseLive.ts",
  "lib/catchphraseRealtime.ts",
  "lib/catchphraseTransport.ts",
];

afterEach(() => vi.unstubAllEnvs());

describe("the switch", () => {
  const visit = async () => {
    const { default: Page } = await import("@/app/catchphrase/page");
    return Page({ searchParams: Promise.resolve({}) });
  };

  it("off: no page and no play sessions", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "");
    await expect(visit()).rejects.toThrow("NOT_FOUND");
    expect(gameTypeForPath("/catchphrase")).toBeNull();
  });

  it("on: the page opens and is its own game", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "true");
    expect(renderToStaticMarkup(createElement("div", null, await visit()))).toBe("<div></div>");
    expect(gameTypeForPath("/catchphrase")).toBe("catchphrase");
    expect(inferVenueGameKeyFromPath("/catchphrase")).toBe("catchphrase");
  });

  it("has no Venue Home button yet (Phase 5)", () => {
    expect(VENUE_HOME_GAME_KEYS).not.toContain("catchphrase");
  });
});

describe("the page is treated as a typing game", () => {
  it("keeps a signed-in player on it, fills the screen, and shows no bottom banner", () => {
    expect(read("components/auth/AuthNavigationGuard.tsx")).toContain('pathname.startsWith("/catchphrase")');
    expect(read("components/ui/AppShell.tsx")).toContain('"/catchphrase"');
    expect(read("components/ui/MobileAdhesionAd.tsx")).toContain('startsWith("/catchphrase")');
    expect(read("components/venue/GameLandingExperience.tsx")).toContain('if (gameKey === "catchphrase") return "catchphrase";');
  });

  it("one hidden field, set up so phones don't correct, suggest or zoom", () => {
    const field = read(`${FOLDER}/TileKeyboardInput.tsx`);
    for (const attribute of [
      'autoComplete="off"',
      'autoCorrect="off"',
      'autoCapitalize="characters"',
      "spellCheck={false}",
      'inputMode="text"',
      'enterKeyHint="go"',
      "text-[16px]",
    ]) {
      expect(field, attribute).toContain(attribute);
    }
    expect(field).not.toContain("onKeyDown");
    expect(clientFiles.filter((file) => read(file).includes("<input"))).toEqual([`${FOLDER}/TileKeyboardInput.tsx`]);
  });
});

describe("what the phone is built from", () => {
  it("imports nothing that holds answers", () => {
    for (const file of clientFiles) {
      expect(read(file), file).not.toMatch(
        /@\/lib\/(catchphrase|catchphrasePublic|catchphraseGuess|catchphraseRoute|catchphraseBroadcast|supabaseAdmin)"/,
      );
      expect(read(file), file).not.toContain("fixtures/catchphrase");
    }
  });

  it("names the game only through CATCHPHRASE_NAME", () => {
    for (const file of clientFiles) expect(read(file), file).not.toMatch(/(>|"|`)\s*Catchphrase\s*(<|"|`)/);
  });

  it("loads the made-up development game only under `npm run dev`", () => {
    const wrapper = read(`${FOLDER}/Catchphrase.tsx`);
    expect(wrapper).toMatch(/process\.env\.NODE_ENV === "development"\s*\?\s*dynamic\(\(\) => import\("@\/components\/catchphrase\/DevCatchphrase"\)/);
    expect(wrapper).not.toMatch(/^import .*(DevCatchphrase|devTransport)/m);
    const users = clientFiles.filter((file) => /^import .*devTransport/m.test(read(file)));
    expect(users).toEqual([`${FOLDER}/DevCatchphrase.tsx`]);
    expect(read("app/catchphrase/page.tsx")).toContain('process.env.NODE_ENV === "development" && demo !== undefined');
  });
});

describe("the board fits a 289px phone", () => {
  // 289px less 12px of padding each side. Letter tiles and gaps at the base size must fit the longest word allowed.
  const ROOM = 289 - 24;
  it.each([5, 7, 8, 9, 10, MAX_WORD_LETTERS])("a %i-letter word", (letters) => {
    const { tile } = tileSizeFor(buildLayout("A".repeat(letters)));
    const width = Number(/(?:^| )w-\[(\d+)px\]/.exec(tile)?.[1]);
    expect(width * letters + 2 * (letters - 1)).toBeLessThanOrEqual(ROOM);
  });
});
