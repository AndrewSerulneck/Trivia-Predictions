import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { choiceFrom, choiceFromRules, choiceProblem, fitChoice, frequenciesFor, rulesFor, starterChoice, type AdvertiseChoice, type AdvertiseSubject } from "@/lib/social/advertiseChoices";
import type { AutopostSubject } from "@/lib/social/autopostSlots";

// What a bar chooses on "We'll advertise your games", and the rules it becomes (docs/instagram-growth-plan.md Phase C4).

const SUBJECTS: AdvertiseSubject[] = [
  { key: "schedule:abc", label: "Live Trivia", kind: "schedule", game: "live_trivia", weekly: true },
  { key: "game:speed_trivia", label: "Speed Trivia", kind: "game", game: "speed_trivia", weekly: false },
  { key: "whats_on", label: "What's on", kind: "whats_on", game: null, weekly: false },
];

/** Every choice the form can make for a subject, the impossible ones included. */
const everyChoice = (kind: AutopostSubject): AdvertiseChoice[] => {
  const start = starterChoice(kind);
  const flags = [true, false];
  return frequenciesFor(kind).flatMap((frequency) =>
    flags.flatMap((post) =>
      flags.flatMap((story) =>
        flags.flatMap((instagram) =>
          flags.map((facebook) => ({ ...start, frequency, post: { ...start.post, on: post }, story: { ...start.story, on: story }, instagram, facebook })),
        ),
      ),
    ),
  );
};

describe("starting choices (I16)", () => {
  it("a scheduled game: a Post the day before at 5 PM and a Story on game day at noon", () => {
    expect(rulesFor(SUBJECTS[0], starterChoice("schedule"))).toMatchObject([
      { cadence: "every_game", formats: ["post"], timing: "day_before", postHour: 17, providers: ["instagram", "facebook"], postWeekday: null },
      { cadence: "every_game", formats: ["story"], timing: "game_day", postHour: 12, providers: ["instagram"], postWeekday: null },
    ]);
  });

  it("a game that is always open: one Post a week, on Monday", () => {
    expect(rulesFor(SUBJECTS[1], starterChoice("game"))).toMatchObject([{ cadence: "weekly", formats: ["post"], timing: null, postWeekday: 1 }]);
  });
});

describe("choices that can't be done", () => {
  it("says what to pick", () => {
    const start = starterChoice("schedule");
    expect(choiceProblem(start)).toBeNull();
    expect(choiceProblem({ ...start, instagram: false, facebook: false })).toBe("Pick Instagram or Facebook.");
    expect(choiceProblem({ ...start, frequency: "daily_story", instagram: false })).toBe("Stories go to Instagram only.");
    expect(choiceProblem({ ...start, post: { ...start.post, on: false }, story: { ...start.story, on: false } })).toBe("Pick Post or Story.");
  });

  it("a Story every day has no Post; a Page alone has no Story", () => {
    const start = starterChoice("schedule");
    expect(fitChoice("schedule", { ...start, frequency: "daily_story" })).toMatchObject({ post: { on: false }, story: { on: true } });
    expect(fitChoice("schedule", { ...start, instagram: false })).toMatchObject({ post: { on: true }, story: { on: false } });
    expect(fitChoice("game", { ...starterChoice("game"), frequency: "every_game" }).frequency).toBe("weekly");
  });

  it("refuses a request body with anything wrong in it", () => {
    const start = starterChoice("schedule");
    expect(choiceFrom(start)).toEqual(start);
    for (const wrong of [
      null,
      "choice",
      { ...start, frequency: "hourly" },
      { ...start, weekday: 7 },
      { ...start, post: { ...start.post, hour: 24 } },
      { ...start, story: { ...start.story, timing: "noon" } },
      { ...start, instagram: "yes" },
      { ...start, style: "neon" },
    ])
      expect(choiceFrom(wrong)).toBeNull();
  });
});

describe("rules and back", () => {
  it("saved rules read back as the choice that made them", () => {
    for (const subject of SUBJECTS)
      for (const choice of everyChoice(subject.kind)) {
        const rules = rulesFor(subject, choice);
        if (choiceProblem(choice) || rules.length === 0) continue;
        expect(rulesFor(subject, choiceFromRules(rules))).toEqual(rules);
      }
  });
});

describe("every rule the screen can make fits the database", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    const sql = readFileSync("supabase/migrations/20261227211514_social_autopost.sql", "utf8");
    const table = sql.match(/create table public\.social_autopost_rules \([\s\S]*?\n\);/)?.[0];
    await db.exec(`create table public.venues (id text primary key); create table public.venue_owners (id uuid primary key); insert into public.venues values ('v'); ${table}`);
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  it("is accepted, for every kind of subject and every choice", async () => {
    let made = 0;
    for (const subject of SUBJECTS)
      for (const choice of everyChoice(subject.kind))
        for (const rule of rulesFor(subject, choice)) {
          await db.query(
            `insert into public.social_autopost_rules (venue_id, subject, schedule_id, game, cadence, timing, post_hour, post_weekday, formats, providers, show_prize, style, account_ids, status, next_run_at)
             values ('v', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, '{ig-1}', 'active', now())`,
            [rule.subject, rule.scheduleId, rule.game, rule.cadence, rule.timing, rule.postHour, rule.postWeekday, rule.formats, rule.providers, rule.showPrize, rule.style],
          );
          made += 1;
        }
    expect(made).toBeGreaterThan(80);
  }, 60_000);
});
