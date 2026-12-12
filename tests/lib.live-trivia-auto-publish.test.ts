import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
vi.mock("@/lib/liveTriviaReview", () => ({ LIVE_PUBLISH_LIMIT: 200, publishLive: vi.fn() }));

import { autoPublishLive, type AutoPublishDeps } from "@/lib/liveTriviaAutoPublish";

// Admin simplification CR-B.4 (D17, D12): the nightly publishes whatever Andrew kept, every night (was weekly, Phase 7);
// it never keeps anything itself.
const result = { prUrl: "https://github.com/x/y/pull/1", merged: true, waiting: false, published: 3, already: 0, refused: 0, files: [] };
const deps = (kept: number) => {
  const publish = vi.fn(async () => result);
  const d: AutoPublishDeps = { keptCount: async () => kept, publish };
  return { d, publish };
};

describe("autoPublishLive", () => {
  it("does nothing when Andrew kept nothing", async () => {
    const { d, publish } = deps(0);
    expect(await autoPublishLive({ deps: d })).toEqual({ action: "skipped", reason: "nothing-kept", kept: 0 });
    expect(publish).not.toHaveBeenCalled();
  });

  it("publishes any kept question the same night, even right after a Publish", async () => {
    const { d, publish } = deps(1);
    expect(await autoPublishLive({ deps: d })).toEqual({ action: "published", kept: 1, result });
    expect(publish).toHaveBeenCalledOnce();
  });

  it("publishes a night's keeps in one go (the limit covers a night's ~100)", async () => {
    const { LIVE_PUBLISH_LIMIT } = await import("@/lib/liveTriviaReview");
    expect(LIVE_PUBLISH_LIMIT).toBeGreaterThanOrEqual(150);
    const { d, publish } = deps(140);
    expect(await autoPublishLive({ deps: d })).toMatchObject({ action: "published", kept: 140 });
    expect(publish).toHaveBeenCalledOnce();
  });

  it("a dry run says what it would do and publishes nothing", async () => {
    const { d, publish } = deps(12);
    expect(await autoPublishLive({ dryRun: true, deps: d })).toEqual({ action: "would-publish", kept: 12 });
    expect(publish).not.toHaveBeenCalled();
  });
});
