"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { type Moment, drawCrowd, prepare } from "@/components/ask/scene";
import { SURVEY_THEME as THEME } from "@/lib/themeTokens";

/** The crowd of 100. It plays each moment once; a tap goes straight to how it ends. */
export const CrowdPanel = ({
  moment, reduce, label, className, onTap, children,
}: {
  moment: Moment;
  reduce: boolean;
  label: string;
  className: string;
  onTap: () => void;
  children?: ReactNode;
}) => {
  const box = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // When this moment began: a resize mid-moment (the keyboard) must not play it again.
  const began = useRef({ id: 0, at: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (began.current.id !== moment.id) began.current = { id: moment.id, at: performance.now() };
    const element = canvas.current;
    if (!element || !size.w || !size.h) return;
    let frame = 0;
    const draw = (at: number) => {
      const context = prepare(element, size.w, size.h);
      if (!context) return;
      const t = Math.max(0, at - began.current.at);
      const settled = reduce || moment.done || moment.ms === 0 || t >= moment.ms + 80;
      drawCrowd(context, size, moment, t, settled);
      if (!settled) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [moment, reduce, size]);

  return (
    <button
      ref={box}
      type="button"
      aria-label={label}
      data-moment={moment.kind}
      data-moment-id={moment.id}
      data-done={moment.done}
      // Skips the moment without closing the keyboard.
      onPointerDown={(event) => event.preventDefault()}
      onClick={onTap}
      className={`relative block w-full overflow-hidden !p-0 ${THEME.panel} ${className}`}
    >
      <canvas
        key={reduce ? moment.id : 0}
        ref={canvas}
        aria-hidden="true"
        className="absolute inset-0 block !h-full w-full motion-reduce:animate-ask-fade"
      />
      {children}
    </button>
  );
};
