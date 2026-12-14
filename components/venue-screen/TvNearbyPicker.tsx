"use client";

import { useCallback, useState } from "react";
import type { TvNearbyList, TvNearbyVenue } from "@/lib/tvConnectShared";
import { SCREEN_COLORS, SCREEN_FOCUS_RING } from "@/lib/venueScreenBrand";

// The venues a phone's scan found, picked with the remote (docs/tv-remote-control-plan.md Phase 8, D22). One venue →
// "Connect to <name>?" (frame 3C); several → a list, nearest first (max 10), then the same confirm; none → the screen
// says "No venues found nearby" next to the code boxes (`empty`). Shared by the Change venue panel (`TvChangeVenue`,
// presses from `useTvMenu`) and the first-time Connect screen (`TvConnectScreen`, its own keys). A typed display code
// on the panel uses the same confirm (`confirm`).
//
// Nothing here connects by itself: the person with the remote confirms (D23). Back walks out one step at a time:
// confirm → the list it came from → the QR and code.

export type TvVenuePick =
  | { kind: "list"; venues: TvNearbyVenue[]; focus: number }
  | { kind: "confirm"; venue: TvNearbyVenue; from: { venues: TvNearbyVenue[]; focus: number } | null; onConnect: boolean };

/** The list shows in two columns of this many rows when it is longer. */
const LIST_ROWS = 5;

const pickFor = (list: TvNearbyList | null): TvVenuePick | null => {
  const venues = list?.venues ?? [];
  if (venues.length === 1) return { kind: "confirm", venue: venues[0], from: null, onConnect: true };
  if (venues.length > 1) return { kind: "list", venues, focus: 0 };
  return null;
};

type Options = {
  /** The latest scan (`useTvPairing`). A new scan replaces whatever is showing. */
  nearby: TvNearbyList | null;
  onConnect: (venueId: string) => void;
};

export const useTvVenuePicker = ({ nearby, onConnect }: Options) => {
  const [seen, setSeen] = useState<TvNearbyList | null>(nearby);
  const [pick, setPick] = useState<TvVenuePick | null>(() => pickFor(nearby));
  const [empty, setEmpty] = useState(nearby !== null && nearby.venues.length === 0);
  // A new scan (or a new code, which clears it): adjust during render, React's pattern for state that follows a prop.
  if (nearby !== seen) {
    setSeen(nearby);
    setPick(pickFor(nearby));
    setEmpty(nearby !== null && nearby.venues.length === 0);
  }

  /** "Connect to <name>?" for a venue found another way (a typed display code). */
  const confirm = useCallback((venue: TvNearbyVenue) => {
    setPick({ kind: "confirm", venue, from: null, onConnect: true });
  }, []);

  /** The list's row `index` was clicked or picked. */
  const choose = useCallback((venues: TvNearbyVenue[], index: number) => {
    const venue = venues[index];
    if (venue) setPick({ kind: "confirm", venue, from: { venues, focus: index }, onConnect: true });
  }, []);

  /** Back. True when the picker was showing (it steps out once); false when there was nothing to close. */
  const back = useCallback((): boolean => {
    if (!pick) return false;
    setPick(pick.kind === "confirm" && pick.from ? { kind: "list", ...pick.from } : null);
    return true;
  }, [pick]);

  /** The middle button (Enter) or an arrow. True when the picker is showing (it takes every press then). */
  const key = useCallback(
    (pressed: string, repeat: boolean): boolean => {
      if (!pick) return false;
      if (pick.kind === "list") {
        const last = pick.venues.length - 1;
        const step =
          pressed === "ArrowDown" ? 1 : pressed === "ArrowUp" ? -1 : pressed === "ArrowRight" ? LIST_ROWS : pressed === "ArrowLeft" ? -LIST_ROWS : 0;
        if (step !== 0) {
          const next = pick.focus + step;
          if (next >= 0 && next <= last) setPick({ ...pick, focus: next });
        } else if (pressed === "Enter" && !repeat) {
          choose(pick.venues, pick.focus);
        }
        return true;
      }
      if (pressed === "ArrowLeft") setPick({ ...pick, onConnect: true });
      else if (pressed === "ArrowRight") setPick({ ...pick, onConnect: false });
      else if (pressed === "Enter" && !repeat) {
        if (pick.onConnect) onConnect(pick.venue.venueId);
        else back();
      }
      return true;
    },
    [back, choose, onConnect, pick],
  );

  return { pick, empty, confirm, choose, back, key };
};

