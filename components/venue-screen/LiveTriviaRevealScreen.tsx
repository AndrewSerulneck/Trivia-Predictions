import { TvAnswerReveal } from "@/components/venue-screen/TvAnswerReveal";
import { REVEAL_HOLD_SECONDS, revealNextLabel } from "@/lib/liveTriviaShared";
import type { VenueScreenState } from "@/lib/venueScreen";

type LiveTriviaState = Extract<VenueScreenState, { mode: "live-trivia" }>;

type LiveTriviaRevealScreenProps = { state: LiveTriviaState };

// The Live Trivia answer-reveal beat (Prompt I, TvAnswerReveal), shown during
// the "reveal" phase — i.e. the engine's rest_warning window, after answers
// have locked. `correctAnswer` is only present on the state during this phase
// (the security gate lives in selectVenueScreenState), so it's safe to render.
//
// It counts down from `secondsRemaining`, like every other game screen. The
// hold's total length comes from REVEAL_HOLD_SECONDS, a mirror of the engine's
// real REST_WARNING_MS (guarded against drift in
// tests/lib.liveTriviaShared.test.ts) rather than an independently-guessed
// local constant. It feeds TvAnswerReveal's depleting rail and its late-mount
// guard, so a reload mid-reveal settles statically instead of replaying the bloom.
export function LiveTriviaRevealScreen({ state }: LiveTriviaRevealScreenProps) {
  const live = state.liveTrivia;

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <TvAnswerReveal
        question={live.question ?? "Question loading…"}
        correctAnswer={live.correctAnswer ?? ""}
        roundNumber={live.roundNumber ?? 1}
        totalRounds={live.totalRounds}
        category={live.category ?? undefined}
        secondsRemaining={live.secondsRemaining}
        totalSeconds={REVEAL_HOLD_SECONDS}
        updatedAtMs={state.updatedAt}
        gameId={live.gameId}
        media={live.media}
        nextLabel={revealNextLabel(live)}
      />
    </section>
  );
}
