import "server-only";

import { canScheduleCrowdSourced } from "@/lib/crowdSourced/flags";
import { startingWithin } from "@/lib/crowdSourced/nights/calendar";
import { claimReminders } from "@/lib/crowdSourced/server/nightStore";
import { listNightSchedules } from "@/lib/crowdSourced/server/schedules";
import { disablePushDevices } from "@/lib/push/devices";
import { isPushSendingConfigured, sendPushMessages, type PushMessage } from "@/lib/push/fcm";
import { GAME_REMINDER_LEAD_MS, gameReminderBody, loadGamePhones } from "@/lib/push/gameReminders";
import { venuePushPath } from "@/lib/pushLanding";
import { getVenueDisplayName } from "@/lib/venueDisplayName";

// "Crowd Sourced starts soon" (docs/crowd-sourced-plan.md Phase 13): the Live Trivia reminder for a game night, in the same
// 5-minute sweep and to the same phones (category `games`). Each evening is claimed once, before anything is sent.
//
// Cost: switched off, or push off → nothing. On → one read of the active schedules per run (288 a day); only when an
// evening is inside 30 minutes: one claim, one phone read per 150 venues, one HTTP call per phone.

export const NIGHT_REMINDER_TITLE = "Crowd Sourced starts soon";

export interface NightReminderReport { upcoming: number; claimed: number; sent: number; failed: number }

/** Null: switched off, and nothing was read. */
export const sendNightStartPushes = async (nowMs: number = Date.now()): Promise<NightReminderReport | null> => {
  if (!canScheduleCrowdSourced() || !isPushSendingConfigured()) return null;
  const upcoming = (await listNightSchedules()).flatMap((schedule) =>
    startingWithin({ ...schedule, startMs: Date.parse(schedule.startTime) }, nowMs, GAME_REMINDER_LEAD_MS).map((evening) => ({ ...evening, venueId: schedule.venueId })));
  const report: NightReminderReport = { upcoming: upcoming.length, claimed: 0, sent: 0, failed: 0 };
  if (!upcoming.length) return report;

  const mine = new Set(await claimReminders(upcoming));
  const claimed = upcoming.filter((evening) => mine.has(evening.scheduleId));
  report.claimed = claimed.length;
  const phones = claimed.length ? await loadGamePhones(claimed.map((evening) => evening.venueId), nowMs) : new Map<string, never[]>();
  const messages: Array<PushMessage & { deviceId: string }> = [];
  for (const evening of claimed) {
    const devices = phones.get(evening.venueId) ?? [];
    if (!devices.length) continue;
    const body = gameReminderBody(evening.startsAt, evening.timezone, await getVenueDisplayName(evening.venueId));
    const path = venuePushPath(evening.venueId, "games");
    messages.push(...devices.map(({ id, token }) => ({ deviceId: id, token, title: NIGHT_REMINDER_TITLE, body, path })));
  }
  if (!messages.length) return report;

  const dead: string[] = [];
  (await sendPushMessages(messages)).forEach((result, i) => {
    if (result.ok) report.sent += 1;
    else {
      report.failed += 1;
      if (result.dead) dead.push(messages[i].deviceId);
    }
  });
  await disablePushDevices(dead, "fcm-dead-token");
  console.info("[Push] night-reminders", report);
  return report;
};
