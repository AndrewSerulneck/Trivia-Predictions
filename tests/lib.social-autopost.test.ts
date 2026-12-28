import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChallengeCampaign, OwnerSchedule } from "@/types";

// docs/instagram-growth-plan.md Phase C3: the hourly job, against an in-memory database (with the real unique index) and a fake Meta.
// The rule store, the publish step, the words and the times are the real ones; drawing the picture is not.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/social/crypto", () => ({
  encryptSocialToken: (text: string) => text,
  decryptSocialToken: (text: string) => text,
  socialTokenContext: () => "context",
}));

// ── Database ─────────────────────────────────────────────────────────────────────────────

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const files = new Map<string, number>();
const reads: string[] = [];
/** Runs before a read or write is answered, to play what happens at that moment. */
const hooks: { before: ((table: string, op: string, value: Row) => void) | null } = { before: null };

const same = (a: unknown, b: unknown): boolean =>
  a === b || (typeof a === "string" && typeof b === "string" && a.includes("T") && b.includes("T") && Date.parse(a) === Date.parse(b));
const DEFAULTS: Record<string, () => Row> = {
  social_autopost_rules: () => ({ id: crypto.randomUUID(), last_style: null, last_photo: null, pause_reason: null }),
  social_posts: () => ({
    id: crypto.randomUUID(), created_at: new Date().toISOString(), claimed_at: null, container_id: null, external_post_id: null, publish_sent_at: null,
    publish_before: null, attempts: 1, permalink: null, error: null, caption: "", media_path: null, cover_ms: null, occurrence_key: null, rule_id: null,
    external_account_id: null, connection_id: null,
  }),
};
const clashes = (row: Row, other: Row) =>
  row.occurrence_key != null && ["venue_id", "occurrence_key", "provider", "format"].every((column) => row[column] === other[column]);

const builder = (table: string) => {
  const rows = () => (tables[table] ??= []);
  const filters: ((row: Row) => boolean)[] = [];
  let op = "select";
  let value: Row | Row[] = {};
  let returning = false;
  let limitN = Infinity;
  let sortBy: string | null = null;
  const on = (test: (row: Row) => boolean) => (filters.push(test), query);
  const number = (cell: unknown) => (cell === null || cell === undefined ? NaN : Date.parse(String(cell)));
  const run = () => {
    hooks.before?.(table, op, [value].flat()[0] as Row);
    if (op === "select") reads.push(table);
    if (op === "insert" || op === "upsert") {
      for (const one of [value].flat()) {
        const row = { ...DEFAULTS[table]?.(), ...one };
        if (table === "social_posts" && rows().some((other) => clashes(row, other))) {
          if (op === "upsert") continue;
          return { data: null, error: { code: "23505", message: "duplicate" } };
        }
        rows().push(row);
      }
      return { data: null, error: null };
    }
    const matched = rows().filter((row) => filters.every((test) => test(row)));
    if (op === "delete") {
      tables[table] = rows().filter((row) => !matched.includes(row));
      return { data: null, error: null };
    }
    if (op === "update") {
      matched.forEach((row) => Object.assign(row, value));
      return { data: returning ? matched.map((row) => ({ ...row })) : null, error: null };
    }
    if (sortBy) matched.sort((a, b) => number(a[sortBy!]) - number(b[sortBy!]));
    return { data: matched.slice(0, limitN).map((row) => ({ ...row })), error: null };
  };
  const query = {
    select: () => ((returning = true), query),
    update: (patch: Row) => ((op = "update"), (value = patch), query),
    delete: () => ((op = "delete"), query),
    neq: (column: string, cell: unknown) => on((row) => row[column] !== cell),
    insert: (row: Row) => ((op = "insert"), (value = row), query),
    upsert: (row: Row | Row[]) => ((op = "upsert"), (value = row), query),
    eq: (column: string, cell: unknown) => on((row) => same(row[column], cell)),
    is: (column: string, cell: null) => on((row) => (row[column] ?? null) === cell),
    in: (column: string, cells: unknown[]) => on((row) => cells.includes(row[column])),
    contains: (column: string, cells: unknown[]) => on((row) => cells.every((cell) => (row[column] as unknown[]).includes(cell))),
    lt: (column: string, cell: string) => on((row) => number(row[column]) < Date.parse(cell)),
    lte: (column: string, cell: string) => on((row) => number(row[column]) <= Date.parse(cell)),
    gte: (column: string, cell: string) => on((row) => number(row[column]) >= Date.parse(cell)),
    order: (column: string) => ((sortBy = column), query),
    limit: (n: number) => ((limitN = n), query),
    maybeSingle: async () => {
      const { data, error } = run();
      return { data: data?.[0] ?? null, error };
    },
    then: (resolve: (answer: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(run()).then(resolve, reject),
  };
  return query;
};
const storage = {
  upload: async (path: string, bytes: Buffer) => (files.set(path, bytes.length), { data: {}, error: null }),
  list: async (folder: string, { search }: { search: string }) => ({
    data: files.has(`${folder}/${search}`) ? [{ name: search, metadata: { size: files.get(`${folder}/${search}`) } }] : [],
    error: null,
  }),
  createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://storage.test/${path}` }, error: null }),
  remove: async (paths: string[]) => (paths.forEach((path) => files.delete(path)), { data: null, error: null }),
};
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: (table: string) => builder(table), storage: { from: () => storage } } }));

// ── Meta ─────────────────────────────────────────────────────────────────────────────────

type Answer = { ok: true; data: unknown } | { ok: false; error: { kind: string; code: number | null; subcode: null; httpStatus: number | null } };
const refusal = (kind: string, code: number | null = 1): Answer => ({ ok: false, error: { kind, code, subcode: null, httpStatus: kind === "network" ? null : 400 } });
const meta = {
  calls: [] as string[],
  captions: [] as string[],
  publish: (): Answer | Promise<Answer> => ({ ok: true, data: "media-1" }),
  photo: (): Answer | Promise<Answer> => ({ ok: true, data: { postId: "fb-1", permalink: "https://facebook.test/1" } }),
  status: "FINISHED",
};
vi.mock("@/lib/social/metaGraph", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createInstagramContainer: async ({ media }: { media: { kind: string; caption?: string } }) => {
    meta.calls.push(`container:${media.kind}`);
    if (media.caption) meta.captions.push(media.caption);
    return { ok: true, data: `container-${meta.calls.length}` };
  },
  publishInstagramContainer: async () => (meta.calls.push("publish"), meta.publish()),
  fetchInstagramPermalink: async () => "https://instagram.test/p/1",
  fetchContainerStatus: async () => ({ ok: true, data: meta.status }),
  publishFacebookPhoto: async ({ caption }: { caption: string }) => (meta.calls.push("photo"), meta.captions.push(caption), meta.photo()),
}));

