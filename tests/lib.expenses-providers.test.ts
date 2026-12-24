import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGithubReader } from "@/lib/expenses/providers/github";
import { billingExportSql, createGoogleReader } from "@/lib/expenses/providers/google";
import { createOpenAiReader } from "@/lib/expenses/providers/openai";
import { createVercelReader } from "@/lib/expenses/providers/vercel";
import type { ProviderCharge } from "@/lib/expenses/types";

const fixture = (name: string): string => readFileSync(path.resolve(process.cwd(), "tests/fixtures/expenses", name), "utf8");
const LATER = new Date("2031-02-01T00:00:00.000Z");
const MONTH = "2030-11";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const json = (body: unknown, init?: ResponseInit): Response => new Response(JSON.stringify(body), init);
const totals = (charges: ProviderCharge[]): Record<string, number> => {
  const sums: Record<string, number> = {};
  for (const { key, amount } of charges) sums[key ?? "none"] = Number(((sums[key ?? "none"] ?? 0) + amount).toFixed(9));
  return sums;
};
/** A reply cut into small pieces, so lines and characters are split across them. */
const inPieces = (text: string, size: number): Response => {
  const bytes = new TextEncoder().encode(text);
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size));
        controller.close();
      },
    }),
  );
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("VERCEL_BILLING_TOKEN", "secret-token");
  vi.stubEnv("VERCEL_BILLING_TEAM_ID", "team_example");
  vi.stubEnv("GITHUB_BILLING_TOKEN", "secret-token");
  vi.stubEnv("GITHUB_BILLING_USER", "example");
  vi.stubEnv("OPENAI_ADMIN_KEY", "secret-token");
  vi.stubEnv("GCP_BILLING_TABLE", "example-project.billing_export.gcp_billing_export_v1_X");
  vi.stubEnv("GCP_WORKLOAD_IDENTITY_PROVIDER", "projects/1/locations/global/workloadIdentityPools/p/providers/v");
  vi.stubEnv("GCP_BILLING_SERVICE_ACCOUNT", "reader@example-project.iam.gserviceaccount.com");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Vercel", () => {
  const read = (now = LATER) => createVercelReader().read(MONTH, now);

  it("adds each project's charges in the Los Angeles month, read in pieces", async () => {
    fetchMock.mockResolvedValue(inPieces(fixture("vercel-charges.jsonl"), 37));
    const charges = await read();
    expect(totals(charges)).toEqual({ alpha: 2.25, beta: 1.1000004, "unknown-project": 0.3, none: 1 });
    expect(charges.filter((charge) => charge.service === "Pro").map((charge) => charge.key)).toEqual([null]);

    const url = new URL(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      teamId: "team_example",
      from: "2030-11-01T07:00:00.000Z",
      to: "2030-12-01T08:00:00.000Z",
    });
  });

  it("leaves out the seat for days that haven't happened yet", async () => {
    const seat = (day: string) =>
      JSON.stringify({ BilledCost: 0.5, BillingCurrency: "USD", ServiceName: "Pro", ChargePeriodStart: `2030-11-${day}T08:00:00.000Z`, Tags: {} });
    fetchMock.mockResolvedValue(new Response([seat("10"), seat("11"), seat("12")].join("\n")));
    expect(totals(await read(new Date("2030-11-11T20:00:00.000Z")))).toEqual({ none: 1 });
  });

  it.each([
    ["an empty reply", ""],
    ["a cut-off line", `${fixture("vercel-charges.jsonl").trim()}\n{"BilledCost": 1, "Bil`],
    ["an amount that isn't one", '{"BilledCost": null, "BillingCurrency": "USD", "ChargePeriodStart": "2030-11-02T07:00:00.000Z"}'],
    ["another currency", '{"BilledCost": 1, "BillingCurrency": "EUR", "ChargePeriodStart": "2030-11-02T07:00:00.000Z"}'],
  ])("fails on %s", async (_name, body) => {
    fetchMock.mockResolvedValue(new Response(body));
    await expect(read()).rejects.toThrow();
  });
});

describe("GitHub", () => {
  const read = () => createGithubReader().read(MONTH, LATER);

  it("adds the net amount per repository", async () => {
    fetchMock.mockResolvedValue(new Response(fixture("github-usage.json")));
    expect(totals(await read())).toEqual({ "example/alpha": 3, none: 1.5 });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.github.com/users/example/settings/billing/usage?year=2030&month=11");
  });

  it("takes an empty list as nothing used, but not a missing one", async () => {
    fetchMock.mockResolvedValueOnce(json({ usageItems: [] }));
    expect(await read()).toEqual([]);
    fetchMock.mockResolvedValueOnce(json({}));
    await expect(read()).rejects.toThrow("Unreadable reply");
  });
});

describe("OpenAI", () => {
  const read = () => createOpenAiReader().read(MONTH, LATER);

  it("follows pages over the UTC month", async () => {
    for (const page of JSON.parse(fixture("openai-costs-pages.json")) as unknown[]) fetchMock.mockResolvedValueOnce(json(page));
    expect(totals(await read())).toEqual({ proj_alpha: 2 });
    const [first, second] = fetchMock.mock.calls.map(([url]) => new URL(url).searchParams);
    expect([first?.get("start_time"), first?.get("end_time"), first?.get("page")]).toEqual(["1919721600", "1922313600", null]);
    expect(second?.get("page")).toBe("page_2");
    expect([first?.getAll("group_by"), second?.getAll("group_by")]).toEqual([["project_id"], ["project_id"]]);
  });

  it("fails when no days come back, or pages never end", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [], has_more: false }));
    await expect(read()).rejects.toThrow("No data");
    fetchMock.mockImplementation(async () => json({ data: [], has_more: true, next_page: "again" }));
    await expect(read()).rejects.toThrow("Too many pages");
  });
});

