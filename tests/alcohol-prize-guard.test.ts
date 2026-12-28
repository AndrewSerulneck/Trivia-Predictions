import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PickEmPrizeTier, RewardPlacePrize } from "@/types";

// docs/instagram-growth-plan.md L1: the server refuses what the screen refuses, where the row is written, so every route is covered.
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ venues: {} as Record<string, string | null>, stored: null as Record<string, unknown> | null, writes: [] as Record<string, unknown>[], reads: [] as string[], fail: false }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/notifications", () => ({ createNotification: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let written: Row | null = null;
      let ids: string[] | null = null;
      const write = (row: Row) => ((written = row), db.writes.push(row), builder);
      const builder = {
        insert: write,
        update: write,
        select: () => (written ?? db.reads.push(table), builder),
        eq: () => builder,
        in: (_column: string, wanted: string[]) => ((ids = wanted), builder),
        returns: async () => {
          if (db.fail) return { data: null, error: { message: "test: no answer" } };
          const found = Object.keys(db.venues).filter((id) => !ids || ids.includes(id));
          return { data: found.map((id) => ({ state: db.venues[id] })), error: null };
        },
        maybeSingle: async () => ({ data: db.stored, error: null }),
        single: async () => ({ data: { id: "c1", created_at: "2026-12-27T00:00:00Z", winner_user_id: null, ...db.stored, ...written }, error: null }),
      };
      return builder;
    },
  },
}));

const { createChallengeCampaign, updateChallengeCampaign } = await import("@/lib/challengeCampaigns");

const NJ = "Alcohol can't be a prize in New Jersey. State law doesn't allow it.";
const base = { name: "Live Trivia Challenge", rules: "Win the game.", venueIds: ["nj"] };
const wine = { prizeKind: "menu_item", prizeMenuItem: "wine_bottle", prizeDiscountKind: "percent", prizeDiscountValue: 100 } as const;
const card = { prizeKind: "gift_card", prizeGiftCertificateAmount: 25 } as const;
const other = (prizeMenuItemName: string) => ({ ...wine, prizeMenuItem: "other", prizeMenuItemName }) as const;
const place = (at: number, prize: object) =>
  ({ place: at, prizeKind: "gift_card", prizeGiftCertificateAmount: 25, prizeMenuItem: null, prizeMenuItemName: null, prizeDiscountKind: null, prizeDiscountValue: null, prizePosValueCents: null, prizePosDelivery: null, ...prize }) as RewardPlacePrize;

beforeEach(() => {
  Object.assign(db, { venues: { nj: "NJ", ny: "NY", il: "IL", none: null }, stored: null, writes: [], reads: [], fail: false });
});

