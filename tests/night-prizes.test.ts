// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateRewardWizard, type CreateRewardSubmission, type RewardCreationContextDTO } from "@/components/rewards/CreateRewardWizard";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID, NIGHT_PRIZE_MAX_WINNERS, describeNightPrizeTerms } from "@/lib/crowdSourcedPrizes";
import { rewardHowWonLabel } from "@/lib/ownerHistoryDisplay";
import { rewardTermsText, type OwnerCompetition } from "@/lib/ownerRewardDisplay";
import { promoOptions } from "@/lib/promo/promoSubjects";
import type { PromoPrizeSource } from "@/lib/promo/promoPrizes";
import { describeReward, describeRewardWin, type RewardDescriptionInput } from "@/lib/rewardDescription";
import { getRewardDefinition, offeredRewardDefinitions } from "@/lib/rewardDefinitions";
import { enumerateGameSlots, type RewardGameSlot } from "@/lib/rewardGameSlots";
import { placeRewards, type PlacementCampaign } from "@/lib/results/rewardPlacement";
import type { PlayedNight } from "@/lib/crowdSourced/server/nightResults";
import type { ChallengeCampaign, OwnerSchedule } from "@/types";

// The Crowd Sourced Prize everywhere but the sweep (docs/crowd-sourced-plan.md Phase 14): offered, created, described,
// shown on Results, promoted, and in the official rules.
const mocks = vi.hoisted(() => ({
  create: vi.fn(async (input: Record<string, unknown>) => ({ id: "p1", ...input })), schedules: vi.fn(), played: vi.fn(), one: vi.fn(), first: vi.fn(), names: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/rules" }));
vi.mock("@/lib/challengeCampaigns", () => ({ createChallengeCampaign: mocks.create, computeUpcomingCycleStart: () => null }));
vi.mock("@/lib/crowdSourced/server/schedules", () => ({ listNightSchedules: mocks.schedules }));
vi.mock("@/lib/crowdSourced/server/nightResults", () => ({ listPlayedNights: mocks.played, getPlayedNight: mocks.one, firstNightDate: mocks.first }));
vi.mock("@/lib/results/playerNames", () => ({ loadUsernames: mocks.names }));

const { createReward, resolveRewardCreationContext, attachRewardDescriptions, clearRewardDescriptionCaches, REWARD_NIGHT_UNAVAILABLE_MESSAGE } = await import("@/lib/rewards");
const { gameNightResultsAdapter } = await import("@/lib/results/adapters/gameNight");

const ID = CROWD_SOURCED_PRIZE_DEFINITION_ID;
const NOW = new Date("2026-12-07T17:00:00Z");
const on = (value = "true") => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", value);
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", value);
};
const schedule = (more: Partial<OwnerSchedule> = {}): OwnerSchedule => ({
  id: "s1", venueId: "v1", title: "Crowd night", startTime: "2026-12-11T01:00:00Z", endTime: "2026-12-11T02:30:00Z", timezone: "America/New_York",
  recurringType: "weekly", recurringDays: ["thu"], windowMinutes: 90, isActive: true, gameType: "crowd_sourced", createdAt: "", updatedAt: "", ...more,
});
const SLOT = { scheduleId: "s1", weekday: "thu" };
const GIFT = { prizeKind: "gift_card" as const, amount: 25 };
const reward = (more: Record<string, unknown> = {}) =>
  createReward({ venueId: "v1", definitionId: ID, cadence: "none", winCondition: "game_winner", threshold: 1, winnerQuota: 5, minPlayers: 6, prize: GIFT, gameWinnerSlots: [SLOT], ...more });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  mocks.create.mockClear();
  mocks.schedules.mockReset().mockResolvedValue([schedule()]);
  mocks.names.mockReset().mockResolvedValue(new Map());
  clearRewardDescriptionCaches();
  on();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("switched off", () => {
  for (const flag of ["NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED"]) {
    it(`${flag}: not offered, not creatable, nothing read, nothing on Results`, async () => {
      vi.stubEnv(flag, "");
      expect(offeredRewardDefinitions(NOW).map((d) => d.id)).not.toContain(ID);
      expect(await resolveRewardCreationContext("v1", ID)).toMatchObject({ scheduled: false, gameSlots: [] });
      await expect(reward()).rejects.toThrow(REWARD_NIGHT_UNAVAILABLE_MESSAGE);
      expect(await gameNightResultsAdapter.listGames({ venueId: "v1", before: null, limit: 10, nowMs: 0, withFirstGameDate: true })).toEqual({ games: [], exhausted: true, firstGameDate: null });
      await expect(gameNightResultsAdapter.getStandings({ venueId: "v1", gameKey: "00000000-0000-4000-8000-000000000001", nowMs: 0 })).rejects.toThrow("wasn't found");
      expect([mocks.schedules.mock.calls, mocks.played.mock.calls, mocks.one.mock.calls, mocks.create.mock.calls]).toEqual([[], [], [], []]);
    });
  }

  it("every other definition is offered as before", () => {
    const without = () => offeredRewardDefinitions(NOW).map((d) => d.id).filter((id) => id !== ID);
    const before = without();
    on("");
    expect(without()).toEqual(before);
    expect(getRewardDefinition(ID), "an old Prize must still describe itself").not.toBeNull();
  });
});

describe("creating one", () => {
  it("offers the bar's nights to come, and only those", async () => {
    mocks.schedules.mockResolvedValue([schedule(), schedule({ id: "s2", recurringType: "none", recurringDays: [], startTime: "2026-12-19T01:00:00Z" }), schedule({ id: "past", recurringType: "none", recurringDays: [], startTime: "2026-12-01T01:00:00Z", endTime: "2026-12-01T02:30:00Z" })]);
    const context = await resolveRewardCreationContext("v1", ID);
    expect(context).toMatchObject({ scheduled: true, hasRecurringSchedule: true });
    expect(context.gameSlots.map((s) => [s.scheduleId, s.weekday, s.recurring, s.timeLabel])).toEqual([["s1", "thu", true, "8:00 PM"], ["s2", "fri", false, "8:00 PM"]]);
    mocks.schedules.mockResolvedValue([]);
    await expect(reward()).rejects.toThrow(REWARD_NIGHT_UNAVAILABLE_MESSAGE);
  });

  it("pins it to the night, with the partner's maximum as the quota", async () => {
    await reward({ minPlayers: 6, createdByOwnerId: "o1" });
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      name: "Crowd Sourced Challenge", winCondition: "game_winner", venueIds: ["v1"], gameTypes: ["crowd-sourced"], recurringType: "weekly", activeDays: ["thu"],
      winnerQuota: 5, gameWinnerSlots: [SLOT], rewardDefinitionId: ID, minPlayers: 6, pointsRequiredToWin: 1, prizeKind: "gift_card", prizeGiftCertificateAmount: 25, createdByOwnerId: "o1",
      rules: "Be on the winning Crowd Sourced team on Thursday night and win a $25 gift card.",
    });
  });

  it("a single night's is a one-off, whatever the client says", async () => {
    mocks.schedules.mockResolvedValue([schedule({ recurringType: "none", recurringDays: [] })]);
    await reward({ cadence: "daily" });
    expect(mocks.create.mock.calls[0][0]).toMatchObject({ recurringType: "none", rules: "Be on the winning Crowd Sourced team on Thu, Dec 10 and win a $25 gift card." });
  });

  it("refuses anything else", async () => {
    const bad: Record<string, unknown>[] = [
      { winCondition: "points_threshold" }, { winCondition: "ranked_places" }, { gameWinnerSlots: null }, { gameWinnerSlots: [] },
      { gameWinnerSlots: [SLOT, { scheduleId: "s1", weekday: "fri" }] }, { gameWinnerSlots: [{ scheduleId: "s1", weekday: "fri" }] },
      { gameWinnerSlots: [{ scheduleId: "someone-elses", weekday: "thu" }] }, { winnerQuota: 0 }, { winnerQuota: NIGHT_PRIZE_MAX_WINNERS + 1 }, { winnerQuota: 2.5 },
      { winnerQuota: Number.NaN }, { minPlayers: 1 }, { minPlayers: 101 }, { placePrizes: [GIFT] }, { prize: undefined },
      // CR2.2, choice (b): always a minimum, two a side at the least.
      { minPlayers: null }, { minPlayers: undefined }, { minPlayers: 2 }, { minPlayers: 3 }, { minPlayers: 4.5 },
    ];
    for (const more of bad) await expect(reward(more), JSON.stringify(more)).rejects.toThrow();
    // Two nights, both real.
    mocks.schedules.mockResolvedValue([schedule({ recurringDays: ["thu", "fri"] })]);
    await expect(reward({ gameWinnerSlots: [SLOT, { scheduleId: "s1", weekday: "fri" }] })).rejects.toThrow("Choose one game night");
    expect(mocks.create).not.toHaveBeenCalled();
    for (const winnerQuota of [1, NIGHT_PRIZE_MAX_WINNERS]) await reward({ winnerQuota });
    for (const minPlayers of [4, 100]) await reward({ minPlayers });
    expect(mocks.create.mock.calls.map(([c]) => c.minPlayers)).toEqual([6, 6, 4, 100]);
  });
});

