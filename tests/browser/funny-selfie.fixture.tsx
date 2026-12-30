import React from "react";
import { createRoot } from "react-dom/client";
import { StoryShareLauncher } from "../../components/social-share/StoryShareLauncher";
import { selfieFiltersFor } from "../../lib/socialShare/selfieFiltersFor";
import { rememberShareVenue } from "../../lib/socialShare/shareVenue";
import { buildStorySharePayload } from "../../lib/socialShare/storyPayloads";

const who = { venueId: "test-venue", userId: "00000000-0000-4000-8000-000000000001", username: "ace" };
const PAYLOADS = {
  "/first": buildStorySharePayload("live-trivia", { ...who, finalRank: 1, finalPoints: 120 }),
  "/ninth": buildStorySharePayload("live-trivia", { ...who, finalRank: 9, finalPoints: 40 }),
  "/other": buildStorySharePayload("category-blitz", { ...who, finalRank: 1, finalPoints: 40 }),
};
const payload = PAYLOADS[location.pathname as keyof typeof PAYLOADS];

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
    <StoryShareLauncher payload={payload} filters={selfieFiltersFor(payload)} />
  </main>,
);
