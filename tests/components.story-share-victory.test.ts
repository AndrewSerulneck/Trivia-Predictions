// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StoryShareLauncher } from "@/components/social-share/StoryShareLauncher";
import { SHARE_SELFIE_LABEL, SHARE_VICTORY_SELFIE_LABEL } from "@/lib/socialShare/copyPresets";
import { buildLiveTriviaStorySharePayload, buildPrizeStorySharePayload } from "@/lib/socialShare/storyPayloads";

// Which share button says "victory" (docs/live-trivia-phone-hierarchy-plan.md, CR1.5: C23).

const PLAYER = { venueId: "v1", userId: "u1", username: "Andrew" };
const offers = (label: string) => screen.queryByRole("button", { name: label }) !== null;
afterEach(cleanup);

describe("the share buttons", () => {
  it("1st place on 0 points is no victory: everyone on 0 shares it (C23)", () => {
    render(createElement(StoryShareLauncher, { payload: buildLiveTriviaStorySharePayload({ ...PLAYER, finalRank: 1, finalPoints: 0, isChampion: false }) }));
    expect(offers(SHARE_SELFIE_LABEL)).toBe(true);
    expect(offers(SHARE_VICTORY_SELFIE_LABEL)).toBe(false);
  });

  it("a podium place with points is one", () => {
    render(createElement(StoryShareLauncher, { payload: buildLiveTriviaStorySharePayload({ ...PLAYER, finalRank: 3, finalPoints: 10, isChampion: false }) }));
    expect(offers(SHARE_VICTORY_SELFIE_LABEL)).toBe(true);
  });

  it("so is a prize, which has no points", () => {
    render(createElement(StoryShareLauncher, { payload: buildPrizeStorySharePayload({ ...PLAYER, prize: { headline: "$15", headlineKind: "amount", label: "GIFT CARD" } }) }));
    expect(offers(SHARE_VICTORY_SELFIE_LABEL)).toBe(true);
  });
});