describe("what it says", () => {
  const slots: RewardGameSlot[] = enumerateGameSlots([{ scheduleId: "s1", title: "", recurringType: "weekly", weekdays: ["thu"], startTime: "2026-12-11T01:00:00Z", timezone: "America/New_York" }]);
  const input = (more: Partial<RewardDescriptionInput> = {}): RewardDescriptionInput => ({
    rules: "old words", recurringType: "weekly", activeDays: ["thu"], winnerQuota: 5, pointsRequiredToWin: 1, winCondition: "game_winner", rewardDefinitionId: ID,
    gameWinnerSlots: [SLOT], prizeKind: "gift_card", prizeGiftCertificateAmount: 25, schedule: { slots }, ...more,
  });

  it("to guests: when, what to do, and who is paid", () => {
    expect(describeReward(input({ minPlayers: 8 }), NOW)).toEqual({
      summary: "Be on the winning Crowd Sourced team on Thursday night and win a $25 gift card.",
      when: "It starts at 8:00 PM every Thursday. Be here and pick a team.",
      fineprint: "Up to 5 prizes, most games first, then first to sit down. Answer in at least 2 of your team's 3 games. The team must finish 2 of its 3 games and leave none. At least 8 players need to answer.",
      isCustom: false,
    });
    expect(describeReward(input({ winnerQuota: 1 }), NOW).fineprint).toMatch(/^Up to 1 prize, /);
  });

  it("never a time the night no longer has", () => {
    for (const more of [{ schedule: null }, { schedule: { slots: [] } }, { recurringType: "none" as const }]) {
      expect(describeReward(input(more), NOW).when).toBe("Check the Crowd Sourced schedule for the next game.");
    }
    expect(describeReward(input({ gameWinnerSlots: null }), NOW)).toMatchObject({ summary: "old words", isCustom: true });
  });

  it("on a coupon", () => {
    expect(describeRewardWin(input(), { cycleStart: "2026-12-11T01:00:00Z", timezone: "America/New_York" })).toBe("Your team won Crowd Sourced on Thu, Dec 10");
    expect(describeRewardWin(input(), { cycleStart: null })).toBeNull();
  });

  it("to the partner", () => {
    const own = (more: Record<string, unknown> = {}) => rewardTermsText({ ...input(), ...more } as unknown as OwnerCompetition);
    expect(own()).toBe("Everyone on the winning team gets this prize, up to 5 each Thursday.");
    expect(own({ recurringType: "none", minPlayers: 6, winnerQuota: 3 })).toBe("Everyone on the winning team gets this prize, up to 3 on Thursday. At least 6 players need to answer.");
    expect(describeNightPrizeTerms({ night: null, recurring: false, maxWinners: 2, minPlayers: null })).toBe("Everyone on the winning team gets this prize, up to 2.");
    expect(rewardHowWonLabel({ winCondition: "game_winner", rewardDefinitionId: ID, pointsRequiredToWin: 1 })).toBe("Winning team");
  });

  it("is read from the night's schedule in one read, and only when there is such a Prize", async () => {
    const campaign = { ...input(), id: "p1", venueIds: ["v1"] } as unknown as ChallengeCampaign;
    const [described] = await attachRewardDescriptions([campaign], "v1", NOW);
    expect(described.description.when).toBe("It starts at 8:00 PM every Thursday. Be here and pick a team.");
    expect(mocks.schedules.mock.calls).toEqual([["v1"]]);
    mocks.schedules.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await attachRewardDescriptions([campaign], "v1", NOW))[0].description.when).toContain("Check the");
    mocks.schedules.mockClear();
    await attachRewardDescriptions([{ ...input(), rewardDefinitionId: null, id: "p2", venueIds: ["v1"] } as never], "v1", NOW);
    expect(mocks.schedules).not.toHaveBeenCalled();
  });

  it("never says Reward", () => {
    expect(JSON.stringify(getRewardDefinition(ID))).not.toMatch(/reward/i);
  });
});