// ── The bar ──────────────────────────────────────────────────────────────────────────────

const VENUE = "venue-pacific-street";
const NY = "America/New_York";
const bar = {
  schedules: [] as OwnerSchedule[],
  campaigns: [] as ChallengeCampaign[],
  wonOut: new Set<string>(),
  askedAt: [] as Date[],
  billing: { status: "active" } as { status: string } | null,
  unbilled: "lapsed",
  supported: ["live_trivia", "category_blitz", "crowd_sourced"],
  scheduleReadFails: false,
  missing: false,
  state: "NY" as string | null,
};
const drawn: { format: string; style: string; subject: { design: string; title: readonly string[]; prizes?: unknown[] }; photos: { id: string }[] }[] = [];
const emails: { toEmail: string; network: string }[] = [];

vi.mock("@/lib/ownerSchedule", () => ({
  listVenueGameSchedules: async () => {
    if (bar.scheduleReadFails) throw new Error("test: no answer");
    return bar.schedules;
  },
  supportedOwnerScheduleGameTypes: () => bar.supported,
}));
vi.mock("@/lib/challengeCampaigns", () => ({
  listChallengeCampaigns: async () => bar.campaigns,
  listWonOutCampaignIds: async ({ at }: { at: Date }) => (bar.askedAt.push(at), bar.wonOut),
  isCampaignWindowOpen: (campaign: { endDate?: string | null }, nowMs: number) => !campaign.endDate || nowMs <= Date.parse(`${campaign.endDate}T23:59:59Z`),
}));
vi.mock("@/lib/venueBilling", () => ({
  loadBillingForVenue: async () => ({ ok: true, row: bar.billing }),
  unbilledVenueStates: async () => ({ ok: true, byVenue: new Map([[VENUE, { kind: bar.unbilled }]]) }),
}));
vi.mock("@/lib/venueBrandStore", () => ({ getVenueBrand: async () => ({ logo: null, photos: [], color: null }) }));
vi.mock("@/lib/venueShareDetailsStore", () => ({
  getVenueShareDetails: async () => ({ instagramHandle: "thebar", address: "1 Main St · Brooklyn, NY", state: bar.state }),
  fillInstagramHandle: async () => undefined,
}));
vi.mock("@/lib/promo/server/renderPromoJpeg", () => ({
  renderPromoJpeg: async (post: (typeof drawn)[number]) => (drawn.push(post), { jpeg: Buffer.from("jpeg"), photo: post.photos[0], missing: bar.missing }),
}));
vi.mock("@/lib/email/sendReconnectEmail", () => ({ sendReconnectEmail: async (email: (typeof emails)[number]) => (emails.push(email), true) }));

const { runSocialAutopost, RULES_PER_RUN } = await import("@/lib/social/autopost");
const { wakeAutopostRules } = await import("@/lib/social/autopostRules");
const connections = await import("@/lib/social/socialConnections");
const advertise = await import("@/lib/social/advertise");
const { starterChoice } = await import("@/lib/social/advertiseChoices");
const { pollSocialPost } = await import("@/lib/social/socialPosts");

/** Thursdays at 8 PM. */
const trivia = (over: Partial<OwnerSchedule> = {}): OwnerSchedule => ({
  id: "trivia", venueId: VENUE, title: "Live Trivia", startTime: "2027-01-01T01:00:00.000Z", endTime: "2027-01-01T02:30:00.000Z", timezone: NY,
  recurringType: "weekly", recurringDays: ["thu"], windowMinutes: 90, isActive: true, createdAt: "", updatedAt: "", gameType: "live_trivia", ...over,
});
const prize = (over: Partial<ChallengeCampaign> = {}) =>
  ({
    id: "prize-1", isActive: true, winnerUserId: null, rewardDefinitionId: "live_trivia_challenge", winCondition: "game_winner", challengeMode: "progress",
    prizeKind: "gift_card", prizeGiftCertificateAmount: 50, winnerQuota: 1, ...over,
  }) as unknown as ChallengeCampaign;

/** Wednesday, 5 PM: the day before the game. */
const WED_5PM = "2027-01-06T22:00:05Z";
const HOUR = 3_600_000;
const go = async (iso: string) => {
  vi.setSystemTime(new Date(iso));
  return runSocialAutopost({ pause: async () => undefined });
};
const hourLater = () => go(new Date(Date.now() + HOUR).toISOString());

const addRule = (over: Row = {}): Row => {
  const row = {
    id: crypto.randomUUID(), venue_id: VENUE, subject: "schedule", schedule_id: "trivia", game: "live_trivia", cadence: "every_game", timing: "day_before",
    post_hour: 17, post_weekday: null, formats: ["post"], providers: ["instagram"], show_prize: true, style: "mix", account_ids: ["ig-1", "fb-1"],
    status: "active", pause_reason: null, next_run_at: "2027-01-06T22:00:00.000Z", last_style: null, last_photo: null, created_by_owner_id: "owner-1", ...over,
  };
  tables.social_autopost_rules.push(row);
  return row;
};
const connect = (provider: "instagram" | "facebook", over: Row = {}) =>
  tables.social_connections.push({
    id: `connection-${provider}`, venue_id: VENUE, provider, status: "active", meta_user_id: "555", page_id: "fb-1", external_account_id: provider === "instagram" ? "ig-1" : "fb-1",
    display_name: "thebar", account_choices: [], connected_at: "2027-01-01T00:00:00Z", access_token_enc: "token", connected_by_owner_id: "owner-1", reconnect_emailed_at: null, ...over,
  });
