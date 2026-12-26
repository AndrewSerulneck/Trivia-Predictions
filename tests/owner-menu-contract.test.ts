import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OWNER_MENU_ITEMS, visibleOwnerMenuItems } from "@/components/owner/menu/ownerMenuItems";
import nextConfig from "@/next.config";

/**
 * Partner Dashboard menu tripwire (docs/partner-dashboard-app-redesign-plan.md §4b, §4g).
 * One line per row, no subtitles, fixed order; then the Partner Manual as a small link, the legal
 * links, and Sign Out last with no arrow (docs/partner-dashboard-cleanup-plan.md Phase 5). Point of
 * Sale sits after Billing only while NEXT_PUBLIC_POS_INTEGRATIONS_ENABLED is on
 * (docs/pos-rewards-integration-plan.md), and Message Your Players after Order Join Merch only while
 * NEXT_PUBLIC_PARTNER_MESSAGES_ENABLED is on (native app plan 5.5).
 */

const read = (path: string): string => readFileSync(join(__dirname, "..", path), "utf8");

describe("owner menu contract", () => {
  it("lists the five rows in the specified order (POS and messages flags off, the default)", () => {
    expect(visibleOwnerMenuItems(false, false).map((item) => item.label)).toEqual([
      "Game Results",
      "Order Join Merch",
      "Billing",
      "Game Settings",
      "Account Settings",
    ]);
  });

  it("adds Point of Sale after Billing and Message Your Players after Order Join Merch only when their flags are on", () => {
    expect(OWNER_MENU_ITEMS.map((item) => item.label)).toEqual([
      "Game Results",
      "Order Join Merch",
      "Message Your Players",
      "Billing",
      "Point of Sale",
      "Game Settings",
      "Account Settings",
    ]);
    expect(visibleOwnerMenuItems(true, true)).toEqual(OWNER_MENU_ITEMS);
    expect(visibleOwnerMenuItems(true, false).some((item) => item.id === "messages")).toBe(false);
    expect(OWNER_MENU_ITEMS.find((item) => item.id === "pos")?.sheet).toBe("pos");
  });

  it("points each link row at its page; the others open sheets; no row has a subtitle", () => {
    expect(visibleOwnerMenuItems(false, false).map((item) => item.href ?? null)).toEqual([
      null,
      null,
      "/owner/billing",
      "/owner/game-settings",
      "/owner/account",
    ]);
    for (const item of OWNER_MENU_ITEMS) expect(item).not.toHaveProperty("hint");
  });

  it("the Partner Manual is a link under the rows, above the legal links, opening the same sheet", () => {
    const src = read("components/owner/OwnerAppBar.tsx");
    const link = src.indexOf("className={MANUAL_LINK_CLASS}");
    expect(link).toBeGreaterThan(src.indexOf("</nav>"));
    expect(link).toBeLessThan(src.indexOf("LEGAL_LINKS.map"));
    expect(src).toContain("<PartnerManual showTrigger={false} open={manualOpen} onOpenChange={setManualOpen} returnFocusRef={logoRef} />");
  });

  it("the old Venue Display address permanently redirects to the TVs row; the TV connect page never does", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({ source: "/owner/display", destination: "/owner/account?open=tvs", permanent: true });
    expect(redirects.filter((r) => r.source.startsWith("/owner/"))).toHaveLength(1);
    expect(existsSync(join(__dirname, "..", "app/owner/display/page.tsx"))).toBe(false);
    expect(existsSync(join(__dirname, "..", "app/owner/display/connect/page.tsx"))).toBe(true);
  });

  it("Order Join Merch opens the URL-mirrored store sheet, never a page or router.push", () => {
    const store = OWNER_MENU_ITEMS.find((item) => item.id === "store");
    expect(store?.sheet).toBe("store");
    expect(OWNER_MENU_ITEMS.filter((item) => item.sheet).map((item) => item.id)).toEqual(["history", "store", "messages", "pos"]);
    const src = read("components/owner/OwnerAppBar.tsx");
    expect(src).toContain("pushSheet(window.history, window.location, sheet)");
    expect(src).not.toMatch(/router\.push\([^)]*sheet=/);
  });

  // docs/live-trivia-weekly-places-reward-plan.md §5f (Phase 8): a dark
  // URL-mirrored sheet hosted by the dashboard page, never a page of its own.
  it("Game Results opens the URL-mirrored history sheet, hosted by the dashboard page", () => {
    const history = OWNER_MENU_ITEMS.find((item) => item.id === "history");
    expect(history?.label).toBe("Game Results");
    expect(history?.sheet).toBe("history");
    expect(history?.href).toBeUndefined();
    const page = read("app/owner/dashboard/page.tsx");
    expect(page).toContain("<ResultsSheet nav={sheet} venue={venue} />");
    const sheet = read("components/owner/results/ResultsSheet.tsx");
    expect(sheet).not.toMatch(/router\.(push|replace)/);
    expect(sheet).toContain('nav.displayStepFor("history")');
  });

  it("OwnerAppBar never navigates to a sheet URL, however it is built (join-merch Phase 4.1, F5)", () => {
    const src = read("components/owner/OwnerAppBar.tsx");
    // sheetHref() builds `?sheet=` URLs; the regex above can't see one passed through a variable.
    expect(src).not.toContain("sheetHref");
    // The only router navigation left is the link rows' own href.
    const navigations = src.match(/router\.(push|replace)\([^)]*\)/g) ?? [];
    expect(navigations).toEqual(["router.push(href)"]);
  });

  it("renders Sign Out after the rows, once, in the partner variant, with no arrow", () => {
    const src = read("components/owner/OwnerAppBar.tsx");
    const signOuts = src.match(/<SignOutButton/g) ?? [];
    expect(signOuts).toHaveLength(1);
    expect(src).toContain('<SignOutButton variant="partner" />');
    expect(src.indexOf("<SignOutButton")).toBeGreaterThan(src.indexOf("visibleOwnerMenuItems().map"));
    expect(src.indexOf("visibleOwnerMenuItems().map")).toBeGreaterThan(-1);
    expect(src.indexOf("<SignOutButton")).toBeGreaterThan(src.indexOf("</nav>"));
  });

  it("keeps the dark OwnerShell on the compact bar (no big logo, no account menu)", () => {
    const src = read("components/owner/OwnerShell.tsx");
    const dark = src.slice(src.indexOf('if (variant === "dark")'), src.indexOf("const headerRow"));
    expect(dark).toContain("<OwnerAppBar");
    expect(dark).not.toContain("ExplodingLogo");
    expect(dark).not.toContain("OwnerAccountMenu");
  });

  it("dashboard header: the Alerts bell, only where there is no `leading`; no Shop button (partner-dashboard-cleanup Phase 8)", () => {
    const src = read("components/owner/OwnerAppBar.tsx");
    expect(src).not.toContain("ExplodingLogo");
    expect(src).not.toContain("HeaderStoreButton");
    expect(src).not.toContain("ShoppingBag");
    // Sub-pages (leading = ExitBackButton) keep the spacer; the dashboard gets the bell.
    expect(src).toContain(
      '{leading ? <span aria-hidden="true" className="h-10 w-10 shrink-0" /> : <AlertsBell unread={unreadAlerts} />}',
    );
    expect(src.match(/<AlertsBell /g) ?? []).toHaveLength(1);
  });

  it("the bell opens the Alerts sheet in place, hosted by the dashboard page", () => {
    const src = read("components/owner/OwnerAppBar.tsx");
    const view = src.slice(src.indexOf("const AlertsBellView"), src.indexOf("const AlertsBellLive"));
    expect(view).toContain('openDashboardSheet("alerts")');
    expect(view).not.toContain("router.");
    expect(view).toContain('aria-haspopup="dialog"');
    expect(view).toContain("aria-expanded={expanded}");
    expect(src).toContain('parseSheetParam(useSearchParams().get(SHEET_PARAM)) === "alerts"');
    expect(read("app/owner/dashboard/page.tsx")).toContain("<AlertsSheet nav={sheet} onSeen={onSeen} />");
    // No timer, no polling (P17).
    expect(read("components/owner/alerts/AlertsSheet.tsx")).not.toMatch(/setInterval|setTimeout/);
  });
});