describe("the wizard", () => {
  const context: RewardCreationContextDTO = {
    scheduled: true, hasRecurringSchedule: true, scheduleDays: [], timezone: null, allowedCadences: ["none", "weekly"], scheduleShapes: [],
    gameSlots: enumerateGameSlots([
      { scheduleId: "s1", title: "Crowd night", recurringType: "weekly", weekdays: ["thu"], startTime: "2026-12-11T01:00:00Z", timezone: "America/New_York" },
      { scheduleId: "s2", title: "Special", recurringType: "none", weekdays: ["fri"], startTime: "2026-12-19T01:00:00Z", timezone: "America/New_York" },
    ]),
  };
  const open = async (answer: RewardCreationContextDTO = context) => {
    const onSubmit = vi.fn(async (sent: CreateRewardSubmission) => ({ ok: true as const, sent }));
    render(createElement(CreateRewardWizard, {
      variant: "owner", venues: [{ id: "v1", name: "The Pub" }], defaultVenueId: "v1", scheduleLinkHref: "/owner/schedule",
      fetchContext: async () => answer, onSubmit, onCreated: () => undefined, onCancel: () => undefined,
    }));
    await waitFor(() => expect(screen.queryByText(/Checking the venue/)).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /Crowd Sourced/ }));
    return onSubmit;
  };
  const next = (name: RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;

  it("asks for a night and the most winners, says the questions can be risqué, and shows both before saving", async () => {
    const onSubmit = await open();
    await screen.findByText("Which game night?");
    expect(screen.queryByText("How is this prize won?")).toBeNull();
    expect(screen.queryByText("Points target")).toBeNull();
    expect(screen.getByText(/Some questions are risqué\./)).toBeTruthy();
    const go = next(/Next: Minimum Players/);
    expect(go.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Thursday 8:00 PM/ }));
    const most = screen.getByLabelText("Most winners") as HTMLSelectElement;
    expect([most.value, most.options.length]).toEqual(["5", NIGHT_PRIZE_MAX_WINNERS]);
    fireEvent.change(most, { target: { value: "4" } });
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    // CR2.2, choice (b): always a minimum, 6 to start with, 4 at the least; never "No minimum".
    const minimum = (await screen.findByLabelText("Minimum players")) as HTMLInputElement;
    expect([minimum.value, minimum.min, screen.queryByRole("button", { name: "No minimum" })]).toEqual(["6", "4", null]);
    expect(screen.getByText("Pay out only if at least this many players answer that night.")).toBeTruthy();
    for (const [typed, ok] of [["3", false], ["", false], ["4", true], ["101", false], ["8", true]] as const) {
      fireEvent.change(minimum, { target: { value: typed } });
      expect([next(/Next: Offer a Prize/).disabled, screen.queryByText("Minimum players must be a whole number from 4 to 100.") === null], typed).toEqual([!ok, ok]);
    }
    fireEvent.click(next(/Next: Offer a Prize/));
    fireEvent.click(await screen.findByRole("button", { name: /Next: Confirm/ }));
    const row = (await screen.findByText("Most winners")).parentElement as HTMLElement;
    expect(row.textContent).toBe("Most winners4");
    expect(screen.getByText("Everyone on the winning team gets this prize, up to 4 each Thursday. At least 8 players need to answer.")).toBeTruthy();
    expect(screen.getByText(/Be on the winning Crowd Sourced team on Thursday night/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Live Trivia/);
    fireEvent.click(screen.getByRole("button", { name: "Create Prize" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ definitionId: ID, winCondition: "game_winner", cadence: "weekly", winnerQuota: 4, gameWinnerSlots: [SLOT], minPlayers: 8 });
  });

  it("one night at a time", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /Thursday 8:00 PM/ }));
    fireEvent.click(screen.getByRole("button", { name: /Fri, Dec 18/ }));
    expect(screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent)).toEqual([expect.stringContaining("Fri, Dec 18")]);
  });

  it("without a night, says what is missing and links to it", async () => {
    await open({ ...context, scheduled: false, gameSlots: [] });
    const link = await screen.findByRole("link", { name: "Schedule a game night" });
    expect(link.parentElement?.textContent).toBe("A Crowd Sourced prize needs a scheduled game night. Schedule a game night.");
  });
});

