// What this player has already been shown on this phone, and never needs again (docs/crowd-sourced-plan.md D50). Kept in
// the browser only: no request, no database row, and the cards never wait for the network.
import { getAccountId, getUserId } from "@/lib/storage";
import type { CrowdSourcedHint } from "@/lib/crowdSourced/howToPlay";

export type Lesson = "cards" | `hint:${CrowdSourcedHint}`;

/** One per player per phone: the account where the phone knows it, so another bar doesn't start over. */
export const learnedStorageKey = (lesson: Lesson): string => `tp_crowd_sourced_seen:${lesson}:${getAccountId() || getUserId() || ""}`;

export const hasLearned = (lesson: Lesson): boolean => {
  try {
    return localStorage.getItem(learnedStorageKey(lesson)) !== null;
  } catch {
    return false;
  }
};

export const markLearned = (lesson: Lesson): void => {
  try {
    localStorage.setItem(learnedStorageKey(lesson), "1");
  } catch {
    // Storage unavailable: it simply shows again next time.
  }
};