const posts = () => tables.social_posts;
const nextRun = (rule: Row) => new Date(String(rule.next_run_at)).toISOString();
const sends = () => meta.calls.filter((call) => call === "publish" || call === "photo").length;
const fresh = { publish: meta.publish, photo: meta.photo };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "1");
  vi.stubEnv("SOCIAL_AUTOPOST_ENABLED", "1");
  vi.stubEnv("META_PARTNER_APP_SECRET", "secret");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.test");
  for (const name of ["log", "info", "warn", "error"] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
  Object.assign(tables, {
    social_autopost_rules: [], social_posts: [], social_connections: [],
    venues: [{ id: VENUE, name: "The Bar", timezone: NY, hidden: false }],
    venue_owners: [{ id: "owner-1", email: "partner@bar.test" }],
    venue_owner_venues: [{ owner_id: "owner-1", venue_id: VENUE }],
  });
  files.clear();
  hooks.before = null;
  for (const list of [reads, drawn, emails, meta.calls, meta.captions, bar.askedAt]) list.length = 0;
  Object.assign(meta, fresh, { status: "FINISHED" });
  Object.assign(bar, { state: "NY", schedules: [trivia()], campaigns: [], wonOut: new Set(), billing: { status: "active" }, unbilled: "lapsed", supported: ["live_trivia", "crowd_sourced"], scheduleReadFails: false, missing: false });
  connect("instagram");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a due rule", () => {
  it("posts the game with today's prize, then waits for next week", async () => {
    connect("facebook");
    bar.campaigns = [prize()];
    const rule = addRule({ providers: ["instagram", "facebook"] });
    expect(await go(WED_5PM)).toMatchObject({ due: 1, posted: 1, failed: 0 });
    expect(posts().map(({ provider, status, occurrence_key, rule_id, prize_ids, schedule_id }) => ({ provider, status, occurrence_key, rule_id, prize_ids, schedule_id }))).toEqual(
      ["instagram", "facebook"].map((provider) => ({ provider, status: "published", occurrence_key: "schedule:trivia:2027-01-07:day_before", rule_id: rule.id, prize_ids: ["prize-1"], schedule_id: "trivia" })),
    );
    expect(meta.captions[0]).toContain("Live Trivia, every Thursday at 8 PM.");
    expect(meta.captions[0]).toContain("Win a $50 gift card.");
    // One picture for both, and its file is gone.
    expect(drawn).toHaveLength(1);
    expect(files.size).toBe(0);
    expect(nextRun(rule)).toBe("2027-01-13T22:00:00.000Z");
    expect(rule).toMatchObject({ status: "active", last_style: "bold-color", last_photo: drawn[0].photos[0].id });
    // The prize was checked for the night of the game, not for today.
    expect(bar.askedAt[0].toISOString()).toBe("2027-01-08T01:00:00.000Z");
  });

  it("changes style and photo each week, or keeps the bar's own choice", async () => {
    addRule();
    await go(WED_5PM);
    await go("2027-01-13T22:00:05Z");
    await go("2027-01-20T22:00:05Z");
    expect(drawn.map(({ style }) => style)).toEqual(["bold-color", "house-card", "full-photo"]);
    expect(new Set(drawn.map(({ photos }) => photos[0].id)).size).toBe(3);
    tables.social_autopost_rules[0].style = "house-card";
    await go("2027-01-27T22:00:05Z");
    expect(drawn[3].style).toBe("house-card");
  });

  it("nothing due is one read; switched off is none", async () => {
    addRule({ next_run_at: "2027-01-06T23:00:00.000Z" });
    expect(await go(WED_5PM)).toMatchObject({ due: 0 });
    expect(reads).toEqual(["social_autopost_rules"]);
    vi.stubEnv("SOCIAL_AUTOPOST_ENABLED", "");
    reads.length = 0;
    expect(await go("2027-01-06T23:00:05Z")).toBe("off");
    vi.stubEnv("SOCIAL_AUTOPOST_ENABLED", "1");
    vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "");
    expect(await go("2027-01-06T23:00:05Z")).toBe("off");
    expect(reads).toEqual([]);
  });

  it("a bar that isn't on the Post now list gets nothing", async () => {
    addRule({ venue_id: "venue-other" });
    expect(await go(WED_5PM)).toMatchObject({ due: 1, posted: 0 });
    expect(posts()).toEqual([]);
  });

  it("takes at most 25 rules a run, longest waiting first", async () => {
    for (let i = 0; i < 30; i += 1) addRule({ id: `rule-${i}`, venue_id: `venue-${i}`, next_run_at: new Date(Date.parse("2027-01-06T20:00:00Z") + (30 - i) * 1000).toISOString() });
    expect(RULES_PER_RUN).toBe(25);
    expect(await go(WED_5PM)).toMatchObject({ due: 25 });
    expect(tables.social_autopost_rules.filter((rule) => Date.parse(String(rule.next_run_at)) < Date.now()).map(({ id }) => id)).toEqual(["rule-0", "rule-1", "rule-2", "rule-3", "rule-4"]);
  });
});

describe("never twice", () => {
  it("two runs at once make one post", async () => {
    addRule();
    vi.setSystemTime(new Date(WED_5PM));
    const pause = async () => undefined;
    await Promise.all([runSocialAutopost({ pause }), runSocialAutopost({ pause })]);
    expect(posts()).toHaveLength(1);
    expect(sends()).toBe(1);
  });

  it("even if both got past the claim, the unique index lets one through", async () => {
    const rule = addRule();
    let raced = false;
    hooks.before = (table, op, value) => {
      if (table !== "social_posts" || op !== "insert" || raced) return;
      raced = true;
      tables.social_posts.push({ ...DEFAULTS.social_posts(), ...value, id: "other-run", status: "publishing", claimed_at: new Date().toISOString() });
    };
    expect(await go(WED_5PM)).toMatchObject({ waiting: 1 });
    expect(posts().map(({ id }) => id)).toEqual(["other-run"]);
    expect(sends()).toBe(0);
    expect(Date.parse(String(rule.next_run_at))).toBeLessThan(Date.now() + HOUR);
  });

  it("a second rule for the same game and day doesn't post it again", async () => {
    addRule({ id: "a" });
    addRule({ id: "b" });
    await go(WED_5PM);
    await hourLater();
    expect(sends()).toBe(1);
  });

  it("a run that died after Meta took the post: the next run asks Meta and never sends it again", async () => {
    addRule();
    // The answer to media_publish is lost, and so is everything after it.
    meta.publish = () => {
      hooks.before = (table, op) => {
        if (table === "social_posts" && op === "update") throw new Error("test: the run died");
      };
      return { ok: true, data: "media-1" };
    };
    await go(WED_5PM);
    hooks.before = null;
    expect(posts()[0]).toMatchObject({ status: "publishing", publish_sent_at: expect.any(String) });
    meta.status = "PUBLISHED";
    await hourLater();
    expect(posts()).toHaveLength(1);
    expect(posts()[0]).toMatchObject({ status: "published" });
    expect(sends()).toBe(1);
  });

  it("no clear answer from Meta ends unconfirmed and is never tried again", async () => {
    connect("facebook");
    addRule({ providers: ["facebook"] });
    meta.photo = () => refusal("network", null);
    await go(WED_5PM);
    expect(posts()[0]).toMatchObject({ status: "failed", error: "unconfirmed" });
    await hourLater();
    expect(sends()).toBe(1);
  });

  it("a clear refusal is tried again an hour later, in the same row, once", async () => {
    const rule = addRule();
    meta.publish = () => refusal("rate_limit", 9);
    expect(await go(WED_5PM)).toMatchObject({ waiting: 1 });
    expect(posts()[0]).toMatchObject({ status: "failed", error: "rate_limit", attempts: 1 });
    await hourLater();
    expect(posts()).toHaveLength(1);
    expect(posts()[0]).toMatchObject({ status: "failed", attempts: 2 });
    expect(nextRun(rule)).toBe("2027-01-13T22:00:00.000Z");
    await hourLater();
    expect(sends()).toBe(2);
  });

  it("two games share the day: the refused post waits for the next run, not for the second game's turn", async () => {
    bar.schedules = [trivia(), trivia({ id: "blitz", gameType: "category_blitz" })];
    addRule();
    addRule({ schedule_id: "blitz", game: "category_blitz" });
    meta.publish = () => refusal("rate_limit", 9);
    expect(await go(WED_5PM)).toMatchObject({ waiting: 2 });
    expect(sends()).toBe(1);
    expect(posts()).toMatchObject([{ status: "failed", attempts: 1 }]);
    meta.publish = fresh.publish;
    await hourLater();
    expect(posts()).toMatchObject([{ status: "published", attempts: 2 }]);
    await hourLater();
    expect(sends()).toBe(2);
  });

  it("the second try can work", async () => {
    addRule();
    meta.publish = () => refusal("media", 36003);
    await go(WED_5PM);
    meta.publish = fresh.publish;
    await hourLater();
    expect(posts()).toMatchObject([{ status: "published", attempts: 2, error: null }]);
  });
});

