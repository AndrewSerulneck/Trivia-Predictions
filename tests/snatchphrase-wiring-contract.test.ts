// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_TILE_THEMES } from "@/components/game-themes/gameTileThemes";
import { CreateRewardWizard, type CreateRewardSubmission } from "@/components/rewards/CreateRewardWizard";
import { resolvePageKey } from "@/components/ui/PopupAds";
import { VenueGamesPanel } from "@/components/venue/VenueGamesPanel";
import { rewardPlayVenueGameKey } from "@/components/venue/venueHubShared";
import { SNATCHPHRASE_PRIZE_DEFINITION_ID as ID, SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE } from "@/lib/snatchphrasePrizes";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import { rewardTermsText, type OwnerCompetition } from "@/lib/ownerRewardDisplay";
import type { PromoPrizeSource } from "@/lib/promo/promoPrizes";
import { promoFocusOption, promoOptions } from "@/lib/promo/promoSubjects";
import { describeReward, describeRewardWin, type RewardDescriptionInput } from "@/lib/rewardDescription";
import { getRewardDefinition, offeredRewardDefinitions } from "@/lib/rewardDefinitions";
import { placeRewards, type PlacementCampaign } from "@/lib/results/rewardPlacement";
import { venueHomeCardState } from "@/lib/seasonalGames";
import { VENUE_GAME_CARD_BY_KEY, VENUE_HOME_GAME_KEYS, type VenueGameKey } from "@/lib/venueGameCards";

// Where the rest of the site meets Snatchphrase (docs/snatchphrase-plan.md Phase 5): Venue Home, Prizes, Share to social,
// ads. Off, nobody can tell it exists.

