import type { VenueScreenDebugMode } from "@/lib/venueScreenTiming";
import type { VenueScreenState } from "@/lib/venueScreen";
import type { TvView } from "@/lib/tvView";

// Quick screen switching (docs/tv-app-smoothness-plan.md Phase 7). While the TV's menu rests on a screen tile, the TV
// asks the server for that screen ahead of the press, with the very request the poll would make, so a pick can show it
// at once. The answer is the server's (D8): precedence stays in `selectVenueScreenState`, and a preload brings back
// exactly what the poll would.

/** How long the focus must rest on a tile before its screen is asked for. */
export const TV_PRELOAD_REST_MS = 250;
/** A preloaded answer older than this is dropped; the pick asks again. */
export const TV_PRELOAD_FRESH_MS = 3_000;
/** How long an answer may still tell the menu which games a channel has (docs/tv-channels-plan.md C5). Never shown. */
export const TV_PRELOAD_PEEK_MS = 20_000;

/** The state request, one builder for the poll and the preload, so both always send the same parameters. */
export const venueScreenStateUrl = ({
  venueId,
  debugMode,
  view,
  keepNight = false,
  game = null,
  fresh = false,
}: {
  venueId: string;
  debugMode: VenueScreenDebugMode | null;
  view: TvView | null;
  /** The screen shows a Crowd Sourced game night in play, which keeps the TV from Live Trivia (D140). */
  keepNight?: boolean;
  /** The game picked for this TV on a group game's channel (docs/tv-channels-plan.md C14). */
  game?: string | null;
  /** Skip the answer shared between TVs: the schedule just changed (docs/tv-live-game-polish-plan.md Phase 8). */
  fresh?: boolean;
}): string => {
  const params = new URLSearchParams({ venueId });
  if (debugMode) params.set("mode", debugMode);
  if (view) params.set("view", view);
  if (keepNight) params.set("keep", "night");
  if (game) params.set("game", game);
  if (fresh) params.set("fresh", "1");
  return `/api/venue-screen/state?${params.toString()}`;
};

/** Fetches one state answer; throws on an error answer, as the poll always has. */
export const requestVenueScreenState = async (url: string, signal: AbortSignal): Promise<VenueScreenState> => {
  const response = await fetch(url, { cache: "no-store", signal });
  const json = (await response.json()) as VenueScreenState | { ok: false; error?: string };
  if (!json.ok) throw new Error(json.error ?? "Unable to refresh venue screen.");
  if (!response.ok) throw new Error("Unable to refresh venue screen.");
  return json;
};

export type TvScreenPreloader = {
  /** Where the menu's focus is: a screen's request URL, or null (not on a screen tile, or nothing to preload). */
  rest: (url: string | null) => void;
  /** The menu closed. Stops waiting to preload; a request on its way is kept, since the pick that closed it may want it. */
  close: () => void;
  /** The pick's answer if it was preloaded: on its way, or answered within `TV_PRELOAD_FRESH_MS`. Null otherwise. */
  take: (url: string) => Promise<VenueScreenState | null> | null;
  /** The last answer for this screen, left in place, if it came within `TV_PRELOAD_PEEK_MS`. Asks for nothing. */
  peek: (url: string) => VenueScreenState | null;
  dispose: () => void;
};

type PreloaderOptions = {
  fetchState: (url: string, signal: AbortSignal) => Promise<VenueScreenState>;
  now?: () => number;
  /** A preload started (for the perf readout). */
  onStart?: (url: string) => void;
};

type InFlight = { url: string; controller: AbortController; promise: Promise<VenueScreenState | null>; taken: boolean };

export const createTvScreenPreloader = ({ fetchState, now = Date.now, onStart }: PreloaderOptions): TvScreenPreloader => {
  // The last answer per screen (keyed by its whole request). `take` and `peek` each say how old it may be.
  const answers = new Map<string, { state: VenueScreenState; atMs: number }>();
  let inFlight: InFlight | null = null;
  let resting: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const stopTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const answerWithin = (url: string, maxAgeMs: number) => {
    const answer = answers.get(url);
    return answer && now() - answer.atMs <= maxAgeMs ? answer : null;
  };

  const start = (url: string) => {
    timer = null;
    const controller = new AbortController();
    const entry: InFlight = {
      url,
      controller,
      taken: false,
      promise: fetchState(url, controller.signal).then(
        (state) => {
          // A taken answer goes to the pick only; never kept for a second one.
          if (!entry.taken) answers.set(url, { state, atMs: now() });
          return state;
        },
        () => null,
      ),
    };
    inFlight = entry;
    void entry.promise.finally(() => {
      if (inFlight === entry) inFlight = null;
    });
    onStart?.(url);
  };

  return {
    rest: (url) => {
      if (url === resting) return;
      resting = url;
      stopTimer();
      // A move abandons the screen it left.
      if (inFlight && inFlight.url !== url) {
        inFlight.controller.abort();
        inFlight = null;
      }
      if (url === null || inFlight || answerWithin(url, TV_PRELOAD_FRESH_MS)) return;
      timer = setTimeout(() => start(url), TV_PRELOAD_REST_MS);
    },
    close: () => {
      resting = null;
      stopTimer();
    },
    take: (url) => {
      if (inFlight?.url === url) {
        const entry = inFlight;
        entry.taken = true;
        inFlight = null;
        return entry.promise;
      }
      const answer = answerWithin(url, TV_PRELOAD_FRESH_MS);
      if (!answer) return null;
      answers.delete(url);
      return Promise.resolve(answer.state);
    },
    peek: (url) => answerWithin(url, TV_PRELOAD_PEEK_MS)?.state ?? null,
    dispose: () => {
      stopTimer();
      inFlight?.controller.abort();
      inFlight = null;
      answers.clear();
      resting = null;
    },
  };
};
