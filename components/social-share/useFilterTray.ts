"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { prefersReducedMotion } from "@/components/owner/sheet/sheetMotion";
import type { SelfieLookId } from "@/lib/socialShare/selfieFilters";

/** From one round picture's middle to the next (FilterTray.tsx: 60px wide, 12px apart). */
export const TRAY_STEP_PX = 72;
/** A drag at least this long, and more sideways than up or down, moves one filter. */
const SWIPE_PX = 40;
/** A finger wobbles this much without meaning to drag. */
const WOBBLE_PX = 6;
/** This long without moving, the row has come to rest. */
const REST_MS = 120;

/** Where the row is, for the live picture: `right` covers the right part of the picture. */
export interface TrayPlace {
  left: SelfieLookId;
  right: SelfieLookId | null;
  covered: number;
}

interface FilterTrayInput {
  filters: readonly SelfieLookId[];
  filter: SelfieLookId;
  onChoose: (next: SelfieLookId) => void;
  /** A finger has started to move the row: from here on only the player changes the filter. */
  onHold: () => void;
  /** The picture is being shared: nothing may change it. */
  disabled: boolean;
  /** Each choice draws a new finished picture: choose only once the row has come to rest, not on the way. */
  waitForRest: boolean;
}

/**
 * The row of filters (docs/funny-selfie-filters-plan.md G21a): a native sideways scroller whose position says which
 * filter is on and how far the next one has come across. Dragging the picture moves the same row. It stops at both ends.
 */
