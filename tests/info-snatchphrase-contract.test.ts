import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

// /info Snatchphrase card (docs/info-page-redesign-plan.md Phase 5): one catalog entry, shown only while the game's
// own switch is on, with Andrew's approved copy (D9, D12) and a made-up demo picture.

const load = async (snatchphrase: string, crowdSourced = "true") => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", snatchphrase);
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", crowdSourced);
  const info = await import("@/components/info/infoContent");
  const { SNATCHPHRASE_NAME } = await import("@/lib/snatchphraseShared");
  return { info, name: SNATCHPHRASE_NAME };
};

describe("/info Snatchphrase card (redesign Phase 5)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("is missing from the games and the footer while the game's switch is off", async () => {
    const { info, name } = await load("false");
    expect(info.barGames().map((game) => game.name)).not.toContain(name);
    expect(info.footerGames().map(([label]) => label)).not.toContain(name);
  });

  it("sits after Category Blitz and before Crowd Sourced, with the approved copy, while the switch is on", async () => {
    const { info, name } = await load("true");
    const names = info.barGames().map((game) => game.name);
    expect(names).toEqual(["Live Trivia", "Speed Trivia", "Category Blitz", name, "Crowd Sourced"]);
    const card = info.barGames().find((game) => game.name === name);
    expect(card?.description).toBe(info.SNATCHPHRASE_COPY.description);
    expect(card?.shots).toHaveLength(1);
    expect(card?.shots[0].callouts.map(({ label, description }) => ({ label, description }))).toEqual(
      info.SNATCHPHRASE_COPY.callouts
    );
    expect(info.gameSlug(name)).toBe("snatchphrase");
    expect(info.footerGames()).toContainEqual([name, "#snatchphrase"]);
  });

  it("uses a new picture file at the size of the other phone shots", async () => {
    const { info, name } = await load("true");
    const shot = info.barGames().find((game) => game.name === name)?.shots[0];
    expect(shot).toMatchObject({ src: "/info/snatchphrase.webp", width: 750, height: 1484 });
    expect(existsSync(`public${shot?.src}`)).toBe(true);
    for (const { x, y } of shot?.callouts ?? []) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });
});
