"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const SHUTTER_TIMER_SECONDS = 3;

/** Counts 3, 2, 1, then calls `onFire`. `count` is null when it isn't counting; `cancel` stops it. */
export const useShutterTimer = (onFire: () => void) => {
  const [count, setCount] = useState<number | null>(null);
  const onFireRef = useRef(onFire);
  useEffect(() => {
    onFireRef.current = onFire;
  });

  useEffect(() => {
    if (count === null) return;
    const timer = window.setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        return;
      }
      setCount(null);
      onFireRef.current();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [count]);

  const start = useCallback(() => setCount(SHUTTER_TIMER_SECONDS), []);
  const cancel = useCallback(() => setCount(null), []);
  return { count, start, cancel };
};
