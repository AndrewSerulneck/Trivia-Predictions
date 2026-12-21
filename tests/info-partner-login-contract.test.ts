import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The page is split across app/info and components/info (docs/info-page-redesign-plan.md Phase 3): read them all.
const root = process.cwd();
const files = ["app/info", "components/info"].flatMap((dir) =>
  readdirSync(join(root, dir))
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => `${dir}/${name}`),
);
const page = files.map((file) => readFileSync(join(root, file), "utf8")).join("\n");
const topBar = readFileSync(join(root, "components/info/InfoTopBar.tsx"), "utf8");

describe("/info Partner Login, no Square badge, Fire TV section", () => {
  it("has a Partner Login link visible on phones outside the hamburger menu", () => {
    const anchors = [...topBar.matchAll(/<a\s+href="\/owner\/login"[\s\S]*?<\/a>/g)].map((m) => m[0]);
    const phoneHeader = anchors.filter((a) => a.includes("lg:hidden") && a.includes("Partner Login") && !a.includes("onClick"));
    expect(phoneHeader).toHaveLength(1);
    expect(phoneHeader[0]).toContain("min-h-11");
  });

  it("keeps every /owner/login link a plain anchor (apex page) and drops the old hero wording", () => {
    expect(page).not.toMatch(/<Link\s+href="\/owner\/login"/);
    expect(page).not.toContain("Already a partner? Sign in");
  });

  it("no longer shows Square's badge (Andrew, 2026-12-21)", () => {
    expect(page).not.toContain("built-with-square-badge");
    expect(page).not.toContain("Built with Square");
  });

  it("has a small Fire TV section with Amazon's badge linked only to the app's listing", () => {
    expect(page).toContain("Now available on");
    expect(page).toContain("Amazon Fire TV!");
    expect(page).toContain("Display games on your TVs using an Amazon Fire TV Stick!");
    expect(page).toContain('src="/brand/stores/amazon-appstore.png"');
    expect(page).toContain("href={FIRE_TV_APPSTORE_URL}");
    expect(page).toContain("Amazon, Fire TV and Amazon Appstore are trademarks of Amazon.com, Inc. or its affiliates.");
    expect(page).not.toMatch(/firestick/i);
  });
});