export type TvVenuePicker = ReturnType<typeof useTvVenuePicker>;

const pillStyle = (focused: boolean) => ({
  width: 420,
  height: 124,
  borderRadius: 999,
  fontSize: 52,
  // Inline, or the global button styles thin it.
  fontWeight: 900,
  border: "4px solid rgba(148,163,184,0.45)",
  ...(focused ? { ...SCREEN_FOCUS_RING, color: SCREEN_COLORS.white } : null),
});

/** Frame 3C. Fills its 1920×1080 parent. */
export const TvVenueConfirm = ({
  name,
  onConnectFocused,
  onConnect,
  onCancel,
}: {
  name: string;
  onConnectFocused: boolean;
  onConnect: () => void;
  onCancel: () => void;
}) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ gap: 40, padding: "0 120px" }} data-testid="tv-venue-confirm">
    <div className="font-extrabold" style={{ fontSize: 56, color: "#94a3b8" }}>
      Connect to
    </div>
    <div className="max-w-full font-black" style={{ fontSize: 130, letterSpacing: "-0.035em", lineHeight: 1.05, overflowWrap: "anywhere" }}>
      {name}?
    </div>
    <div className="flex" style={{ gap: 36, marginTop: 30 }}>
      <button type="button" data-focused={onConnectFocused} onClick={onConnect} className="flex items-center justify-center outline-none" style={pillStyle(onConnectFocused)}>
        Connect
      </button>
      <button type="button" data-focused={!onConnectFocused} onClick={onCancel} className="flex items-center justify-center outline-none" style={pillStyle(!onConnectFocused)}>
        Cancel
      </button>
    </div>
  </div>
);

/** The nearby list. Fills its 1920×1080 parent; nearest first, down the first column, then the second. */
export const TvVenueList = ({ venues, focus, onChoose }: { venues: TvNearbyVenue[]; focus: number; onChoose: (index: number) => void }) => {
  const twoColumns = venues.length > LIST_ROWS;
  return (
    <div className="absolute inset-0 flex flex-col" style={{ padding: "56px 100px 60px", gap: 48 }} data-testid="tv-venue-list">
      <h1 className="font-black" style={{ fontSize: 84, letterSpacing: "-0.04em", lineHeight: 1 }}>
        Pick your venue
      </h1>
      <div
        className="grid"
        style={{
          gap: "22px 40px",
          gridTemplateColumns: twoColumns ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
          gridTemplateRows: `repeat(${Math.min(venues.length, LIST_ROWS)}, auto)`,
          gridAutoFlow: "column",
          maxWidth: twoColumns ? undefined : 1100,
        }}
      >
        {venues.map((venue, index) => {
          const focused = index === focus;
          return (
            <button
              key={venue.venueId}
              type="button"
              data-focused={focused}
              onClick={() => onChoose(index)}
              className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-left outline-none"
              style={{
                height: 132,
                borderRadius: 30,
                padding: "0 44px",
                fontSize: 56,
                fontWeight: 900,
                color: focused ? SCREEN_COLORS.white : "#e2e8f0",
                border: "4px solid rgba(148,163,184,0.28)",
                background: "rgba(255,255,255,0.04)",
                ...(focused ? SCREEN_FOCUS_RING : null),
              }}
            >
              {venue.name}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/** Whatever the picker is showing, or nothing. */
export const TvVenuePickerView = ({ picker, onConnect }: { picker: TvVenuePicker; onConnect: (venueId: string) => void }) => {
  const { pick } = picker;
  if (!pick) return null;
  if (pick.kind === "list") {
    return <TvVenueList venues={pick.venues} focus={pick.focus} onChoose={(index) => picker.choose(pick.venues, index)} />;
  }
  return (
    <TvVenueConfirm
      name={pick.venue.name}
      onConnectFocused={pick.onConnect}
      onConnect={() => onConnect(pick.venue.venueId)}
      onCancel={() => picker.back()}
    />
  );
};

/** D22's "none" line, shown next to the code boxes. */
export const TV_NEARBY_NONE_COPY = "No venues found nearby";
