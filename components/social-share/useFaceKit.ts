"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { facesDrawn, type FacePoints } from "@/lib/faceFilters/faceGeometry";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { TrackerDelegate } from "@/lib/faceFilters/faceTracker";
import type { FunnyFilterId } from "@/lib/faceFilters/filters";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import { pageInFront } from "@/lib/faceFilters/patience";
import type { FaceArtist, StoryRenderSpec } from "@/lib/socialShare/contracts";
import { shownPart } from "@/lib/socialShare/storyCanvas";
import type { FaceSearch, SelfieSource } from "./useSelfiePicture";

/** Filters that aren't here by then are only offered, never switched to; one that stopped gives way to the usual look. */
const LATE_MS = 8000;
/**
 * Whatever stopped is opened again, unless the last time was this recent. A phone may take the drawing engine back each
 * time the player looks at another app.
 */
const STOPS_APART_MS = 30_000;

/**
 * The face tracker and the drawings, loaded the first time a funny filter is `wanted` and kept until the sheet closes; the
 * drawings of `first` come along, so it can be on screen at once. `available` is false until they are here, while they are
 * late, and for good once this phone can't run them or can't keep up: the usual filters are then all there is. `onLate`:
 * stay on one of those.
 */
export const useFaceKit = (wanted: boolean, first: FunnyFilterId | null, onLate: () => void) => {
  const [asked, setAsked] = useState(wanted);
  // A new object opens it again.
  const [opening, setOpening] = useState<{ delegate: TrackerDelegate }>({ delegate: "GPU" });
  const [kit, setKit] = useState<FaceKit | null>(null);
  const [late, setLate] = useState(false);
  const [failed, setFailed] = useState(false);
  // It was here once: while it is opened again, its filters stay on offer.
  const [came, setCame] = useState(false);
  // The kit in use; null from the moment it is in trouble, so one failure that is said twice counts once.
  const inUseRef = useRef<FaceKit | null>(null);
  const stoppedAtRef = useRef(-Infinity);
  const onLateRef = useRef(onLate);
  const firstRef = useRef(first);
  useEffect(() => {
    onLateRef.current = onLate;
    firstRef.current = first;
  });
  if (wanted && !asked) setAsked(true);

  const onTrouble = useCallback((trouble: FaceTrouble) => {
    const broken = inUseRef.current;
    if (!broken) return;
    inUseRef.current = null;
    const now = Date.now();
    const again = trouble !== "slow" && now - stoppedAtRef.current >= STOPS_APART_MS;
    stoppedAtRef.current = now;
    if (!again) return setFailed(true);
    // With the drawing engine gone too, the phone took everything back: that says nothing about the graphics chip.
    const chipFailed = trouble === "tracker" && !broken.isLost();
    setOpening(({ delegate }) => ({ delegate: chipFailed ? "CPU" : delegate }));
  }, []);

  useEffect(() => {
    if (!asked || failed) return;
    let gone = false;
    let opened: FaceKit | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = async (): Promise<void> => {
      // Lost behind another app: a phone gives nothing back until the player returns.
      await pageInFront();
      if (gone) return;
      timer = setTimeout(() => {
        setLate(true);
        onLateRef.current();
      }, LATE_MS);
      const { openFaceKit } = await import("@/lib/faceFilters/faceKit");
      const ready = await openFaceKit(firstRef.current, opening.delegate);
      if (gone) return ready.close();
      clearTimeout(timer);
      opened = ready;
      inUseRef.current = ready;
      setLate(false);
      setCame(true);
      setKit(ready);
      void ready.lost.then(() => {
        if (!gone) onTrouble("painter");
      });
    };
    open().catch(() => {
      clearTimeout(timer);
      if (!gone) setFailed(true);
    });
    return () => {
      gone = true;
      clearTimeout(timer);
      opened?.close();
      inUseRef.current = null;
      setKit(null);
    };
  }, [asked, failed, onTrouble, opening]);

  return { kit, available: came && !failed && !late, onTrouble };
};

interface PhotoFacesInput {
  kit: FaceKit | null;
  source: SelfieSource | null;
  filter: FunnyFilterId | null;
  /** The picture being made: its size, and the part of the photo it shows. */
  spec: Pick<StoryRenderSpec, "width" | "height" | "photoLayers"> | null;
  onTrouble: (trouble: FaceTrouble) => void;
  /** The filter's drawings didn't come; everything else works. */
  onUndrawable: (filter: FunnyFilterId) => void;
}

interface FoundFaces {
  kit: FaceKit;
  source: SelfieSource;
  filter: FunnyFilterId;
  /** Everybody in the photo. */
  faces: FacePoints[];
  artist: FaceArtist;
}

const searchPhoto = (kit: FaceKit, source: SelfieSource): FaceSearch => {
  const before = source.search;
  // A search that a closed kit never finished is no use.
  if (before && (before.done || before.by === kit)) return before;
  const search: FaceSearch = { by: kit, faces: kit.find(source.canvas), done: false };
  search.faces.then(
    () => {
      search.done = true;
    },
    () => {
      // Not kept: the next try searches again.
      if (source.search === search) source.search = undefined;
    },
  );
  source.search = search;
  return search;
};

/**
 * A funny filter's artist for a finished photo, and how many people it is drawn on in this very picture: a Story shows less
 * of a wide photo than a Post. Nobody: no artist. Null until the photo has been searched and the drawings are here.
 */
export const usePhotoFaces = ({ kit, source, filter, spec, onTrouble, onUndrawable }: PhotoFacesInput): { faceArtist: FaceArtist | null; people: number } | null => {
  const [found, setFound] = useState<FoundFaces | null>(null);
  useEffect(() => {
    if (!kit || !source || !filter) return;
    let gone = false;
    const { faces: search } = searchPhoto(kit, source);
    const drawings = kit.prepare(filter);
    search.catch(() => {
      if (!gone) onTrouble("tracker");
    });
    drawings.catch(() => {
      if (!gone) onUndrawable(filter);
    });
    Promise.all([search, drawings]).then(
      ([faces]) => {
        if (!gone) setFound({ kit, source, filter, faces, artist: kit.stillArtist(faces) });
      },
      () => undefined,
    );
    return () => {
      gone = true;
      setFound(null);
    };
  }, [filter, kit, onTrouble, onUndrawable, source]);

  const current = found && found.kit === kit && found.source === source && found.filter === filter ? found : null;
  return useMemo(() => {
    if (!current || !spec) return null;
    const { width, height } = current.source.canvas;
    const people = facesDrawn(current.filter, current.faces, { width, height }, shownPart(width, height, spec), spec).length;
    return { faceArtist: people > 0 ? current.artist : null, people };
  }, [current, spec]);
};