describe("read again just before posting", () => {
  const nothingSent = () => expect(sends()).toBe(0);

  it("a deleted game ends its rule", async () => {
    const rule = addRule();
    bar.schedules = [];
    expect(await go(WED_5PM)).toMatchObject({ ended: 1 });
    expect(rule).toMatchObject({ status: "ended", next_run_at: null });
    expect(posts()).toEqual([]);
  });

  it("a game list that can't be read is not a deleted game: try again next hour", async () => {
    const rule = addRule();
    bar.scheduleReadFails = true;
    expect(await go(WED_5PM)).toMatchObject({ failed: 1 });
    expect(rule.status).toBe("active");
    bar.scheduleReadFails = false;
    expect(await hourLater()).toMatchObject({ posted: 1 });
  });

  it("a game type that is switched off waits, it doesn't end", async () => {
    const rule = addRule({ game: "crowd_sourced", schedule_id: "night" });
    bar.supported = ["live_trivia"];
    await go(WED_5PM);
    expect(rule.status).toBe("active");
    nothingSent();
  });

  it("a moved game moves its post", async () => {
    const rule = addRule();
    bar.schedules = [trivia({ recurringDays: ["sat"] })];
    vi.setSystemTime(new Date("2027-01-05T15:00:00Z"));
    rule.next_run_at = "2027-01-06T22:00:00.000Z";
    await wakeAutopostRules("trivia");
    await go("2027-01-05T16:00:05Z");
    expect(nextRun(rule)).toBe("2027-01-08T22:00:00.000Z");
    nothingSent();
  });

  it("a one-off keeps its rule until it is over: it may still be moved", async () => {
    const rule = addRule();
    bar.schedules = [trivia({ recurringType: "none", recurringDays: [], startTime: "2027-01-08T01:00:00.000Z" })];
    await go(WED_5PM);
    expect(sends()).toBe(1);
    expect(rule).toMatchObject({ status: "active", next_run_at: "2027-01-08T01:00:00.000Z" });
    await go("2027-01-08T02:00:05Z");
    expect(rule.status).toBe("ended");
  });

  it.each<[string, () => void, string]>([
    ["hidden", () => (tables.venues[0].hidden = true), "hidden"],
    ["whose bill was cancelled", () => (bar.billing = { status: "cancelled" }), "not_subscribed"],
    ["with no bill", () => (bar.billing = null), "not_subscribed"],
  ])("a bar %s gets no post, and the reason is kept", async (_name, change, reason) => {
    const rule = addRule();
    change();
    expect(await go(WED_5PM)).toMatchObject({ skipped: 1 });
    expect(posts()).toMatchObject([{ status: "skipped", error: reason, provider: "instagram" }]);
    expect(rule).toMatchObject({ status: "active" });
    expect(nextRun(rule)).toBe("2027-01-13T22:00:00.000Z");
    nothingSent();
  });

  it("a bar its partner has free still posts", async () => {
    addRule();
    Object.assign(bar, { billing: null, unbilled: "comped" });
    expect(await go(WED_5PM)).toMatchObject({ posted: 1 });
  });

  it.each<[string, () => void]>([
    ["over before the game", () => (bar.campaigns = [prize({ endDate: "2027-01-06" })])],
    ["already won", () => ((bar.campaigns = [prize()]), (bar.wonOut = new Set(["prize-1"])))],
    ["switched off", () => (bar.campaigns = [prize({ isActive: false })])],
    ["for another night", () => (bar.campaigns = [prize({ gameWinnerSlots: [{ scheduleId: "trivia", weekday: "tue" }] })])],
    ["a bottle of wine", () => Object.assign(bar, { state: "NJ", campaigns: [prize({ prizeKind: "menu_item", prizeMenuItem: "wine_bottle" })] })],
    ["a named drink", () => Object.assign(bar, { state: "IL", campaigns: [prize({ prizeKind: "menu_item", prizeMenuItem: "other", prizeMenuItemName: "Pitcher of IPA" })] })],
    ["a drink for second place", () => Object.assign(bar, { state: "SC", campaigns: [prize({ placePrizes: [{ place: 2, prizeMenuItem: "wine_bottle" }] as ChallengeCampaign["placePrizes"] })] })],
  ])("a prize that is %s is left out, and the game still goes out", async (_name, change) => {
    addRule();
    change();
    expect(await go(WED_5PM)).toMatchObject({ posted: 1 });
    expect(posts()[0]).toMatchObject({ status: "published", prize_ids: [] });
    expect(meta.captions[0]).not.toMatch(/win/i);
    expect(drawn[0].subject.prizes).toEqual([]);
  });

  it("a bottle of wine is posted where the state doesn't ban it (I34), and says it is sealed where it has to be (I35)", async () => {
    addRule();
    Object.assign(bar, { state: "IL", campaigns: [prize({ prizeKind: "menu_item", prizeMenuItem: "wine_bottle", prizeDiscountKind: "percent", prizeDiscountValue: 100 })] });
    await go(WED_5PM);
    expect(meta.captions[0]).toContain("Win a free bottle of wine. Sealed bottle, to go.");
    expect(drawn[0].subject.prizes).toMatchObject([{ note: "Sealed bottle, to go" }]);
  });

  it("a New Jersey gift card says it isn't for alcohol, on the picture and in the caption", async () => {
    addRule();
    Object.assign(bar, { state: "NJ", campaigns: [prize()] });
    await go(WED_5PM);
    expect(meta.captions[0]).toContain("Not valid for alcohol.");
    expect(drawn[0].subject.prizes).toMatchObject([{ note: "Not valid for alcohol" }]);
  });

  it("the bar can leave prizes off", async () => {
    addRule({ show_prize: false });
    bar.campaigns = [prize()];
    await go(WED_5PM);
    expect(posts()[0].prize_ids).toEqual([]);
  });

  it("a rule paused, edited or disconnected while the picture is being made: nothing goes out", async () => {
    const pausedMidRun = addRule({ id: "paused" });
    hooks.before = (table, op) => {
      if (table === "social_posts" && op === "select") Object.assign(pausedMidRun, { status: "paused", pause_reason: "partner" });
    };
    await go(WED_5PM);
    expect(pausedMidRun).toMatchObject({ status: "paused", pause_reason: "partner" });
    hooks.before = null;
    nothingSent();

    tables.social_autopost_rules = [];
    const edited = addRule({ id: "edited" });
    const NOW = "2027-01-06T22:00:07.000Z";
    hooks.before = (table, op) => {
      if (table === "social_posts" && op === "select") Object.assign(edited, { next_run_at: NOW, post_hour: 19 });
    };
    await go(WED_5PM);
    hooks.before = null;
    // The run wrote nothing over the edit; the next one follows it.
    expect(edited.next_run_at).toBe(NOW);
    nothingSent();
  });
});

