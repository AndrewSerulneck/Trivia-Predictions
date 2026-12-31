"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { haptic } from "@/lib/haptics";
import {
  BEFORE_POP_UP_MS, POP_UP_MS, ROUND_OVER_MS, UP_NEXT_MS, hasPoppedUp, isTimeForPopUp, isTimeToBuzz, rememberPopUp,
} from "@/lib/liveTriviaBreak";

const TICK_MS = 250;
/** Below zero while a game or a round is on its way. */
const LEAST_SECONDS = -30;
const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, TICK_MS);
  return () => window.clearInterval(timer);
};
const never = () => () => {};

/** Seconds until `endsAt`, counted on the phone: weak Wi-Fi can't freeze it. 0 when there is no end. */
export const useSecondsUntil = (endsAt: number): number =>
  useSyncExternalStore(
    endsAt ? subscribe : never,
    () => (endsAt ? Math.max(LEAST_SECONDS, Math.ceil((endsAt - Date.now()) / 1000)) : 0),
    () => 0,
  );

type RoundBreak = {
  /** The player, the game, its day and the round. "" outside a break, and in the final results. */
  id: string;
  secondsLeft: number;
  /** A question or its answer is on. */
  isInQuestion: boolean;
  /** The break is what they are looking at. */
  isOnScreen: boolean;
  adDelaySeconds: number;
  isAdOpen: boolean;
  /** Called once for each break, when the partner's delay is over and nothing else is showing. */
  onAdDue: (id: string) => void;
};

/**
 * What happens in a break, one thing at a time: "Round 1 over" and "Up next" (the page's animation), the pop-up, then the sponsor
 * ad. It also buzzes at 1:00 and 0:10.
 */
export const useRoundBreak = ({ id, secondsLeft, isInQuestion, isOnScreen, adDelaySeconds, isAdOpen, onAdDue }: RoundBreak) => {
  // Each holds the break it is true for, so the next break starts afresh.
  const [opened, setOpened] = useState("");
  const [popUp, setPopUp] = useState("");
  const [popped, setPopped] = useState("");
  const [adDue, setAdDue] = useState("");
  const adShown = useRef("");
  const lowest = useRef({ id: "", seconds: 0 });

  const sawQuestion = useRef(false);
  useEffect(() => {
    if (isInQuestion) sawQuestion.current = true;
  }, [isInQuestion]);
  useEffect(() => {
    if (!id) return;
    // Someone who opens the game in the middle of a break isn't shown how it began.
    const opening = sawQuestion.current ? ROUND_OVER_MS + UP_NEXT_MS : 0;
    sawQuestion.current = false;
    const timer = window.setTimeout(() => {
      if (hasPoppedUp(id)) setPopped(id);
      setOpened(id);
    }, opening + BEFORE_POP_UP_MS);
    return () => window.clearTimeout(timer);
  }, [id]);
  useEffect(() => {
    if (!id) return;
    const timer = window.setTimeout(() => setAdDue(id), adDelaySeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [adDelaySeconds, id]);

  const isPopUpOpen = Boolean(id) && popUp === id;
  const closePopUp = useCallback(() => {
    setPopped(id);
    setPopUp("");
  }, [id]);

  const isPopUpDone = popped === id || !isTimeForPopUp(secondsLeft);
  useEffect(() => {
    if (!id || opened !== id || isPopUpDone || isPopUpOpen || isAdOpen || !isOnScreen) return;
    const timer = window.setTimeout(() => {
      rememberPopUp(id);
      setPopUp(id);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id, isAdOpen, isOnScreen, isPopUpDone, isPopUpOpen, opened]);
  useEffect(() => {
    if (!isPopUpOpen) return;
    const timer = window.setTimeout(closePopUp, POP_UP_MS);
    return () => window.clearTimeout(timer);
  }, [closePopUp, isPopUpOpen]);

  useEffect(() => {
    if (!id || adDue !== id || opened !== id || adShown.current === id || isPopUpOpen) return;
    // The pop-up goes first, unless it can't be seen now.
    if (!isPopUpDone && !isAdOpen && isOnScreen) return;
    adShown.current = id;
    onAdDue(id);
  }, [adDue, id, isAdOpen, isOnScreen, isPopUpDone, isPopUpOpen, onAdDue, opened]);

  useEffect(() => {
    if (!id) return;
    const before = lowest.current;
    lowest.current = { id, seconds: before.id === id ? Math.min(before.seconds, secondsLeft) : secondsLeft };
    if (before.id !== id || !isOnScreen || document.visibilityState !== "visible") return;
    if (isTimeToBuzz(before.seconds, secondsLeft)) haptic("warning");
  }, [id, isOnScreen, secondsLeft]);

  return { isPopUpOpen: isPopUpOpen && !isAdOpen, closePopUp };
};