describe("Google", () => {
  const FIELDS = ["project_id", "cost_type", "net", "days_in"];
  const reply = (rows: Record<string, unknown>[], over: Record<string, unknown> = {}) => ({
    jobComplete: true,
    schema: { fields: FIELDS.map((name) => ({ name, type: "STRING" })) },
    rows: rows.map((row) => ({ f: FIELDS.map((name) => ({ v: { days_in: "35", ...row }[name] ?? null })) })),
    ...over,
  });
  const signIn = () => {
    fetchMock.mockResolvedValueOnce(json({ access_token: "federated" }));
    fetchMock.mockResolvedValueOnce(json({ accessToken: "reader" }));
  };
  const read = (now = LATER) => createGoogleReader("vercel-identity").read(MONTH, now);

  it("signs in without a key and adds each project's rows", async () => {
    signIn();
    fetchMock.mockResolvedValueOnce(json(reply(JSON.parse(fixture("google-rows.json")) as Record<string, unknown>[])));
    expect(totals(await read())).toEqual({ "beta-app": 53.004211, "alpha-app": 0, "alpha-ai": 20, none: 1.595789 });

    const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)) as Record<string, unknown>);
    expect(bodies[0]).toMatchObject({ subjectToken: "vercel-identity", audience: "//iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/p/providers/v" });
    expect(bodies[1]).toMatchObject({ scope: ["https://www.googleapis.com/auth/bigquery"] });
    expect(bodies[2]).toMatchObject({ useLegacySql: false, maximumBytesBilled: String(1024 ** 3) });
    expect(JSON.stringify(bodies[2]?.queryParameters)).toContain('"value":"203011"');
    expect(new Headers(fetchMock.mock.calls[2]?.[1].headers).get("authorization")).toBe("Bearer reader");
  });

  it.each([
    ["no rows", reply([]), "No data"],
    ["an unfinished query", { jobComplete: false }, "Too slow"],
    ["another currency (net is null)", reply([{ project_id: "a", net: null }]), "Unreadable amount"],
    ["more pages than one", reply([{ project_id: "a", net: "1" }], { pageToken: "x" }), "Too many rows"],
  ])("fails on %s", async (_name, body, message) => {
    signIn();
    fetchMock.mockResolvedValueOnce(json(body));
    await expect(read()).rejects.toThrow(message);
  });

  // A finished month needs its own 30 days and the 5 after it; the month in progress, every day but the last 3.
  it.each([
    ["a finished month", LATER, "2030-12-05", 35],
    ["a month that has just ended", new Date("2030-12-04T20:00:00Z"), "2030-12-01", 31],
    ["the month in progress", new Date("2030-11-20T20:00:00Z"), "2030-11-17", 17],
  ])("refuses %s while a day is missing", async (_name, now, daysTo, needed) => {
    signIn();
    fetchMock.mockResolvedValueOnce(json(reply([{ project_id: "a", net: "1", days_in: String(needed - 1) }])));
    await expect(read(now)).rejects.toThrow("Days missing");
    expect(String(fetchMock.mock.calls[2]?.[1].body)).toContain(`"value":"${daysTo}"`);

    signIn();
    fetchMock.mockResolvedValueOnce(json(reply([{ project_id: "a", net: "1", days_in: String(needed) }])));
    expect(totals(await read(now))).toEqual({ a: 1 });
  });

  it("needs no days at the very start of a month", async () => {
    signIn();
    fetchMock.mockResolvedValueOnce(json(reply([{ project_id: "a", net: "1", days_in: "0" }])));
    expect(totals(await read(new Date("2030-11-02T20:00:00Z")))).toEqual({ a: 1 });
  });

  it("limits the scan and never puts an odd table name in the query", async () => {
    expect(billingExportSql("p.d.t")).toContain("_PARTITIONTIME >=");
    vi.stubEnv("GCP_BILLING_TABLE", "p.d.t` WHERE 1=1 --");
    await expect(read()).rejects.toThrow("Bad table name");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("isn't configured away from Vercel", () => {
    expect(createGoogleReader(null).isConfigured()).toBe(false);
    expect(createGoogleReader("vercel-identity").isConfigured()).toBe(true);
  });
});

describe("every service", () => {
  const readers = { vercel: createVercelReader, github: createGithubReader, openai: createOpenAiReader };

  it.each(Object.entries(readers))("%s: an error says only the status, never the reply or the key", async (_name, create) => {
    fetchMock.mockResolvedValue(new Response("secret-token account 123", { status: 403 }));
    await expect(create().read(MONTH, LATER)).rejects.toThrow(/^HTTP 403$/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tries a busy service once more, but doesn't wait long", async () => {
    fetchMock.mockResolvedValueOnce(new Response("", { status: 503, headers: { "retry-after": "0" } }));
    fetchMock.mockResolvedValueOnce(json({ usageItems: [] }));
    expect(await createGithubReader().read(MONTH, LATER)).toEqual([]);

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response("", { status: 503, headers: { "retry-after": "600" } }));
    await expect(createGithubReader().read(MONTH, LATER)).rejects.toThrow("HTTP 503");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("isn't configured without its key", () => {
    for (const name of ["VERCEL_BILLING_TOKEN", "GITHUB_BILLING_TOKEN", "OPENAI_ADMIN_KEY"]) vi.stubEnv(name, "");
    expect(Object.values(readers).map((create) => create().isConfigured())).toEqual([false, false, false]);
  });
});