describe("never late", () => {
  it("three hours on, the post is left out", async () => {
    const rule = addRule();
    await go("2027-01-07T01:00:05Z");
    expect(posts()).toEqual([]);
    expect(nextRun(rule)).toBe("2027-01-13T22:00:00.000Z");
  });

  it("a picture Meta only finishes after the game's cut-off is not sent, whoever asks", async () => {
    addRule({ timing: "game_day", post_hour: 19, formats: ["story"], next_run_at: "2027-01-08T00:00:00.000Z" });
    meta.publish = () => refusal("not_ready", 9007);
    meta.status = "IN_PROGRESS";
    await go("2027-01-08T00:00:05Z");
    expect(posts()[0]).toMatchObject({ status: "processing", publish_before: "2027-01-08T00:50:00.000Z" });
    meta.calls.length = 0;
    meta.status = "FINISHED";
    vi.setSystemTime(new Date("2027-01-08T01:05:00Z"));
    expect(await pollSocialPost({ venueId: VENUE, postId: String(posts()[0].id) })).toMatchObject({ status: "failed", error: "too_late" });
    await go("2027-01-08T02:00:05Z");
    expect(sends()).toBe(0);
  });

  it("a post waiting on Meta for a game that was then deleted is dropped", async () => {
    const rule = addRule();
    meta.publish = () => refusal("not_ready", 9007);
    meta.status = "IN_PROGRESS";
    await go(WED_5PM);
    expect(posts()[0].status).toBe("processing");
    meta.status = "FINISHED";
    meta.publish = fresh.publish;
    meta.calls.length = 0;
    bar.schedules = [];
    await hourLater();
    expect(posts()[0].status).toBe("cancelled");
    expect(rule.status).toBe("ended");
    expect(files.size).toBe(0);
    expect(sends()).toBe(0);
  });

  it("the bar's own photo won't load: wait an hour, then post anyway", async () => {
    addRule();
    bar.missing = true;
    expect(await go(WED_5PM)).toMatchObject({ waiting: 1 });
    expect(posts()).toEqual([]);
    await hourLater();
    expect(await hourLater()).toMatchObject({ posted: 1 });
  });
});

describe("one feed post a day", () => {
  /** Thursdays at 9 PM. */
  const blitz = () => trivia({ id: "blitz", gameType: "category_blitz", title: "Category Blitz", startTime: "2027-01-01T02:00:00.000Z" });

  it("two games on one day: one What's on, and both rules move on", async () => {
    bar.schedules = [trivia(), blitz()];
    const first = addRule({ id: "a" });
    const second = addRule({ id: "b", schedule_id: "blitz", game: "category_blitz", post_hour: 19, next_run_at: "2027-01-07T00:00:00.000Z" });
    await go(WED_5PM);
    expect(posts()).toMatchObject([{ template_id: "whats_on", occurrence_key: "whats_on:day:2027-01-06", status: "published" }]);
    expect(meta.captions[0]).toContain("Live Trivia");
    expect(meta.captions[0]).toContain("Category Blitz");
    await go("2027-01-07T00:00:05Z");
    expect(sends()).toBe(1);
    for (const rule of [first, second]) expect(Date.parse(String(rule.next_run_at))).toBeGreaterThan(Date.parse("2027-01-13T00:00:00Z"));
  });

  it("something posted by hand today counts; a Story doesn't", async () => {
    const mine = (format: string) => ({ ...DEFAULTS.social_posts(), venue_id: VENUE, provider: "instagram", format, status: "published", created_at: "2027-01-06T15:00:00Z" });
    tables.social_posts = [mine("story")];
    addRule();
    expect(await go(WED_5PM)).toMatchObject({ posted: 1 });
    tables.social_posts = [mine("post")];
    tables.social_autopost_rules = [];
    addRule({ formats: ["post", "story"] });
    await go(WED_5PM);
    expect(posts().slice(1).map(({ format, status, error }) => [format, status, error])).toEqual([
      ["post", "skipped", "daily_cap"],
      ["story", "published", null],
    ]);
  });

  it("a day is the bar's day: last night's post doesn't count", async () => {
    // 11 PM Tuesday in New York, already Wednesday in UTC.
    tables.social_posts = [{ ...DEFAULTS.social_posts(), venue_id: VENUE, provider: "instagram", format: "post", status: "published", created_at: "2027-01-06T04:00:00Z" }];
    addRule();
    expect(await go(WED_5PM)).toMatchObject({ posted: 1 });
  });

  it("the limit of ten a day holds", async () => {
    tables.social_posts = Array.from({ length: 10 }, () => ({ ...DEFAULTS.social_posts(), venue_id: VENUE, provider: "instagram", format: "story", status: "published", created_at: "2027-01-06T15:00:00Z" }));
    addRule();
    await go(WED_5PM);
    expect(posts()[10]).toMatchObject({ status: "skipped", error: "post_limit" });
  });
});