export const useFilterTray = ({ filters, filter, onChoose, onHold, disabled, waitForRest }: FilterTrayInput) => {
  const rowRef = useRef<HTMLDivElement | null>(null);
  // What is passing under the ring while the row moves; null at rest, when it is the choice.
  const [passing, setPassing] = useState<SelfieLookId | null>(null);
  // A slide we started, from one filter to another; what lies between is passed over.
  const slideRef = useRef<{ from: number; to: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; left: number; pointer: number; whole: boolean; scale: number; moved: boolean } | null>(null);
  // A finger or a wheel is on the row itself, or it is still running on from one: this scrolling is not ours.
  const touchedRef = useRef(false);
  const swallowClickRef = useRef(false);
  const restRef = useRef(0);
  // The filters and choice the row was last laid out for.
  const laidOutRef = useRef({ filters, filter });
  const now = useRef({ filters, filter, onChoose, onHold, disabled, waitForRest });
  useLayoutEffect(() => {
    now.current = { filters, filter, onChoose, onHold, disabled, waitForRest };
  });

  const choose = useCallback((next: SelfieLookId) => {
    if (next !== now.current.filter) now.current.onChoose(next);
  }, []);

  const jump = useCallback((to: number) => {
    slideRef.current = null;
    if (rowRef.current) rowRef.current.scrollLeft = to * TRAY_STEP_PX;
  }, []);

  /** Chooses the filter at a place, at once, and brings it into the ring. Said even of the one already on: the player means it. */
  const slideTo = useCallback((place: number) => {
    const row = rowRef.current;
    const { filters: order } = now.current;
    const to = Math.max(0, Math.min(order.length - 1, place));
    setPassing(null);
    if (row) {
      const at = row.scrollLeft / TRAY_STEP_PX;
      if (prefersReducedMotion()) jump(to);
      else if (slideRef.current || Math.abs(at - to) * TRAY_STEP_PX >= 1) {
        // Next door it goes on from where the finger left it; farther away it goes straight there.
        const from = Math.abs(at - to) <= 1 ? (at < to ? to - 1 : to + 1) : Math.round(at);
        slideRef.current = { from, to };
        row.scrollTo({ left: to * TRAY_STEP_PX, behavior: "smooth" });
      }
    }
    now.current.onChoose(order[to]);
  }, [jump]);

  const atRest = useCallback(() => {
    const row = rowRef.current;
    if (!row || dragRef.current) return;
    delete row.dataset.dragged;
    touchedRef.current = false;
    const { filters: order, filter: on, disabled: held } = now.current;
    const to = held ? order.indexOf(on) : (slideRef.current?.to ?? Math.max(0, Math.min(order.length - 1, Math.round(row.scrollLeft / TRAY_STEP_PX))));
    // A slide can be cut short, by a finger on the row or by the browser. While sharing, the row goes back.
    if ((held || slideRef.current) && Math.abs(row.scrollLeft - to * TRAY_STEP_PX) >= 1) row.scrollLeft = to * TRAY_STEP_PX;
    slideRef.current = null;
    setPassing(null);
    choose(order[to]);
  }, [choose]);

  const restSoon = useCallback(() => {
    window.clearTimeout(restRef.current);
    restRef.current = window.setTimeout(atRest, REST_MS);
  }, [atRest]);

  const onScroll = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    restSoon();
    const { filters: order, waitForRest: waits, disabled: held } = now.current;
    if (slideRef.current || held) return;
    if (touchedRef.current) now.current.onHold();
    const near = order[Math.max(0, Math.min(order.length - 1, Math.round(row.scrollLeft / TRAY_STEP_PX)))];
    setPassing(near);
    if (!waits) choose(near);
  }, [choose, restSoon]);

  useEffect(() => () => window.clearTimeout(restRef.current), []);

  /** A finger on the row takes over from a slide of ours. */
  const onTouch = useCallback(() => {
    slideRef.current = null;
    touchedRef.current = true;
  }, []);

  /** The camera and the finished picture each have their own row; a new one starts where the choice is. */
  const attach = useCallback((row: HTMLDivElement | null) => {
    rowRef.current = row;
    dragRef.current = null;
    touchedRef.current = false;
    if (row) jump(now.current.filters.indexOf(now.current.filter));
  }, [jump]);

  // Chosen somewhere else, or other filters are on offer: the ring stays on the choice, even in the middle of a swipe.
  useLayoutEffect(() => {
    const before = laidOutRef.current;
    laidOutRef.current = { filters, filter };
    const row = rowRef.current;
    const to = filters.indexOf(filter);
    if (before.filters !== filters) {
      const same = before.filter === filter;
      const was = before.filters.indexOf(filter);
      const off = row && same ? row.scrollLeft / TRAY_STEP_PX - was : 0;
      jump(to + (Math.abs(off) < 1 ? off : 0));
      // A finger that is down goes on from the same filter's new place, or starts from the new filter.
      if (dragRef.current) dragRef.current.left = same ? dragRef.current.left + (to - was) * TRAY_STEP_PX : to * TRAY_STEP_PX;
    } else if (before.filter !== filter) {
      const sliding = slideRef.current !== null && slideRef.current.to === to;
      if (row && !dragRef.current && !sliding && Math.round(row.scrollLeft / TRAY_STEP_PX) !== to) jump(to);
    }
  }, [filter, filters, jump]);

  // A share opens while the row is on its way somewhere: back to the picture that is being shared.
  useLayoutEffect(() => {
    if (!disabled) return;
    dragRef.current = null;
    jump(now.current.filters.indexOf(now.current.filter));
    restSoon();
  }, [disabled, jump, restSoon]);

  /** Read at every camera frame. */
  const place = useCallback((): TrayPlace => {
    const { filters: order, filter: on } = now.current;
    const row = rowRef.current;
    const alone: TrayPlace = { left: on, right: null, covered: 0 };
    if (!row) return alone;
    const at = Math.max(0, Math.min(order.length - 1, row.scrollLeft / TRAY_STEP_PX));
    const slide = slideRef.current;
    const [first, last] = slide ? [Math.min(slide.from, slide.to), Math.max(slide.from, slide.to)] : [Math.floor(at), Math.ceil(at)];
    if (first === last || !order[first] || !order[last]) return alone;
    const covered = Math.max(0, Math.min(1, (at - first) / (last - first)));
    if (covered < 0.01) return { left: order[first], right: null, covered: 0 };
    if (covered > 0.99) return { left: order[last], right: null, covered: 0 };
    return { left: order[first], right: order[last], covered };
  }, []);

  // ── Dragging by hand: the picture, and the ring that lies over the row ──

  const dragBy = useMemo(() => {
    const finish = (event: PointerEvent, canceled: boolean): void => {
      const drag = dragRef.current;
      if (!drag || drag.pointer !== event.pointerId) return;
      dragRef.current = null;
      const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
      const { filters: order } = now.current;
      const from = Math.max(0, Math.min(order.length - 1, Math.round(drag.left / TRAY_STEP_PX)));
      const swiped = !canceled && Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy);
      if (swiped) {
        // One along; the ring can also be dragged past several.
        const passed = drag.whole ? 1 : Math.max(1, Math.round(Math.abs(dx) / TRAY_STEP_PX));
        slideTo(from + (dx < 0 ? passed : -passed));
      } else if (drag.moved) slideTo(from);
      // The click that ends a drag is not a tap.
      if (drag.moved) {
        // It may already be where it is going, and then nothing scrolls.
        restSoon();
        swallowClickRef.current = true;
        window.setTimeout(() => {
          swallowClickRef.current = false;
        }, 0);
      }
    };
    return (whole: boolean) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        const row = rowRef.current;
        // A drag still open here was let go outside the page.
        if (!row || !event.isPrimary) return;
        const scale = whole ? TRAY_STEP_PX / (event.currentTarget.clientWidth || 1) : 1;
        // A new touch takes over a slide that is still going: it counts from where that was heading.
        const left = slideRef.current ? slideRef.current.to * TRAY_STEP_PX : row.scrollLeft;
        dragRef.current = { x: event.clientX, y: event.clientY, left, pointer: event.pointerId, whole, scale, moved: false };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const [row, drag] = [rowRef.current, dragRef.current];
        if (!row || !drag || drag.pointer !== event.pointerId) return;
        // A mouse that comes back with no button down.
        if (event.pointerType === "mouse" && event.buttons === 0) return finish(event, true);
        const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
        if (!drag.moved) {
          if (Math.abs(dx) < WOBBLE_PX || Math.abs(dx) <= Math.abs(dy)) return;
          drag.moved = true;
          now.current.onHold();
          event.currentTarget.setPointerCapture?.(event.pointerId);
          slideRef.current = null;
          row.dataset.dragged = "";
        }
        row.scrollLeft = drag.left - dx * drag.scale;
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => finish(event, false),
      onPointerCancel: (event: PointerEvent<HTMLElement>) => finish(event, true),
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (!swallowClickRef.current) return;
        swallowClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    });
  }, [restSoon, slideTo]);
  const pictureDrag = useMemo(() => (disabled ? {} : dragBy(true)), [disabled, dragBy]);
  const ringDrag = useMemo(() => (disabled ? {} : dragBy(false)), [disabled, dragBy]);

  return { filters, nearest: !disabled && passing && filters.includes(passing) ? passing : filter, moving: passing !== null, disabled, attach, onScroll, onTouch, slideTo, place, pictureDrag, ringDrag };
};

export type FilterTrayState = ReturnType<typeof useFilterTray>;
