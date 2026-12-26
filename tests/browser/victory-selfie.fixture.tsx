import React from "react";
import { createRoot } from "react-dom/client";
import { StoryShareLauncher } from "../../components/social-share/StoryShareLauncher";
import type { StorySharePayload } from "../../lib/socialShare/contracts";
import { rememberShareVenue } from "../../lib/socialShare/shareVenue";
import { buildPrizeStorySharePayload, buildStorySharePayload } from "../../lib/socialShare/storyPayloads";

const who = { venueId: "test-venue", userId: "00000000-0000-4000-8000-000000000001", username: "ace" };
const prize = { headline: "$50", headlineKind: "amount", label: "GIFT CARD" } as const;
const PAYLOADS: Record<string, StorySharePayload> = {
  "/win": buildStorySharePayload("live-trivia", { ...who, finalRank: 1, finalPoints: 120, correctRate: 90 }),
  "/prize": buildPrizeStorySharePayload({ ...who, prize }),
  "/played": buildStorySharePayload("category-blitz", { ...who, finalRank: 12, finalPoints: 40 }),
};

// As the venue hub leaves it, so the sheet reads no venue.
rememberShareVenue({
  id: who.venueId,
  name: "The Pour House",
  displayName: "The Pour House",
  address: "1010 Pacific St, Brooklyn, NY 11238",
  latitude: 1,
  longitude: 1,
  radius: 100,
  instagramHandle: "thepourhouse",
  shareShowName: true,
  shareShowAddress: true,
  shareShowInstagram: true,
});

createRoot(document.getElementById("root")!).render(
  <main className="p-4">
    <StoryShareLauncher payload={PAYLOADS[location.pathname] ?? PAYLOADS["/win"]} />
  </main>,
);
