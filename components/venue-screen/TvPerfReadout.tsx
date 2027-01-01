"use client";

import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FxContext } from "@/components/venue-screen/fx/FxCanvas";
import { tvAppSystem, tvAppVersion } from "@/lib/tvApp";
import { getTvPerfEvents, readTvPerfFlags, subscribeTvPerfEvents, subscribeTvPerfFlags } from "@/lib/tvPerf";

// `?tvperf=1`, or the remote shortcut in `useTvMenu`: a corner panel of live numbers for TV smoothness work
// (docs/tv-app-smoothness-plan.md Phase 1, docs/tv-live-game-polish-plan.md Phase 1).
// Frame and long-task numbers are collected in refs and written to the panel twice a second; React state changes
// only for those writes and for new event marks. It makes no requests.

const WINDOW_MS = 5_000;
const REFRESH_MS = 500;
const LONG_TASK_WINDOW_MS = 5_000;

const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

export const TvPerfReadout = () => {
  // False on the server and during hydration, then the real flag.
  const enabled = useSyncExternalStore(subscribeTvPerfFlags, () => readTvPerfFlags().perf, () => false);
  const [rows, setRows] = useState<Array<[string, string]>>([]);
  const events = useSyncExternalStore(subscribeTvPerfEvents, getTvPerfEvents, getTvPerfEvents);
  const frames = useRef<Array<{ at: number; dt: number }>>([]);
  const longTasks = useRef<Array<{ at: number; ms: number }>>([]);
  const presses = useRef<number[]>([]);
  // The effects canvas's tier (full / lite / off), read with the other numbers.
  const fx = useContext(FxContext);

  useEffect(() => {
    if (!enabled) return;
    // Switched off and on again: start clean (the observer hands the buffered long tasks back).
    frames.current = [];
    longTasks.current = [];
    presses.current = [];
    let raf = 0;
    let last = performance.now();
    // Worst frame since the screen last changed, and what it changed to.
    let screen = "-";
    let worstOnScreen = 0;
    let seen = getTvPerfEvents().at(-1);
    const unsubscribe = subscribeTvPerfEvents(() => {
      const events = getTvPerfEvents();
      const fresh = events.slice(seen ? events.indexOf(seen) + 1 : 0);
      seen = events.at(-1);
      const changed = fresh.filter((event) => event.screen).at(-1);
      if (!changed) return;
      screen = changed.name;
      worstOnScreen = 0;
    });
    const onFrame = (now: number) => {
      worstOnScreen = Math.max(worstOnScreen, now - last);
      frames.current.push({ at: now, dt: now - last });
      last = now;
      while (frames.current.length > 0 && now - frames.current[0].at > WINDOW_MS) frames.current.shift();
      raf = window.requestAnimationFrame(onFrame);
    };
    raf = window.requestAnimationFrame(onFrame);

    let observer: PerformanceObserver | null = null;
    try {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longTasks.current.push({ at: entry.startTime, ms: entry.duration });
      });
      observer.observe({ type: "longtask", buffered: true });
    } catch {
      observer = null;
    }

    // Press → the frame after the next one (the press has been painted by then).
    const onKey = () => {
      const pressedAt = performance.now();
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => {
          presses.current.push(performance.now() - pressedAt);
          if (presses.current.length > 40) presses.current.shift();
        }),
      );
    };
    window.addEventListener("keydown", onKey, true);

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dts = frames.current.map((f) => f.dt);
      const span = frames.current.length > 1 ? now - frames.current[0].at : 0;
      const fps = span > 0 ? (frames.current.length / span) * 1000 : 0;
      const first5 = longTasks.current.filter((t) => t.at <= LONG_TASK_WINDOW_MS);
      const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      const heap = memory ? { used: memory.usedJSHeapSize } : undefined;
      const sorted = [...presses.current].sort((a, b) => a - b);
      const version = tvAppVersion(navigator.userAgent);
      setRows([
        ["app", version ?? "not the TV app"],
        ["system", tvAppSystem(navigator.userAgent) ?? "browser"],
        ["effects", fx?.tier() ?? "-"],
        ["viewport", `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x`],
        ["fps (5 s)", fps.toFixed(1)],
        ["worst frame (5 s)", `${Math.round(Math.max(0, ...dts))} ms`],
        ["worst since change", `${Math.round(worstOnScreen)} ms (${screen})`],
        [
          "long tasks",
          `${longTasks.current.length} (first 5 s: ${first5.length}, worst ${Math.round(
            Math.max(0, ...longTasks.current.map((t) => t.ms)),
          )} ms)`,
        ],
        [
          "press → frame",
          sorted.length ? `last ${Math.round(presses.current[presses.current.length - 1])} · med ${Math.round(median(sorted))} · p95 ${Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? sorted[sorted.length - 1])} ms` : "-",
        ],
        ["heap", heap ? `${(heap.used / 1_048_576).toFixed(0)} MB` : "-"],
      ]);
    }, REFRESH_MS);

    return () => {
      window.cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("keydown", onKey, true);
      window.clearInterval(timer);
      unsubscribe();
    };
  }, [enabled, fx]);

  if (!enabled) return null;

  const pick = [...events].reverse().find((e) => e.name === "pick");
  const shown = pick ? events.find((e) => e.name === "shown" && e.at >= pick.at) : undefined;
  const pickRow = pick ? (shown ? `${shown.at - pick.at} ms` : "waiting") : "-";

  return (
    <dl
      data-testid="tv-perf-readout"
      className="pointer-events-none fixed right-2 top-2 z-[100] max-w-[44rem] rounded bg-black/90 p-2 text-caption font-bold leading-snug text-white"
    >
      {[...rows, ["pick → shown", pickRow] as [string, string]].map(([k, v]) => (
        <div key={k} className="flex gap-2">
          <dt className="text-ht-cyan-300">{k}</dt>
          <dd className="break-all">{v}</dd>
        </div>
      ))}
      <div className="mt-1 border-t border-white/30 pt-1">
        {events.slice(-12).map((e, i) => (
          <div key={`${e.name}-${e.at}-${i}`} className="flex gap-2">
            <dt className="text-ht-cyan-300">{e.at} ms</dt>
            <dd>{e.name}</dd>
          </div>
        ))}
      </div>
    </dl>
  );
};
