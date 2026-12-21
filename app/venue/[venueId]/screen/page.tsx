import { notFound } from "next/navigation";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { isIntroDisabled, isIntroSkipped } from "@/components/venue-screen/stingerTimeline";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenState } from "@/lib/venueScreen";
import { parseVenueScreenDebugMode, parseVenueScreenPreviewSlide } from "@/lib/venueScreenTiming";
import { DEFAULT_TV_VIEW } from "@/lib/tvView";

export default async function VenueScreenPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams?: Promise<{ mode?: string | string[]; intro?: string | string[]; awake?: string | string[]; slide?: string | string[] }>;
}) {
  const { venueId } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const debugMode = parseVenueScreenDebugMode(resolvedSearchParams.mode);
  // A TV first switched on while a game night runs late into Live Trivia has nothing to say a night is on screen: its
  // page load asks once, so the night keeps this TV too (D140, docs/crowd-sourced-pace-and-clarity-plan.md CR1.4). One
  // read per load; its polls then ask only while it shows the night (lib/tvNightKeep.ts).
  const initialState = await getVenueScreenState(venueId, undefined, DEFAULT_TV_VIEW, true);

  if (!initialState) {
    notFound();
  }

  return (
    <VenueScreenClient
      venueId={venueId}
      initialState={applyVenueScreenDebugMode(initialState, debugMode, initialState.updatedAt)}
      debugMode={debugMode}
      previewSlide={parseVenueScreenPreviewSlide(resolvedSearchParams.slide, debugMode)}
      intro={!isIntroDisabled(resolvedSearchParams.intro) && !isIntroSkipped(resolvedSearchParams.intro)}
      thumbnail={isIntroDisabled(resolvedSearchParams.intro)}
      awakeDebug={resolvedSearchParams.awake === "debug"}
    />
  );
}