describe("saving a new prize", () => {
  it.each<[string, object]>([
    ["the bottle of wine", wine],
    ["the old bottle of wine", { prizeType: "wine_bottle" }],
    ["a drink typed under Other", other("Pitcher of IPA")],
    ["a drink for 2nd place", { winCondition: "ranked_places", placePrizes: [place(1, {}), place(2, { ...other("Free pint"), prizeGiftCertificateAmount: null })] }],
    ["a drink in a Pick 'Em tier", { pickemTiers: [{ ...place(1, wine), correct: 8, quantity: 1 }] as unknown as PickEmPrizeTier[] }],
    ["a drink in the name", { ...card, name: "Win a free beer" }],
    ["a drink in the description", { ...card, rules: "Prize: a bottle of bourbon" }],
  ])("%s is refused, with the state's sentence, and nothing is written", async (_name, prize) => {
    await expect(createChallengeCampaign({ ...base, ...prize })).rejects.toMatchObject({ name: "AlcoholPrizeError", message: NJ });
    expect(db.writes).toEqual([]);
  });

  it("each place's own words: only drinks banned, no address, the strictest of several, every venue", async () => {
    const refusal = (venueIds: string[]) => createChallengeCampaign({ ...base, ...wine, venueIds }).then(() => "saved", (error: Error) => error.message);
    expect(await refusal(["none"])).toBe("Add your address first. Alcohol rules depend on your state.");
    expect(await refusal(["gone"])).toBe("Add your address first. Alcohol rules depend on your state.");
    expect(await refusal(["ny", "nj"])).toBe(NJ);
    expect(await refusal([])).toBe(NJ);
  });

  it("an unsettled state saves any drink (I34); Illinois saves a sealed bottle, not a drink (I35)", async () => {
    const DRINK = "Only a sealed bottle can be a prize in Illinois. State law doesn't allow drinks.";
    for (const prize of [other("Bottle of wine"), other("Free pint"), { ...card, rules: "Win a free beer." }]) {
      await expect(createChallengeCampaign({ ...base, ...prize, venueIds: ["il"] })).rejects.toThrow(DRINK);
    }
    expect(db.writes).toEqual([]);
    for (const prize of [other("Free pint"), wine]) await createChallengeCampaign({ ...base, ...prize, venueIds: ["ny"] });
    for (const prize of [other("Sealed bottle of bourbon"), { ...wine, rules: "Win the game and win a bottle of wine." }]) await createChallengeCampaign({ ...base, ...prize, venueIds: ["il"] });
    expect(db.writes).toHaveLength(4);
  });

  it("food, a gift card and what only sounds like a drink save, with no extra read", async () => {
    for (const prize of [card, other("Root beer float"), other("Loaded nachos")]) await createChallengeCampaign({ ...base, ...prize });
    expect(db.writes).toHaveLength(3);
    expect(db.reads).toEqual([]);
  });

  it("isn't saved when the state can't be read", async () => {
    db.fail = true;
    await expect(createChallengeCampaign({ ...base, ...wine })).rejects.toThrow("no answer");
    expect(db.writes).toEqual([]);
  });
});

describe("editing a prize", () => {
  const running = { name: "Trivia", rules: "Win.", venue_ids: ["nj"], prize_type: null, prize_kind: "menu_item", prize_menu_item: "wine_bottle", prize_menu_item_name: null, place_prizes: null, pickem_tiers: null };

  it("to a drink is refused", async () => {
    db.stored = { ...running, prize_kind: "gift_card", prize_menu_item: null };
    await expect(updateChallengeCampaign({ id: "c1", ...wine })).rejects.toThrow(NJ);
    await expect(updateChallengeCampaign({ id: "c1", rules: "Win a free beer." })).rejects.toThrow(NJ);
    expect(db.writes).toEqual([]);
  });

  it("one that has become refused can't be saved or switched on again until the prize changes", async () => {
    db.stored = running;
    await expect(updateChallengeCampaign({ id: "c1", name: "Trivia night" })).rejects.toThrow(NJ);
    await expect(updateChallengeCampaign({ id: "c1", isActive: true })).rejects.toThrow(NJ);
    expect(db.writes).toEqual([]);
    await updateChallengeCampaign({ id: "c1", ...card });
    expect(db.writes).toHaveLength(1);
  });

  it("a drink already in a place counts, and so does moving a prize to a stricter state", async () => {
    db.stored = { ...running, prize_kind: null, prize_menu_item: null, place_prizes: [{ place: 1, prize_kind: "menu_item", prize_menu_item: "wine_bottle", prize_discount_kind: "percent", prize_discount_value: 100 }] };
    await expect(updateChallengeCampaign({ id: "c1", name: "Trivia night" })).rejects.toThrow(NJ);
    db.stored = { ...running, venue_ids: ["ny"] };
    await expect(updateChallengeCampaign({ id: "c1", venueIds: ["nj"] })).rejects.toThrow(NJ);
  });

  it("switching off, finishing and moving its games always work, and read nothing first", async () => {
    db.stored = running;
    await updateChallengeCampaign({ id: "c1", isActive: false });
    await updateChallengeCampaign({ id: "c1", isActive: false, name: "Trivia", ...wine });
    await updateChallengeCampaign({ id: "c1", winnerUserId: "u1" });
    await updateChallengeCampaign({ id: "c1", gameWinnerSlots: null, displayOrder: 2 });
    expect(db.writes).toHaveLength(4);
    expect(db.reads.filter((table) => table === "venues")).toEqual([]);
  });
});
