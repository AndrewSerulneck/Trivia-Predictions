import { describe, expect, it } from "vitest";
import { surveySecret } from "@/lib/crowdSourced/server/surveyHttp";

describe("survey key (F32)", () => {
  it("uses CROWD_SURVEY_SECRET when set", () => {
    expect(surveySecret({ CROWD_SURVEY_SECRET: "survey", SESSION_SECRET: "session" })).toBe("survey");
  });

  it("falls back to SESSION_SECRET so today's hashes do not change", () => {
    expect(surveySecret({ SESSION_SECRET: "session" })).toBe("session");
    expect(surveySecret({ CROWD_SURVEY_SECRET: "  ", SESSION_SECRET: "session" })).toBe("session");
  });
});
