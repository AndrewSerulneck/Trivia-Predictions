"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Fades its content up the first time it scrolls into view. Only with motion allowed: under
 * `prefers-reduced-motion` the classes below never apply, so the content is simply there.
 */
export const Reveal = ({ className = "", children }: { className?: string; children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      // No observer (very old browser, tests): show it rather than hide it for good.
      queueMicrotask(() => setShown(true));
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`motion-safe:transition motion-safe:duration-700 motion-safe:ease-out ${
        shown ? "" : "motion-safe:translate-y-7 motion-safe:opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
};
