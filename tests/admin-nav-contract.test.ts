import { describe, expect, it } from "vitest";
import { ADMIN_NAV_GROUPS, SEASONAL_ADMIN_SECTIONS, getAdminSectionBySlug } from "@/components/admin/adminSectionMeta";
import { isSeasonalAdminMenuOpen } from "@/lib/seasonalGames";

const WHY = "Admin menu changed. D1 in docs/admin-simplification-plan.md: add a page only when Andrew asks.";

describe("admin menu contract", () => {
  it("pins the groups and items in order", () => {
    const menu = ADMIN_NAV_GROUPS.map((g) => [g.label, ...g.items.map((i) => i.id)]);
    expect(menu, WHY).toEqual([
      ["Users & Venues", "venue-manage", "players", "user-analytics"],
      ["Content", "trivia-list", "trivia-review", "trivia-image-review", "trivia-variety", "live-trivia-inventory", "crowd-survey"],
      ["Advertising", "ads", "ad-placement", "ad-debug"],
      ["Prizes & Events", "challenge-campaigns", "live-trivia", "squares", "brackets"],
      ["Operations", "game-settings", "llm-cost", "expenses", "partner-billing"],
    ]);
  });

  it("old Accounts and Venue Users links open Players", () => {
    expect(getAdminSectionBySlug("accounts")?.id).toBe("players");
    expect(getAdminSectionBySlug("venue-users")?.id).toBe("players");
    expect(getAdminSectionBySlug("players")?.id).toBe("players");
  });

  it("old Manage Ads and Create Ad links open Ads", () => {
    expect(getAdminSectionBySlug("ads-list")?.id).toBe("ads");
    expect(getAdminSectionBySlug("ads-create")?.id).toBe("ads");
  });

  it("only Squares and Brackets are seasonal", () => {
    expect(Object.keys(SEASONAL_ADMIN_SECTIONS), WHY).toEqual(["squares", "brackets"]);
  });

  it("Squares shows 21 days before Feb 1 through 14 days after Feb 15 (Eastern)", () => {
    const at = (iso: string) => new Date(`${iso}T17:00:00Z`);
    expect(isSeasonalAdminMenuOpen("squares", at("2027-01-10"))).toBe(false);
    expect(isSeasonalAdminMenuOpen("squares", at("2027-01-11"))).toBe(true);
    expect(isSeasonalAdminMenuOpen("squares", at("2027-03-01"))).toBe(true);
    expect(isSeasonalAdminMenuOpen("squares", at("2027-03-02"))).toBe(false);
  });

  it("Brackets counts from its teaser (Mar 1) to 14 days after Apr 6", () => {
    const at = (iso: string) => new Date(`${iso}T17:00:00Z`);
    expect(isSeasonalAdminMenuOpen("bracket", at("2027-02-07"))).toBe(false);
    expect(isSeasonalAdminMenuOpen("bracket", at("2027-02-08"))).toBe(true);
    expect(isSeasonalAdminMenuOpen("bracket", at("2027-04-20"))).toBe(true);
    expect(isSeasonalAdminMenuOpen("bracket", at("2027-04-21"))).toBe(false);
  });
});