describe("Results", () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const night = (n: number, date: string, more: Partial<PlayedNight> = {}): PlayedNight => ({
    id: uuid(n), date, startsAt: `${date}T23:00:00.000Z`, title: "Crowd night", teamNames: [{ id: "a", name: 0 }, { id: "b", name: 1 }],
    result: { reason: "played", rounds: 3, winners: ["a"], standings: [
      { team: "a", place: 1, total: 900, closing: 1, games: 3, finished: 3 }, { team: "b", place: 2, total: 500, closing: 1, games: 3, finished: 3 }] },
    members: [{ userId: "u1", team: "a", games: 3 }, { userId: "u2", team: "a", games: 3 }, { userId: "u3", team: "b", games: 3 }, { userId: "late", team: "b", games: 0 }], ...more,
  });
  const list = (limit: number, before: string | null = null) => gameNightResultsAdapter.listGames({ venueId: "v1", before, limit, nowMs: 0 });

  it("a night is one game: its winning team, its players, its top score", async () => {
    mocks.played.mockResolvedValue([night(1, "2026-12-10")]);
    expect(await list(10)).toEqual({
      games: [{ competitionId: "crowd_sourced", gameKey: uuid(1), date: "2026-12-10", startsAt: "2026-12-10T23:00:00.000Z", title: "Crowd night", playerCount: 3, inProgress: false, winners: ["Corner Booth"], topScore: 900 }],
      exhausted: true,
    });
  });

  it("a team that named itself is shown by its name (D144)", async () => {
    mocks.played.mockResolvedValue([night(1, "2026-12-10", { teamNames: [{ id: "a", name: 0, chosen: "Back Row" }, { id: "b", name: 1, chosen: null }] })]);
    expect((await list(10)).games[0].winners).toEqual(["Back Row"]);
  });

  it("a page never splits a date", async () => {
    const rows = [night(1, "2026-12-12"), night(2, "2026-12-11"), night(3, "2026-12-11"), night(4, "2026-12-10")];
    mocks.played.mockResolvedValue(rows);
    const page = await list(2);
    expect([page.games.map((g) => g.date), page.exhausted]).toEqual([["2026-12-12", "2026-12-11", "2026-12-11"], false]);
    expect((await list(4)).exhausted).toBe(true);
    expect(mocks.played.mock.calls.at(-1)).toEqual(["v1", null, 28]);
    await list(4, "2026-12-11");
    expect(mocks.played.mock.calls.at(-1)?.[1]).toBe("2026-12-11");
  });

  it("standings: players with their team's place and total; no id, no answer, and only this bar's", async () => {
    mocks.one.mockResolvedValue(night(1, "2026-12-10"));
    mocks.names.mockResolvedValue(new Map([["u1", "Zed"], ["u2", "Amy"]]));
    const detail = await gameNightResultsAdapter.getStandings({ venueId: "v1", gameKey: uuid(1), nowMs: 0 });
    expect(detail.standings).toEqual([
      { rank: 1, username: "Amy", score: 900, entry: null }, { rank: 1, username: "Zed", score: 900, entry: null }, { rank: 3, username: null, score: 500, entry: null },
    ]);
    expect(mocks.one).toHaveBeenLastCalledWith("v1", uuid(1));
    expect(JSON.stringify(detail)).not.toMatch(/u1|u2|u3|late/);
    for (const gameKey of ["", "x", `${uuid(1)}' or 1=1`]) {
      mocks.one.mockClear();
      await expect(gameNightResultsAdapter.getStandings({ venueId: "v1", gameKey, nowMs: 0 })).rejects.toThrow("wasn't found");
      expect(mocks.one).not.toHaveBeenCalled();
    }
  });

  it("the Prize sits on its night's card, never on a Live Trivia game", () => {
    const campaign = { id: "p1", name: "Crowd Sourced Challenge", winCondition: "game_winner", rewardDefinitionId: ID, recurringType: "weekly", scheduleType: "single_day", activeDays: ["thu"], pointsRequiredToWin: 1, winnerQuota: 5, gameWinnerSlots: [SLOT], placePrizes: null } as unknown as PlacementCampaign;
    const game = (competitionId: string, startsAt: string) => ({ competitionId, gameKey: competitionId, date: "2026-12-10", startsAt, title: "", playerCount: 1, inProgress: false, winners: [], topScore: 0 });
    const place = (games: ReturnType<typeof game>[]) => placeRewards({
      ledger: ["Amy", "Zed"].map((username) => ({ challengeId: "p1", cycleStart: "2026-12-11T01:00:00Z", finalizedAt: "2026-12-11T03:00:00Z", place: null, username, points: 900 })),
      settlements: [], campaigns: [campaign], venueTimeZone: "America/New_York", games, currentYear: 2026,
    });
    const [item] = place([game("live_trivia", "2026-12-11T01:00:00.000Z"), game("crowd_sourced", "2026-12-11T01:00:00.000Z")]);
    expect(item).toMatchObject({ attach: { kind: "game", competitionId: "crowd_sourced" }, howWon: "Winning team", cycleLabel: "Thu, Dec 10" });
    expect(item.winners.map((w) => w.username).sort()).toEqual(["Amy", "Zed"]);
    expect(place([game("live_trivia", "2026-12-11T01:00:00.000Z")])[0].attach).toEqual({ kind: "day", date: "2026-12-10" });
  });
});

