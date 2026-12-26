import { CreditCard, Megaphone, ReceiptText, ShoppingBag, SlidersHorizontal, Trophy, UserRound, type LucideIcon } from "lucide-react";
import type { OwnerSheetId } from "@/lib/ownerSheetParams";
import { isPartnerMessagesEnabled, PARTNER_MESSAGE_COPY } from "@/lib/partnerMessageRules";
import { isPosIntegrationsEnabled } from "@/lib/pos/providers";

// The Partner Dashboard menu rows, in display order (docs/partner-dashboard-cleanup-plan.md Phase 5):
// one line each, no subtitles. Not rows: the Partner Manual (a small link under them) and Sign Out
// (last, below the divider), both rendered by OwnerAppBar.
// tests/owner-menu-contract.test.ts pins this order.
//
// Two kinds of row:
//   - a link (`href`): navigates once the drawer has slid away;
//   - a dashboard sheet (`sheet`): opens that URL-mirrored dashboard sheet
//     (`?sheet=…`, lib/ownerSheetParams.ts) once the drawer has slid away.

type OwnerMenuRowBase = { label: string; icon: LucideIcon };

export type OwnerMenuItem =
  | (OwnerMenuRowBase & { id: "billing" | "game-settings" | "account"; href: string; sheet?: undefined })
  | (OwnerMenuRowBase & { id: "store" | "pos" | "history" | "messages"; sheet: OwnerSheetId; href?: undefined });

export const OWNER_MENU_ITEMS: readonly OwnerMenuItem[] = [
  { id: "history", label: "Game Results", icon: Trophy, sheet: "history" },
  { id: "store", label: "Order Join Merch", icon: ShoppingBag, sheet: "store" },
  // Hidden while NEXT_PUBLIC_PARTNER_MESSAGES_ENABLED is off (see below).
  { id: "messages", label: PARTNER_MESSAGE_COPY.menuLabel, icon: Megaphone, sheet: "messages" },
  { id: "billing", label: "Billing", icon: CreditCard, href: "/owner/billing" },
  // docs/pos-rewards-integration-plan.md Phase 1. Hidden while the POS flag is off (see below).
  { id: "pos", label: "Point of Sale", icon: ReceiptText, sheet: "pos" },
  { id: "game-settings", label: "Game Settings", icon: SlidersHorizontal, href: "/owner/game-settings" },
  { id: "account", label: "Account Settings", icon: UserRound, href: "/owner/account" },
];

/**
 * The rows the drawer actually renders. "Point of Sale" shows only while
 * NEXT_PUBLIC_POS_INTEGRATIONS_ENABLED is on, "Message Your Players" only while
 * NEXT_PUBLIC_PARTNER_MESSAGES_ENABLED is on; every other row always shows.
 */
export const visibleOwnerMenuItems = (
  posEnabled: boolean = isPosIntegrationsEnabled(),
  messagesEnabled: boolean = isPartnerMessagesEnabled(),
): readonly OwnerMenuItem[] =>
  OWNER_MENU_ITEMS.filter((item) => (item.id !== "pos" || posEnabled) && (item.id !== "messages" || messagesEnabled));