const mocks = vi.hoisted(() => ({ create: vi.fn(async (input: Record<string, unknown>) => ({ id: "p1", ...input })) }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/venue/v1" }));
vi.mock("@/lib/challengeCampaigns", () => ({ createChallengeCampaign: mocks.create, computeUpcomingCycleStart: () => null }));

const { createReward, resolveRewardCreationContext } = await import("@/lib/rewards");

const FLAG = "NEXT_PUBLIC_SNATCHPHRASE_ENABLED";
const NOW = new Date("2026-12-07T17:00:00Z");
const turn = (on: boolean) => vi.stubEnv(FLAG, on ? "true" : "");
const read = (file: string): string => readFileSync(file, "utf8");
const GIFT = { prizeKind: "gift_card" as const, amount: 25 };
const reward = (more: Record<string, unknown> = {}) =>
  createReward({ venueId: "v1", definitionId: ID, cadence: "weekly", threshold: 250, winnerQuota: 3, prize: GIFT, ...more });
const terms = (more: Partial<RewardDescriptionInput> = {}): RewardDescriptionInput => ({
  rules: "old words",
  rewardDefinitionId: ID,
  recurringType: "weekly",
  activeDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  winnerQuota: 3,
  pointsRequiredToWin: 250,
  winCondition: "points_threshold",
  prizeKind: "gift_card",
  prizeGiftCertificateAmount: 25,
  ...more,
});

beforeEach(() => {
  mocks.create.mockClear();
  turn(true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("Venue Home", () => {
  const panel = (snatchphraseLive: boolean) =>
    render(
      createElement(VenueGamesPanel, {
        contentReady: true,
        showFastPathSkeleton: false,
        arrivalStatusText: "",
        arrivalStage: "ready",
        arrivalProgress: 100,
        liveTriviaStatus: { live: false, label: "", nextStartAtMs: null, failureReason: null, recurringType: null, recurringDays: [] },
        nextLiveTriviaCountdownLabel: "",
        nextLiveTriviaCountdownSeconds: null,
        lobbyButtonShouldPulse: false,
        pendingDestination: null,
        orderedHomeCards: [VENUE_GAME_CARD_BY_KEY.snatchphrase, VENUE_GAME_CARD_BY_KEY.bingo],
        teaserGames: new Set<VenueGameKey>(),
        visibleBadgeByGame: new Map(),
        badgeError: "",
        snatchphraseLive,
        onGoTo: () => {},
        onRetryBadges: () => {},
      }),
    );

  it("lists the game only while its switch is on, and changes no other button", () => {
    expect(VENUE_HOME_GAME_KEYS).toContain("snatchphrase");
    const others = VENUE_HOME_GAME_KEYS.filter((key) => key !== "snatchphrase");
    const states = (): string[] => others.map((key) => venueHomeCardState(key, NOW));
    const on = states();
    expect(venueHomeCardState("snatchphrase", NOW)).toBe("open");
    turn(false);
    expect(venueHomeCardState("snatchphrase", NOW)).toBe("hidden");
    expect(states()).toEqual(on);
    expect(GAME_TILE_THEMES.snatchphrase.art).toBeTruthy();
  });

  it("says LIVE on its own button only while a match is on", () => {
    const { container } = panel(true);
    const card = (key: string) => container.querySelector(`[data-venue-game-card="${key}"]`)?.textContent ?? "";
    expect(card("snatchphrase")).toContain("LIVE");
    expect(card("bingo")).not.toContain("LIVE");
    cleanup();
    expect(panel(false).container.textContent).not.toContain("LIVE");
  });

  // The one other look is the survey pop up's, after a pop-up ad (player-survey-invite-plan CR1.1, F3).
  it("looks once per visit, and once more only for the survey after an ad: a peek, never a poll, nothing while off", () => {
    const hub = read("components/venue/VenueHubClient.tsx");
    expect(hub.match(/\/api\/snatchphrase\/[^`"]*/g)).toEqual(["/api/snatchphrase/state?venueId=${encodeURIComponent(venue.id)}&peek=1"]);
    const effect = /useEffect\(\(\) => \{[^}]*isSnatchphraseEnabled\(\)[\s\S]*?\}, \[[^\]]*\]\);/.exec(hub)?.[0] ?? "";
    expect(effect).toContain("loadSnatchphraseStatus(");
    expect(effect).not.toContain("setInterval");
    expect(hub.match(/loadSnatchphraseStatus\(/g)).toHaveLength(2);
    expect(hub).toContain("!isSnatchphraseEnabled() || loadSnatchphraseStatus(");
    // Its definition and the pop up's prop: nothing else runs it.
    expect(hub.match(/recheckSnatchphrase/g)).toHaveLength(2);
    expect(hub).toContain("recheckRounds={recheckSnatchphrase}");
  });
});

describe("the Prize", () => {
  it("is offered and creatable only while the game is on", async () => {
    expect(offeredRewardDefinitions(NOW).map((d) => d.id)).toContain(ID);
    const without = () => offeredRewardDefinitions(NOW).map((d) => d.id).filter((id) => id !== ID);
    const on = without();
    turn(false);
    expect(offeredRewardDefinitions(NOW).map((d) => d.id)).not.toContain(ID);
    expect(without()).toEqual(on);
    expect(await resolveRewardCreationContext("v1", ID)).toMatchObject({ scheduled: false, allowedCadences: [] });
    await expect(reward()).rejects.toThrow(SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(getRewardDefinition(ID), "an old Prize must still describe itself").not.toBeNull();
  });

  it("is a points target counting only Snatchphrase, with a week that starts on Monday", async () => {
    await reward({ createdByOwnerId: "o1" });
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      name: `${SNATCHPHRASE_NAME} Challenge`,
      rewardDefinitionId: ID,
      venueIds: ["v1"],
      gameTypes: ["snatchphrase"],
      winCondition: "points_threshold",
      pointsRequiredToWin: 250,
      recurringType: "weekly",
      activeDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
      winnerQuota: 3,
      gameWinnerSlots: null,
      createdByOwnerId: "o1",
      rules: `Earn 250 points in ${SNATCHPHRASE_NAME} this week and win a $25 gift card.`,
    });
    for (const cadence of ["daily", "monthly", "yearly"] as const) await reward({ cadence });
    expect(mocks.create).toHaveBeenCalledTimes(4);
  });

  it("refuses every other shape", async () => {
    const bad: Record<string, unknown>[] = [
      { cadence: "none" },
      { winCondition: "game_winner" },
      { winCondition: "ranked_places", placePrizes: [GIFT] },
      { minPlayers: 4 },
      { threshold: 0 },
      { threshold: 255 },
      { winnerQuota: 0 },
      { winnerQuota: 101 },
      { prize: undefined },
    ];
    for (const more of bad) await expect(reward(more), JSON.stringify(more)).rejects.toThrow();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("is not part of an \"every game\" Prize", () => {
    expect(read("lib/challengeCampaigns.ts")).toMatch(/ALL_GAMES_DEFAULT[^;]*type !== "snatchphrase"/);
    expect(read("components/admin/sections/ChallengesSection.tsx")).not.toMatch(/GAME_TYPE_OPTIONS = \[[^\]]*snatchphrase/);
  });

  it("reads true to guests and the partner, and never names a schedule or says Reward", () => {
    expect(describeReward(terms(), NOW)).toEqual({
      summary: `Earn 250 points in ${SNATCHPHRASE_NAME} this week and win a $25 gift card.`,
      when: "Play any time. Your points reset every Monday.",
      fineprint: "The first 3 players to hit 250 each week win.",
      isCustom: false,
    });
    expect(describeReward(terms({ recurringType: "daily" }), NOW).when).toBe("Play any time. Your points reset every day.");
    // Only an admin edit could make one; it still reads sensibly.
    expect(describeReward(terms({ recurringType: "none" }), NOW)).toMatchObject({ when: "Play any time." });
    expect(describeRewardWin(terms(), { cycleStart: "2026-12-07T05:00:00Z", timezone: "America/New_York" })).toBe(
      `You earned 250 points in ${SNATCHPHRASE_NAME} the week of Dec 7`,
    );
    expect(rewardTermsText({ ...terms() } as unknown as OwnerCompetition)).toBe("I want to make 3 of these prizes available every week.");
    expect(JSON.stringify(getRewardDefinition(ID))).not.toMatch(/reward|schedule the|Live Trivia/i);
  });

  it("sends Play Now! to the game only while it is on", () => {
    expect(rewardPlayVenueGameKey(`${SNATCHPHRASE_NAME} Challenge`, ID)).toBe("snatchphrase");
    turn(false);
    expect(rewardPlayVenueGameKey(`${SNATCHPHRASE_NAME} Challenge`, ID)).toBeNull();
  });

  it("a day's win is not pinned on another game that happened to run that day", () => {
    const campaign: PlacementCampaign = {
      id: "p1",
      name: `${SNATCHPHRASE_NAME} Challenge`,
      rewardDefinitionId: ID,
      winCondition: "points_threshold",
      recurringType: "daily",
      activeDays: ["mon"],
      gameWinnerSlots: null,
      placePrizes: null,
    } as unknown as PlacementCampaign;
    const items = placeRewards({
      campaigns: [campaign],
      ledger: [
        { challengeId: "p1", cycleStart: "2026-12-07T05:00:00Z", place: null, username: "ace", points: 260, finalizedAt: "2026-12-07T23:00:00Z" },
      ],
      settlements: [],
      games: [
        { competitionId: "live_trivia", gameKey: "g1", date: "2026-12-07", startsAt: "2026-12-08T01:00:00Z", title: "Live Trivia", playerCount: 2, inProgress: false, winners: ["ace"], topScore: 3 },
      ],
      venueTimeZone: "America/New_York",
      scheduleZones: new Map(),
      currentYear: 2026,
    } as unknown as Parameters<typeof placeRewards>[0]);
    expect(JSON.stringify(items)).toContain('"kind":"day"');
    expect(JSON.stringify(items)).not.toContain('"kind":"game"');
  });

  it("walks the partner's wizard with no Live Trivia in sight", async () => {
    const onSubmit = vi.fn(async (sent: CreateRewardSubmission) => ({ ok: true as const, sent }));
    const context = await resolveRewardCreationContext("v1", ID);
    render(
      createElement(CreateRewardWizard, {
        variant: "owner",
        venues: [{ id: "v1", name: "The Pub" }],
        defaultVenueId: "v1",
        scheduleLinkHref: "/owner/schedule",
        fetchContext: async () => context,
        onSubmit,
        onCreated: () => undefined,
        onCancel: () => undefined,
      }),
    );
    await waitFor(() => expect(screen.queryByText(/Checking the venue/)).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: new RegExp(SNATCHPHRASE_NAME) }));
    const often = (await screen.findByLabelText("How often")) as HTMLSelectElement;
    expect([often.value, [...often.options].map((option) => option.value)]).toEqual(["weekly", ["daily", "weekly", "monthly", "yearly"]]);
    expect(screen.queryByText("How is this prize won?")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Live Trivia/);
    fireEvent.click(screen.getByRole("button", { name: /Next: Offer a Prize/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Next: Confirm/ }));
    expect(document.body.textContent).not.toMatch(/Live Trivia/);
    fireEvent.click(await screen.findByRole("button", { name: "Create Prize" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ definitionId: ID, cadence: "weekly", threshold: 250, winCondition: "points_threshold" });
  });
});

describe("Share to social", () => {
  const prize = {
    id: "p1",
    rewardDefinitionId: ID,
    isActive: true,
    winnerUserId: null,
    winCondition: "points_threshold",
    pointsRequiredToWin: 250,
    prizeKind: "gift_card",
    prizeGiftCertificateAmount: 25,
  } as unknown as PromoPrizeSource;
  const options = () => promoOptions({ schedules: [], prizes: [prize], nowMs: NOW.getTime() });

  it("offers the game while it is on, and opens on it after a new Prize", () => {
    expect(options().filter((option) => option.game === "snatchphrase")).toMatchObject([
      { label: SNATCHPHRASE_NAME, when: { days: "Play any time", time: null }, scheduleId: null },
    ]);
    expect(promoFocusOption(options(), [prize], { rewardId: "p1" })?.game).toBe("snatchphrase");
    turn(false);
    expect(options().map((option) => option.game)).not.toContain("snatchphrase");
  });
});

describe("ads", () => {
  it("no popup can open on the game's page: it has no ad page", () => {
    expect(resolvePageKey("/snatchphrase")).toBeNull();
    expect(resolvePageKey("/bingo")).toBe("sports-bingo");
  });
});
