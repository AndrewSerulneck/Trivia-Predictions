import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ShareToSocialSheet } from "@/components/owner/social/ShareToSocialSheet";
import type { OwnerCompetition } from "@/lib/ownerRewardDisplay";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";
import type { OwnerSchedule } from "@/types";

// The Share to social sheet with an invented bar, for tests/browser/share-to-social.mjs. `?venue=` opens it as another venue
// (Post now is only on for our own: lib/social/flags.ts).

const search = new URLSearchParams(window.location.search);
const venueId = search.get("venue") ?? "bar-1";

const nav = { sheet: "social", closeSheet: () => undefined } as unknown as UseOwnerSheetResult;

const schedule = (id: string, gameType: OwnerSchedule["gameType"], day: string, startTime: string): OwnerSchedule => ({
  id,
  venueId,
  title: id,
  startTime,
  endTime: startTime,
  timezone: "America/New_York",
  recurringType: "weekly",
  recurringDays: [day],
  windowMinutes: 120,
  isActive: true,
  createdAt: startTime,
  updatedAt: startTime,
  gameType,
});

const giftCard = {
  id: "p1",
  isActive: true,
  winnerUserId: null,
  rewardDefinitionId: "live_trivia_challenge",
  winCondition: "game_winner",
  pointsRequiredToWin: 500,
  gameWinnerSlots: null,
  prizeKind: "gift_card",
  prizeGiftCertificateAmount: 50,
} as unknown as OwnerCompetition;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SearchParamsContext.Provider value={search}>
    <ShareToSocialSheet
      nav={nav}
      venueId={venueId}
      venueName="Joe’s Bar and Grill"
      games={{ status: "ready", items: [schedule("s1", "live_trivia", "thu", "2026-11-06T01:00:00.000Z"), schedule("s2", "crowd_sourced", "wed", "2026-11-05T01:00:00.000Z")] }}
      rewards={{ status: "ready", items: [giftCard] }}
      nowMs={Date.parse("2026-11-01T12:00:00.000Z")}
    />
    </SearchParamsContext.Provider>
  </StrictMode>,
);
