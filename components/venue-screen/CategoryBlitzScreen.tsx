import { TvLetterReveal } from "@/components/venue-screen/TvLetterReveal";
import type { VenueScreenState } from "@/lib/venueScreen";

type CategoryBlitzState = Extract<VenueScreenState, { mode: "category-blitz" }>;

type CategoryBlitzScreenProps = { state: CategoryBlitzState };

// Category Blitz round view (Prompt D, authored via Claude Web UI + wired in).
// Venue name is already shown by VenueScreenClient's header — this panel owns
// only the letter/category/timer content.
export function CategoryBlitzScreen({ state }: CategoryBlitzScreenProps) {
  const blitz = state.categoryBlitz;

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <TvLetterReveal
        letter={blitz.letter ?? "-"}
        categories={blitz.categories}
        secondsRemaining={blitz.secondsRemaining}
        updatedAtMs={state.updatedAt}
        roundId={blitz.roundId ?? undefined}
      />
    </section>
  );
}
