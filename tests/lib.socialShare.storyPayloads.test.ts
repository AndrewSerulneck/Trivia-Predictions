import { describe, expect, it } from "vitest";
import type { StorySharePayload } from "@/lib/socialShare/contracts";
import { shareWinWords } from "@/lib/socialShare/copyPresets";
import { resolveStoryShareTemplateVariant } from "@/lib/socialShare/storyAssets";
import { buildShareDesignSpec } from "@/lib/socialShare/shareDesigns";
import {
  buildCategoryBlitzStorySharePayload,
  buildLiveTriviaStorySharePayload,
  prepareStorySharePayload,
} from "@/lib/socialShare/storyPayloads";

const basePayload: StorySharePayload = {
  gameType: "live-trivia",
  venueId: "venue-1",
  venueName: "The High Top",
  userId: "user-1",
  username: "ace",
  title: "Trivia Champion",
  subtitle: "Live Trivia at The High Top",
  finalRank: 1,
  finalPoints: 120,
  correctRate: 80,
  isChampion: true,
  achievedAtIso: "2026-07-11T18:00:00.000Z",
};

describe("story share assets", () => {
  it("selects champion and top-three variants from payload stats", () => {
    expect(resolveStoryShareTemplateVariant({ isChampion: true, finalRank: 1 })).toBe("champion");
    expect(resolveStoryShareTemplateVariant({ isChampion: false, finalRank: 3 })).toBe("top3");
    expect(resolveStoryShareTemplateVariant({ isChampion: false, finalRank: 5 })).toBe("default");
  });

  it("lets requested variants override automatic selection", () => {
    expect(resolveStoryShareTemplateVariant({ isChampion: true, finalRank: 1 }, "minimal")).toBe("minimal");
  });

});

describe("the selfie's words", () => {
  it("a win, a place, a game with no ranking and a prize", () => {
    expect(shareWinWords(basePayload)).toEqual({ lead: "I just won", hero: "Live Trivia", title: "Live Trivia Champion" });
    expect(shareWinWords({ ...basePayload, isChampion: false, finalRank: 3 })).toEqual({
      lead: "I finished 3rd in",
      hero: "Live Trivia",
      title: "3rd Place\nLive Trivia",
    });
    expect(shareWinWords({ ...basePayload, isChampion: false, finalRank: null }).lead).toBe("I just played");
    const prize = shareWinWords({ ...basePayload, gameType: "prize", prize: { headline: "$15", headlineKind: "amount", label: "GIFT CARD" } });
    expect(`${prize.lead} ${prize.hero}`).toContain("$15");
  });
});

describe("story share payload builders", () => {
  it("builds a Live Trivia payload from postgame stats", () => {
    const payload = buildLiveTriviaStorySharePayload({
      venueId: "venue-1",
      venueName: "The High Top",
      userId: "user-1",
      username: "ace",
      finalRank: 1,
      finalPoints: 120,
      correctRate: 80,
      achievedAtIso: "2026-07-11T18:00:00.000Z",
    });

    expect(payload).toMatchObject({
      gameType: "live-trivia",
      title: "Trivia Champion",
      subtitle: "Live Trivia at The High Top",
      finalRank: 1,
      finalPoints: 120,
      correctRate: 80,
      isChampion: true,
    });
  });

  it("builds a Category Blitz payload from completion standings", () => {
    const payload = buildCategoryBlitzStorySharePayload({
      venueId: "venue-1",
      venueName: "The High Top",
      userId: "user-2",
      username: "speedy",
      finalRank: 2,
      finalPoints: 45,
      achievedAtIso: "2026-07-11T18:30:00.000Z",
    });

    expect(payload).toMatchObject({
      gameType: "category-blitz",
      title: "Category Blitz Run",
      subtitle: "Category Blitz at The High Top",
      finalRank: 2,
      finalPoints: 45,
      correctRate: null,
      isChampion: false,
    });
  });

  it("prepares render-ready story data without game-page context", () => {
    const prepared = prepareStorySharePayload(basePayload);

    expect(prepared.templateVariant).toBe("champion");
    expect(prepared.stats).toEqual([
      { field: "rank", label: "Rank", value: "1st" },
      { field: "points", label: "Score", value: "120 pts" },
      { field: "correct", label: "Correct", value: "80%" },
    ]);
    expect(prepared.winLine).toBe("I just won Live Trivia at The High Top!");
    expect(prepared.renderSpec).toMatchObject({
      width: 1080,
      height: 1920,
      mirrorPreview: true,
    });
    // The camera's picture is the selfie, with the filter it opens on.
    expect(prepared.renderSpec).toEqual(buildShareDesignSpec(prepared, "selfie", "story", { filter: "house-lights" }));
  });

  it("respects template overrides, and export dimensions", () => {
    const prepared = prepareStorySharePayload(
      {
        ...basePayload,
        finalRank: 4,
        isChampion: false,
      },
      {
        templateVariant: "funny",
        size: "post",
        mirrorPreview: false,
      }
    );

    expect(prepared.templateVariant).toBe("funny");
    expect(prepared.renderSpec).toMatchObject({
      width: 1080,
      height: 1350,
      mirrorPreview: false,
    });
  });
});
