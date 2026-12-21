import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const page = readFileSync("app/info/page.tsx", "utf8");

describe("/info rest of page (redesign Phase 6)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("renders Partner Tools between How It Works and Why Bars Love It, with the OK'd copy and both pictures", async () => {
    const { PARTNER_TOOLS_COPY } = await import("@/components/info/infoContent");
    expect(PARTNER_TOOLS_COPY.tools.map((t) => t.name)).toEqual(["Prizes", "Share to social"]);
    expect(page.indexOf('id="how-it-works"')).toBeLessThan(page.indexOf('id="tools"'));
    expect(page.indexOf('id="tools"')).toBeLessThan(page.indexOf('id="features"'));
    expect(page).toContain("/info/prizes-setup.webp");
    expect(page).toContain("/info/share-to-social.webp");
  });

  it("feature cards use line icons, not emoji", async () => {
    const { FEATURES } = await import("@/components/info/infoContent");
    for (const f of FEATURES) expect(f.icon).toMatch(/^[a-z-]+$/);
    expect(page).toContain("lucide-react");
  });

  it("FAQ is an accordion with only the first question open", () => {
    const faq = page.slice(page.indexOf('id="faq"'), page.indexOf("<AppStoreDownloadSection"));
    expect(faq).toContain("<details");
    expect(faq).toContain("open={i === 0}");
  });

  it("footer Games list follows the catalog; Crowd Sourced only while its switch is on", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "false");
    let mod = await import("@/components/info/infoContent");
    expect(mod.footerGames().map(([n]) => n)).not.toContain("Crowd Sourced");
    expect(mod.footerGames()).toContainEqual(["Live Trivia", "#live-trivia"]);
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
    mod = await import("@/components/info/infoContent");
    expect(mod.footerGames()).toContainEqual(["Crowd Sourced", "#crowd-sourced"]);
  });
});