describe("a broken connection", () => {
  const breakIt = (provider: string) => (tables.social_connections.find((row) => row.provider === provider)!.status = "reconnect_needed");

  it("pauses the rules and sends one email; connecting the same account again carries on", async () => {
    const rules = [addRule({ id: "a" }), addRule({ id: "b", formats: ["story"] })];
    breakIt("instagram");
    expect(await go(WED_5PM)).toMatchObject({ paused: 2 });
    expect(emails).toMatchObject([{ toEmail: "partner@bar.test", network: "Instagram" }]);
    for (const rule of rules) expect(rule).toMatchObject({ status: "paused", pause_reason: "reconnect" });
    expect(sends()).toBe(0);
    await hourLater();
    expect(emails).toHaveLength(1);

    const account = { pageId: "fb-1", accountId: "ig-1", displayName: "thebar", pageToken: "new" };
    tables.social_connections = [];
    await connections.saveSocialConnections([connections.connectionRow("instagram", { venueId: VENUE, ownerId: "owner-1", metaUserId: "555", scopes: [] }, account)]);
    tables.social_connections[0].id = "connection-instagram";
    for (const rule of rules) expect(rule).toMatchObject({ status: "active", pause_reason: null });
    // Still in time: the post that was held back goes out.
    expect(await hourLater()).toMatchObject({ posted: 2 });
  });

  it("a token Meta refuses while posting does the same", async () => {
    const rule = addRule();
    meta.publish = () => refusal("token", 190);
    expect(await go(WED_5PM)).toMatchObject({ paused: 1 });
    expect(posts()[0]).toMatchObject({ status: "failed", error: "reconnect" });
    expect(rule).toMatchObject({ status: "paused", pause_reason: "reconnect" });
    expect(emails).toHaveLength(1);
  });

  it("one of two broken: the other still posts, one email, the rule stays on", async () => {
    connect("facebook");
    const rule = addRule({ providers: ["instagram", "facebook"] });
    breakIt("facebook");
    expect(await go(WED_5PM)).toMatchObject({ posted: 1 });
    expect(posts().map(({ provider, status, error }) => [provider, status, error])).toEqual([["facebook", "skipped", "reconnect"], ["instagram", "published", null]]);
    expect(rule.status).toBe("active");
    await go("2027-01-13T22:00:05Z");
    expect(emails).toHaveLength(1);
  });

  it.each<[string, () => void, string]>([
    ["disconnected", () => (tables.social_connections = []), "not_connected"],
    ["another account", () => (tables.social_connections[0].external_account_id = "ig-2"), "account_changed"],
  ])("%s: pauses with no email, and connecting doesn't start it again by itself", async (_name, change, reason) => {
    const rule = addRule();
    change();
    await go(WED_5PM);
    expect(rule).toMatchObject({ status: "paused", pause_reason: reason });
    expect(emails).toEqual([]);
    expect(sends()).toBe(0);
    await connections.saveSocialConnections([connections.connectionRow("instagram", { venueId: VENUE, ownerId: "owner-1", metaUserId: "555", scopes: [] }, { pageId: "fb-1", accountId: "ig-1", displayName: null, pageToken: "new" })]);
    expect(rule.status).toBe("paused");
  });
});

describe("other subjects", () => {
  it("a weekly What's on", async () => {
    addRule({ subject: "whats_on", schedule_id: null, game: null, cadence: "weekly", timing: null, post_weekday: 3 });
    await go(WED_5PM);
    expect(posts()).toMatchObject([{ template_id: "whats_on", occurrence_key: "whats_on:week:2027-01-04", status: "published" }]);
  });

  it("a game that is out of season says nothing", async () => {
    addRule({ subject: "game", schedule_id: null, game: "squares", cadence: "weekly", timing: null, post_weekday: 3 });
    await go(WED_5PM);
    expect(posts()).toMatchObject([{ status: "skipped", error: "nothing_to_show" }]);
  });

  it("a Story never goes to a Facebook Page", async () => {
    connect("facebook");
    addRule({ formats: ["story"], providers: ["instagram", "facebook"] });
    await go(WED_5PM);
    expect(posts().map(({ provider }) => provider)).toEqual(["instagram"]);
    expect(meta.calls[0]).toBe("container:story");
  });
});

// ── "We'll advertise your games" (Phase C4): the same rules and posts, as the bar's screen reads and changes them. ──────

/** Monday noon, two days before the first post. */
const MONDAY = "2027-01-04T17:00:00Z";
const TRIVIA = "schedule:trivia";
const ACCOUNTS = { instagram: "thebar", facebook: "thebar" };
const choice = (over: object = {}) => ({ ...starterChoice("schedule"), ...over });
const turnOn = (choices: Record<string, ReturnType<typeof choice>> = { [TRIVIA]: choice() }, accounts: object = ACCOUNTS) =>
  advertise.saveAdvertise({ venueId: VENUE, ownerId: "owner-1", choices, turnOn: true, accounts });
const rules = () => tables.social_autopost_rules;

