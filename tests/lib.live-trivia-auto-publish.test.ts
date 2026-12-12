import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
vi.mock("@/lib/liveTriviaReview", () => ({ LIVE_PUBLISH_LIMIT: 100, publishLive: vi.fn() }));

import { AUTO_PUBLISH_DAYS, autoPublishLive, type AutoPublishDeps } from "@/lib/liveTriviaAutoPublish";

// Admin simplification Phase 7 (D12): one automatic Publish a week of what Andrew kept; it never keeps anything.
const NOW = Date.parse("2026-12-14T15:00:00Z");
const DAY = 86_400_000;
const result = { prUrl: "https://github.com/x/y/pull/1", merged: true, waiting: false, published: 3, already: 0, refused: 0, files: [] };
const deps = (kept: number, lastImport: string | null) => {
  const publish = vi.fn(async () => result);
  const d: AutoPublishDeps = { keptCount: async () => kept, lastImportAt: async () => lastImport, publish, now: () => NOW };
  return { d, publish };
};

describe("autoPublishLive", () => {
  it("does nothing when Andrew kept nothing", async () => {
    const { d, publish } = deps(0, null);
    expect(await autoPublishLive({ deps: d })).toEqual({ action: "skipped", reason: "nothing-kept", kept: 0 });
    expect(publish).not.toHaveBeenCalled();
  });

  it("waits while the last Live import is under 6 days old", async () => {
    const { d, publish } = deps(12, new Date(NOW - (AUTO_PUBLISH_DAYS * DAY - 60_000)).toISOString());
    expect(await autoPublishLive({ deps: d })).toMatchObject({ action: "skipped", reason: "recent", kept: 12 });
    expect(publish).not.toHaveBeenCalled();
  });

  it("publishes the kept questions once 6 days have passed", async () => {
    const { d, publish } = deps(12, new Date(NOW - AUTO_PUBLISH_DAYS * DAY).toISOString());
    expect(await autoPublishLive({ deps: d })).toEqual({ action: "published", kept: 12, result });
    expect(publish).toHaveBeenCalledOnce();
  });

  it("publishes early when a full Publish (100) is waiting", async () => {
    const { d, publish } = deps(100, new Date(NOW - DAY).toISOString());
    expect(await autoPublishLive({ deps: d })).toMatchObject({ action: "published" });
    expect(publish).toHaveBeenCalledOnce();
  });

  it("a dry run says what it would do and publishes nothing", async () => {
    const { d, publish } = deps(12, null);
    expect(await autoPublishLive({ dryRun: true, deps: d })).toEqual({ action: "would-publish", kept: 12 });
    expect(publish).not.toHaveBeenCalled();
  });
});
