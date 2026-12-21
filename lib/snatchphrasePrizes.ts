// The Snatchphrase Prize (docs/snatchphrase-plan.md D14): a points target, counted only from Snatchphrase solves. The
// game has no schedule (it runs whenever a player opens it), so these stand in for one. Client-safe and pure.

import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import type { RewardScheduleShape } from "@/lib/rewardTerms";
import type { CampaignRecurringType } from "@/types";

export const SNATCHPHRASE_PRIZE_DEFINITION_ID = "snatchphrase_challenge";

export const SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE = `${SNATCHPHRASE_NAME} prizes aren't available.`;

/** Every day. Monday first: a weekly Prize's week starts on the first of these. */
export const SNATCHPHRASE_PRIZE_DAYS: readonly string[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** To the terms sentence, a game played every day. */
export const SNATCHPHRASE_PRIZE_SCHEDULE_SHAPES: readonly RewardScheduleShape[] = [{ recurringType: "daily", weekdayCount: 7 }];

/** There is no "next game" to pin a one-time Prize to, so it always repeats. */
export const SNATCHPHRASE_PRIZE_CADENCES: readonly CampaignRecurringType[] = ["daily", "weekly", "monthly", "yearly"];