describe("the bar's screen", () => {
  beforeEach(() => {
    connect("facebook");
    vi.setSystemTime(new Date(MONDAY));
  });

  it("before turning on: the weekly games ticked, the first post as it will be, and nothing written", async () => {
    bar.schedules = [trivia(), trivia({ id: "once", recurringType: "none", recurringDays: [], startTime: "2027-01-09T01:00:00.000Z", endTime: "2027-01-09T02:30:00.000Z" })];
    const state = await advertise.readAdvertise(VENUE);
    expect(state).toMatchObject({ status: "off", posting: true, pauseReason: null });
    expect(Object.keys(state.choices)).toEqual([TRIVIA]);
    expect(state.subjects.map(({ key }) => key)).toEqual(expect.arrayContaining([TRIVIA, "schedule:once", "whats_on"]));
    expect(state.upcoming).toMatchObject([{ when: "Wed, Jan 6 · 5 PM", title: "Live Trivia", format: "post", providers: ["instagram", "facebook"] }]);
    expect(rules()).toEqual([]);
    expect(posts()).toEqual([]);
  });

  it("turning on makes a Post rule and a Story rule for the accounts the button named", async () => {
    const state = await turnOn();
    expect(rules()).toMatchObject([
      { schedule_id: "trivia", formats: ["post"], timing: "day_before", post_hour: 17, providers: ["instagram", "facebook"], account_ids: ["ig-1", "fb-1"], status: "active" },
      { schedule_id: "trivia", formats: ["story"], timing: "game_day", post_hour: 12, providers: ["instagram"], account_ids: ["ig-1"], status: "active" },
    ]);
    expect(state.status).toBe("on");
    expect(state.upcoming.map(({ when, format }) => [when, format])).toEqual([
      ["Wed, Jan 6 · 5 PM", "post"],
      ["Thu, Jan 7 · 12 PM", "story"],
      ["Wed, Jan 13 · 5 PM", "post"],
    ]);
  });

  it("what it lists is what goes out: same time, same words, same look", async () => {
    bar.campaigns = [prize()];
    const { upcoming } = await turnOn();
    for (const time of [WED_5PM, "2027-01-07T17:00:05Z", "2027-01-13T22:00:05Z"]) await go(time);
    expect(drawn.map(({ format, style, subject, photos }) => ({ format, style, subject, photo: photos[0].id }))).toEqual(
      upcoming.map(({ picture }) => ({ format: picture.format, style: picture.style, subject: picture.subject, photo: picture.photos[0].id })),
    );
    expect(posts().every(({ status }) => status === "published")).toBe(true);
  });

  it("a skipped post never goes out; the ones after it do", async () => {
    const { upcoming } = await turnOn();
    const state = await advertise.skipAdvertised(VENUE, upcoming[0].id);
    expect(state.upcoming.map(({ when }) => when)).toEqual(["Thu, Jan 7 · 12 PM", "Wed, Jan 13 · 5 PM", "Thu, Jan 14 · 12 PM"]);
    expect(posts().map(({ status, error, provider }) => [provider, status, error])).toEqual([["instagram", "skipped", "partner"], ["facebook", "skipped", "partner"]]);
    await go(WED_5PM);
    expect(sends()).toBe(0);
    expect(drawn).toEqual([]);
    await go("2027-01-07T17:00:05Z");
    expect(posts().filter(({ status }) => status === "published").map(({ format }) => format)).toEqual(["story"]);
    await expect(advertise.skipAdvertised(VENUE, upcoming[0].id)).rejects.toMatchObject({ status: 409 });
  });

  it("skipping the What's on two games share drops the day for both", async () => {
    bar.schedules = [trivia(), trivia({ id: "blitz", gameType: "category_blitz" })];
    const post = choice({ story: { on: false, timing: "game_day", hour: 12 } });
    const { upcoming } = await turnOn({ [TRIVIA]: post, "schedule:blitz": post });
    expect(upcoming[0]).toMatchObject({ title: "What's on", when: "Wed, Jan 6 · 5 PM" });
    const state = await advertise.skipAdvertised(VENUE, upcoming[0].id);
    expect(state.upcoming[0].when).toBe("Wed, Jan 13 · 5 PM");
    await go(WED_5PM);
    await hourLater();
    expect(sends()).toBe(0);
    expect(drawn).toEqual([]);
  });

  it("a post skipped under the day's shared name isn't drawn again every hour", async () => {
    addRule({ id: "a" });
    addRule({ id: "b" });
    tables.social_posts.push({ ...DEFAULTS.social_posts(), venue_id: VENUE, occurrence_key: "whats_on:day:2027-01-06", provider: "instagram", format: "post", status: "skipped", error: "partner" });
    bar.schedules = [trivia(), trivia({ id: "blitz", gameType: "category_blitz" })];
    rules()[1].schedule_id = "blitz";
    await go(WED_5PM);
    await hourLater();
    expect(drawn).toEqual([]);
    expect(sends()).toBe(0);
  });

  it("Pause all stops everything, a waiting post too; Turn back on starts it again", async () => {
    await turnOn();
    tables.social_posts.push({
      ...DEFAULTS.social_posts(), id: "waiting", venue_id: VENUE, rule_id: rules()[0].id, occurrence_key: "schedule:trivia:2027-01-07:day_before", provider: "instagram",
      format: "post", status: "processing", media_path: "waiting.jpg",
    });
    const paused = await advertise.pauseAdvertise(VENUE);
    expect(paused).toMatchObject({ status: "paused", pauseReason: "partner", upcoming: [] });
    expect(posts()[0].status).toBe("cancelled");
    expect(await go(WED_5PM)).toMatchObject({ due: 0 });
    vi.setSystemTime(new Date(MONDAY));
    expect((await turnOn(paused.choices)).status).toBe("on");
    expect(rules().map(({ status, pause_reason }) => [status, pause_reason])).toEqual([["active", null], ["active", null]]);
  });

  it("changing keeps a rule's last look, and an unticked game's rules go", async () => {
    await turnOn();
    rules()[0].last_style = "house-card";
    const id = rules()[0].id;
    await turnOn({ [TRIVIA]: choice({ post: { on: true, timing: "both", hour: 9 }, story: { on: false, timing: "game_day", hour: 12 }, style: "full-photo", showPrize: false }) });
    expect(rules()).toMatchObject([{ id, timing: "both", post_hour: 9, style: "full-photo", show_prize: false, last_style: "house-card" }]);
    expect((await advertise.readAdvertise(VENUE)).choices[TRIVIA]).toMatchObject({ post: { on: true, timing: "both", hour: 9 }, story: { on: false }, style: "full-photo" });
    const off = await advertise.saveAdvertise({ venueId: VENUE, ownerId: "owner-1", choices: {}, turnOn: false, accounts: ACCOUNTS });
    expect(rules()).toEqual([]);
    expect(off.status).toBe("off");
  });

  it("saving while paused stays paused", async () => {
    await turnOn();
    await advertise.pauseAdvertise(VENUE);
    await advertise.saveAdvertise({ venueId: VENUE, ownerId: "owner-1", choices: { [TRIVIA]: choice({ style: "house-card" }) }, turnOn: false, accounts: ACCOUNTS });
    expect(rules().map(({ status, style }) => [status, style])).toEqual([["paused", "house-card"], ["paused", "house-card"]]);
  });

  it("writes nothing when the accounts changed, a game is gone, or there is nothing to post to", async () => {
    await expect(turnOn(undefined, { instagram: "someone-else", facebook: "thebar" })).rejects.toMatchObject({ status: 409 });
    await expect(turnOn(undefined, { instagram: "thebar" })).rejects.toMatchObject({ status: 409 });
    await expect(turnOn({ "schedule:deleted": choice() })).rejects.toMatchObject({ status: 409 });
    await expect(turnOn({})).rejects.toMatchObject({ status: 400 });
    await expect(turnOn({ [TRIVIA]: choice({ instagram: false, facebook: false }) })).rejects.toMatchObject({ status: 400 });
    tables.social_connections = [];
    await expect(turnOn(undefined, {})).rejects.toMatchObject({ status: 409 });
    expect(rules()).toEqual([]);
  });

  it("with only a Facebook Page: Posts there, no Stories", async () => {
    tables.social_connections = tables.social_connections.filter(({ provider }) => provider === "facebook");
    const state = await advertise.readAdvertise(VENUE);
    expect(state.choices[TRIVIA]).toMatchObject({ instagram: false, facebook: true, story: { on: false } });
    await turnOn(state.choices, { facebook: "thebar" });
    expect(rules()).toMatchObject([{ formats: ["post"], providers: ["facebook"], account_ids: ["fb-1"] }]);
  });

  // Saving what's connected right now would drop Instagram from every rule and delete the Stories, for good.
  it.each([
    ["reconnect_needed", "Reconnect Instagram first."],
    ["choose_account", "Choose your Instagram account first."],
  ])("an account that can't post for now (%s) keeps its settings: nothing is saved", async (status, message) => {
    await turnOn();
    const before = structuredClone(rules());
    // A choice still being made is only kept for an hour (after that the account reads as not connected).
    Object.assign(tables.social_connections.find(({ provider }) => provider === "instagram")!, { status, connected_at: MONDAY });
    await expect(turnOn(undefined, { facebook: "thebar" })).rejects.toMatchObject({ status: 409, message });
    expect(rules()).toEqual(before);
    // Turning it all off still works.
    await advertise.saveAdvertise({ venueId: VENUE, ownerId: "owner-1", choices: {}, turnOn: false, accounts: { facebook: "thebar" } });
    expect(rules()).toEqual([]);
  });

  const connection = (provider: string) => tables.social_connections.find((row) => row.provider === provider)!;
  const refuseAll = () => Object.assign(meta, { publish: () => refusal("rate_limit", 9), photo: () => refusal("rate_limit", 9) });

  it("Skip holds for a post that was refused and is about to be tried again", async () => {
    await turnOn();
    refuseAll();
    await go(WED_5PM);
    expect(sends()).toBe(2);
    Object.assign(meta, fresh);
    const [again] = (await advertise.readAdvertise(VENUE)).upcoming;
    expect(again).toMatchObject({ when: "Within the hour", providers: ["instagram", "facebook"] });
    const state = await advertise.skipAdvertised(VENUE, again.id);
    expect(state.upcoming.map(({ id }) => id)).not.toContain(again.id);
    expect(posts().map(({ status, error }) => [status, error])).toEqual([["skipped", "partner"], ["skipped", "partner"]]);
    await hourLater();
    expect(sends()).toBe(2);
  });

  it("Skip holds for an account that is broken now and connected again in time", async () => {
    await turnOn();
    connection("instagram").status = "reconnect_needed";
    vi.setSystemTime(new Date(WED_5PM));
    const [next] = (await advertise.readAdvertise(VENUE)).upcoming;
    expect(next.providers).toEqual(["facebook"]);
    await advertise.skipAdvertised(VENUE, next.id);
    connection("instagram").status = "active";
    await go(WED_5PM);
    expect(sends()).toBe(0);
  });

  it("Skip tapped while a run is about to try the post again wins", async () => {
    addRule();
    tables.social_posts.push({ ...DEFAULTS.social_posts(), venue_id: VENUE, occurrence_key: "schedule:trivia:2027-01-07:day_before", provider: "instagram", format: "post", status: "skipped", error: "reconnect" });
    hooks.before = (table, op, value) => {
      if (table === "social_posts" && op === "update" && value.status === "uploading") posts()[0].error = "partner";
    };
    await go(WED_5PM);
    expect(sends()).toBe(0);
    expect(posts()).toMatchObject([{ status: "skipped", error: "partner" }]);
  });

  it("another account is connected: the screen says so at once, and only Turn back on moves posting to it", async () => {
    await turnOn();
    connection("instagram").external_account_id = "ig-2";
    connection("facebook").external_account_id = "fb-2";
    const changed = { status: "paused", pauseReason: "account_changed", upcoming: [] };
    expect(await advertise.readAdvertise(VENUE)).toMatchObject(changed);
    // Save in Change doesn't name the accounts.
    const saved = await advertise.saveAdvertise({ venueId: VENUE, ownerId: "owner-1", choices: { [TRIVIA]: choice({ style: "house-card" }) }, turnOn: false, accounts: ACCOUNTS });
    expect(saved).toMatchObject(changed);
    expect(rules().every(({ style }) => style === "house-card")).toBe(true);
    const on = await turnOn();
    expect(on).toMatchObject({ status: "on", pauseReason: null });
    expect(on.upcoming).toHaveLength(3);
    expect(rules().map(({ account_ids }) => account_ids)).toEqual([["ig-2", "fb-2"], ["ig-2"]]);
  });

  it("only one of two accounts changed: the other's posts are listed, and it can be turned back on", async () => {
    await turnOn();
    connection("instagram").external_account_id = "ig-2";
    const state = await advertise.readAdvertise(VENUE);
    expect(state).toMatchObject({ status: "on", pauseReason: "account_changed" });
    expect(state.upcoming.map(({ format, providers }) => [format, providers])).toEqual([["post", ["facebook"]], ["post", ["facebook"]], ["post", ["facebook"]]]);
  });

  it.each<[string, () => unknown]>([
    ["broken", () => (connection("facebook").status = "reconnect_needed")],
    ["gone", () => (tables.social_connections = tables.social_connections.filter(({ provider }) => provider !== "facebook"))],
  ])("one of two accounts is %s: next posts name the other only", async (_name, change) => {
    await turnOn();
    change();
    const state = await advertise.readAdvertise(VENUE);
    expect(state).toMatchObject({ status: "on", pauseReason: null });
    expect(state.upcoming.map(({ providers }) => providers)).toEqual([["instagram"], ["instagram"], ["instagram"]]);
  });

  it.each<[string, () => unknown]>([
    ["whose subscription ended", () => (bar.billing = null)],
    ["that is hidden", () => (tables.venues[0].hidden = true)],
  ])("a bar %s has no next posts, before turning on too", async (_name, change) => {
    expect((await advertise.readAdvertise(VENUE)).subscribed).toBe(true);
    change();
    expect(await advertise.readAdvertise(VENUE)).toMatchObject({ status: "off", subscribed: false, upcoming: [] });
    expect(await advertise.previewAdvertise(VENUE, { [TRIVIA]: choice() })).toEqual([]);
    expect(await turnOn()).toMatchObject({ status: "on", subscribed: false, upcoming: [] });
    await go(WED_5PM);
    expect(sends()).toBe(0);
  });

  it("a bar its partner has free has next posts", async () => {
    Object.assign(bar, { billing: null, unbilled: "comped" });
    expect(await turnOn()).toMatchObject({ subscribed: true, upcoming: [{}, {}, {}] });
  });

  it("unticking an account drops its waiting post; a new look or time keeps it", async () => {
    await turnOn();
    const waiting = (): Row => ({
      ...DEFAULTS.social_posts(), venue_id: VENUE, rule_id: rules()[0].id, occurrence_key: "schedule:trivia:2027-01-07:day_before", provider: "instagram", format: "post",
      status: "processing", media_path: "waiting.jpg", container_id: "container-1", external_account_id: "ig-1", connection_id: "connection-instagram", publish_before: "2027-01-07T01:00:00Z",
    });
    const save = (over: object) =>
      advertise.saveAdvertise({ venueId: VENUE, ownerId: "owner-1", choices: { [TRIVIA]: choice(over) }, turnOn: false, accounts: ACCOUNTS });
    meta.status = "IN_PROGRESS";
    tables.social_posts.push(waiting());
    await save({ style: "house-card" });
    expect(posts()[0].status).toBe("processing");
    meta.status = "FINISHED";
    await save({ instagram: false });
    expect(posts()[0].status).toBe("cancelled");
    expect(sends()).toBe(0);
  });
});
