"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FunnyFilterId } from "@/lib/faceFilters/filters";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import type { FaceArtist } from "@/lib/socialShare/contracts";
import type { SelfieSource } from "./useSelfiePicture";

/** Filters that aren't here by then are only offered, never switched to; one that stopped gives way to the usual look. */
const LATE_MS = 8000;
/** A phone may take its drawing engine back once (another app needed it). Twice, and it is left alone. */
const MOST_TRIES = 2;

/**
 * The face tracker and the drawings, loaded the first time a funny filter is `wanted` and kept until the sheet closes; the
 * drawings of `first` come along, so it can be on screen at once. `available` is false until they are here, while they are
 * late, and for good once this phone can't run them or can't keep up: the usual filters are then all there is. `onLate`:
 * stay on one of those.
 */
export const useFaceKit = (wanted: boolean, first: FunnyFilterId | null, onLate: () => void) => {
  const [asked, setAsked] = useState(wanted);
  const [tries, setTries] = useState(1);
  const [kit, setKit] = useState<FaceKit | null>(null);
  const [late, setLate] = useState(false);
  const [failed, setFailed] = useState(false);
  // It was here once: while it is opened again, its filters stay on offer.
  const [came, setCame] = useState(false);
  const onLateRef = useRef(onLate);
  const firstRef = useRef(first);
  useEffect(() => {
    onLateRef.current = onLate;
    firstRef.current = first;
  });
  if (wanted && !asked) setAsked(true);

  useEffect(() => {
    if (!asked || failed) return;
    let gone = false;
    let opened: FaceKit | null = null;
    const timer = setTimeout(() => {
      setLate(true);
      onLateRef.current();
    }, LATE_MS);
    void import("@/lib/faceFilters/faceKit")
      .then(({ openFaceKit }) => openFaceKit(firstRef.current))
      .then(
        (ready) => {
          if (gone) return ready.close();
          clearTimeout(timer);
          opened = ready;
          setLate(false);
          setCame(true);
          setKit(ready);
        },
        () => {
          clearTimeout(timer);
          if (!gone) setFailed(true);
        },
      );
    return () => {
      gone = true;
      clearTimeout(timer);
      opened?.close();
      setKit(null);
    };
  }, [asked, failed, tries]);

  const onTrouble = useCallback((trouble: FaceTrouble) => {
    if (trouble === "stopped" && tries < MOST_TRIES) setTries(tries + 1);
    else setFailed(true);
  }, [tries]);
  return { kit, available: came && !failed && !late, onTrouble };
};

interface FoundFaces {
  kit: FaceKit;
  source: SelfieSource;
  filter: FunnyFilterId;
  /** Null: nobody in the photo. */
  faceArtist: FaceArtist | null;
}

/** A funny filter's artist for a finished photo. Null until the photo has been searched and the drawings are here. */
export const usePhotoFaces = (kit: FaceKit | null, source: SelfieSource | null, filter: FunnyFilterId | null, onTrouble: (trouble: FaceTrouble) => void): FoundFaces | null => {
  const [found, setFound] = useState<FoundFaces | null>(null);
  useEffect(() => {
    if (!kit || !source || !filter) return;
    let gone = false;
    source.faces ??= kit.find(source.canvas);
    Promise.all([source.faces, kit.prepare(filter)]).then(
      ([faces]) => {
        if (!gone) setFound({ kit, source, filter, faceArtist: faces.length > 0 ? kit.stillArtist(faces) : null });
      },
      () => {
        // Not kept: the next try searches again.
        source.faces = undefined;
        if (!gone) onTrouble("stopped");
      },
    );
    return () => {
      gone = true;
      setFound(null);
    };
  }, [filter, kit, onTrouble, source]);
  return found && found.kit === kit && found.source === source && found.filter === filter ? found : null;
};