describe("Share to social", () => {
  it("promotes a scheduled night with its Prize, and nothing without one", () => {
    const source = { id: "p1", isActive: true, winnerUserId: null, rewardDefinitionId: ID, winCondition: "game_winner", pointsRequiredToWin: 1, gameWinnerSlots: [SLOT], prizeKind: "gift_card", prizeGiftCertificateAmount: 25 } as PromoPrizeSource;
    const crowd = (schedules: OwnerSchedule[]) => promoOptions({ schedules, prizes: [source], nowMs: NOW.getTime() }).filter((o) => o.game === "crowd_sourced");
    expect(crowd([schedule()])).toMatchObject([{ scheduleId: "s1", label: "Crowd Sourced · Every Thursday · 8 PM" }]);
    expect(crowd([]), "a pick-up game is never promoted as one with a Prize").toEqual([]);
  });
});

describe("the official rules", () => {
  const rules = async (): Promise<string> =>
    renderToStaticMarkup(createElement((await import("@/app/rules/page")).default)).replaceAll("&#x27;", "'");

  it("say how the Prize is won only while it can be", async () => {
    const withPrizes = await rules();
    expect(withPrizes).toContain("only at a scheduled game night that lists one");
    expect(withPrizes).toContain("up to the number the venue set");
    expect(withPrizes).toContain("Each member of the highest team that played the whole night who answered at least once in 2 of its 3 games");
    expect(withPrizes).toContain("A team played the whole night if it played its 3 games, finished at least 2 of them, and left none");
    expect(withPrizes).toContain("those who answered in more games first");
    expect(withPrizes).toContain("if fewer people answer than the venue's minimum");
    expect(withPrizes).toContain("No prize is awarded if no team played the whole night");
    expect(withPrizes).not.toContain("games to the end");
    expect(withPrizes).not.toContain("It does not count toward any prize.");
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
    const without = await rules();
    expect(without).toContain("Played for venue points only. It does not count toward any prize.");
    expect(without).not.toContain("game night");
    on("");
    expect(await rules()).not.toContain("Crowd Sourced");
  });
});
