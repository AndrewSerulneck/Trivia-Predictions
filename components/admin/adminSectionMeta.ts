// Admin section METADATA — ids, labels, slugs, nav grouping, mobile allowlist.
//
// This module must stay COMPONENT-FREE. It is imported by the `app/admin/*`
// server components (`getAdminSectionBySlug`) and by both shells, so anything
// it imports lands in the client graph of every one of them. A single static
// `import { SomeSection } from ".../sections/SomeSection"` here re-collapses
// the whole ~17k-line admin surface into one eager chunk and silently undoes
// the `next/dynamic` layer in `adminSectionComponents.tsx` — which is exactly
// the defect Phase R4 of docs/admin-mobile-remediation-plan.md closes.
// Component wiring lives in `@/components/admin/adminSectionComponents`.

export type AdminSection =
  | "ad-debug"
  | "ad-placement"
  | "players"
  | "user-analytics"
  | "venue-manage"
  | "trivia-list"
  | "trivia-review"
  | "trivia-image-review"
  | "trivia-variety"
  | "ads"
  | "challenge-campaigns"
  | "live-trivia"
  | "live-trivia-inventory"
  | "game-settings"
  | "crowd-survey"
  | "llm-cost"
  | "expenses"
  | "partner-billing"
  | "squares"
  | "brackets";

export type AdminSectionOption = {
  id: AdminSection;
  label: string;
  slug: string;
};

export type AdminNavGroup = {
  label: string;
  items: AdminSectionOption[];
};

export const ADMIN_SECTION_OPTIONS: AdminSectionOption[] = [
  { id: "venue-manage",          label: "Venues",                slug: "venue-manage" },
  { id: "players",               label: "Players",               slug: "players" },
  { id: "user-analytics",        label: "User Analytics",        slug: "user-analytics" },
  { id: "trivia-list",           label: "Trivia Questions",      slug: "trivia-list" },
  { id: "trivia-review",         label: "Question Review",       slug: "trivia-review" },
  { id: "trivia-image-review",   label: "Image Review",          slug: "trivia-image-review" },
  { id: "trivia-variety",        label: "Variety",               slug: "trivia-variety" },
  { id: "ads",                  label: "Ads",                   slug: "ads" },
  { id: "ad-placement",          label: "Placement Builder",     slug: "ad-placement" },
  { id: "ad-debug",              label: "Ad Analytics",          slug: "ad-debug" },
  { id: "challenge-campaigns",   label: "Prizes Manager",       slug: "challenge-campaigns" },
  { id: "live-trivia",           label: "Live Trivia Schedules", slug: "live-trivia" },
  { id: "live-trivia-inventory", label: "Question Inventory",    slug: "live-trivia-inventory" },
  { id: "game-settings",         label: "Game Settings",         slug: "game-settings" },
  { id: "crowd-survey",          label: "Crowd Survey",          slug: "crowd-survey" },
  { id: "squares",               label: "Squares",               slug: "squares" },
  { id: "brackets",              label: "Brackets",              slug: "brackets" },
  { id: "llm-cost",              label: "LLM Cost",              slug: "llm-cost" },
  { id: "expenses",              label: "Expenses",              slug: "expenses" },
  { id: "partner-billing",       label: "Partner Billing",       slug: "partner-billing" },
];

const itemsOf = (ids: readonly AdminSection[]): AdminSectionOption[] =>
  ids.flatMap((id) => ADMIN_SECTION_OPTIONS.filter((opt) => opt.id === id));

// Menu order is the order of these lists. Pinned by tests/admin-nav-contract.test.ts.
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  { label: "Users & Venues", items: itemsOf(["venue-manage", "players", "user-analytics"]) },
  {
    label: "Content",
    items: itemsOf(["trivia-list", "trivia-review", "trivia-image-review", "trivia-variety", "live-trivia-inventory", "crowd-survey"]),
  },
  { label: "Advertising", items: itemsOf(["ads", "ad-placement", "ad-debug"]) },
  { label: "Prizes & Events", items: itemsOf(["challenge-campaigns", "live-trivia", "squares", "brackets"]) },
  { label: "Operations", items: itemsOf(["game-settings", "llm-cost", "expenses", "partner-billing"]) },
];

// Seasonal pages: listed in the menu only near their season (isSeasonalAdminMenuOpen in
// lib/seasonalGames.ts). Their URLs always work.
export const SEASONAL_ADMIN_SECTIONS = { squares: "squares", brackets: "bracket" } as const;

// Hard allowlist for the mobile shell (Phase 3, admin-mobile plan). Adding a
// section to ADMIN_SECTION_OPTIONS must never make it reachable on mobile —
// only editing this literal list does. Never derive this from
// ADMIN_SECTION_OPTIONS.
export const MOBILE_SECTION_ORDER = [
  "venue-manage",
  "partner-billing",
] as const satisfies readonly AdminSection[];

export const MOBILE_SECTIONS: ReadonlySet<AdminSection> = new Set(MOBILE_SECTION_ORDER);

// Retired slugs that still open their replacement, so old bookmarks keep working.
const SLUG_ALIASES: Readonly<Record<string, string>> = {
  accounts: "players",
  "ads-list": "ads",
  "ads-create": "ads",
  "venue-users": "players",
};

export function getAdminSectionBySlug(slug: string): AdminSectionOption | null {
  const normalized = slug.trim().toLowerCase();
  const resolved = SLUG_ALIASES[normalized] ?? normalized;
  return ADMIN_SECTION_OPTIONS.find((section) => section.slug === resolved) ?? null;
}

// One definition, imported by both shells (AdminMobileShell previously kept a
// duplicate local copy of this).
export function sectionLabel(id: AdminSection): string {
  return ADMIN_SECTION_OPTIONS.find((option) => option.id === id)?.label ?? id;
}
