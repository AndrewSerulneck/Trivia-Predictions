import { useEffect, useLayoutEffect, useRef } from "react";
import type { TopicChange } from "@/types/questionTopicStops";

export const STOP_TOPIC_ENDPOINT = "/api/admin/trivia/stopped-topics";
export const STOP_TOPIC_LABEL = "Too much of this";

export const postTopicStop = async <T,>(body: unknown): Promise<T> => {
  const response = await fetch(STOP_TOPIC_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Try again.");
  return payload;
};

/** Runs `onChange` once for each stop or Undo made while the list is mounted. */
export const useTopicChange = (change: TopicChange | null | undefined, onChange: (change: TopicChange) => void) => {
  const seen = useRef(change?.seq ?? 0);
  const latest = useRef(onChange);
  useLayoutEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    if (!change || change.seq === seen.current) return;
    seen.current = change.seq;
    latest.current(change);
  }, [change]);
};
