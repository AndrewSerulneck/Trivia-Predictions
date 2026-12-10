// The Catchphrase Prize (docs/catchphrase-plan.md D14): a points target, counted only from Catchphrase solves. The
// game has no schedule (it runs whenever a player opens it), so these stand in for one. Client-safe and pure.

import { CATCHPHRASE_NAME } from "@/lib/catchphraseShared";
import type { RewardScheduleShape } from "@/lib/rewardTerms";
import type { CampaignRecurringType } from "@/types";

export const CATCHPHRASE_PRIZE_DEFINITION_ID = "catchphrase_challenge";

export const CATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE = `${CATCHPHRASE_NAME} prizes aren't available.`;

/** Every day. Monday first: a weekly Prize's week starts on the first of these. */
export const CATCHPHRASE_PRIZE_DAYS: readonly string[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** To the terms sentence, a game played every day. */
export const CATCHPHRASE_PRIZE_SCHEDULE_SHAPES: readonly RewardScheduleShape[] = [{ recurringType: "daily", weekdayCount: 7 }];

/** There is no "next game" to pin a one-time Prize to, so it always repeats. */
export const CATCHPHRASE_PRIZE_CADENCES: readonly CampaignRecurringType[] = ["daily", "weekly", "monthly", "yearly"];
