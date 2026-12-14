import "server-only";
import { publishLive } from "@/lib/liveTriviaReview";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { LivePublishResult } from "@/types/liveTriviaReview";

// Nightly automatic Live Publish (docs/admin-simplification-plan.md Phase 7, D12; daily since CR-B.4, D17: ~100 kept a
// night must reach players before the next night's games). The Trivia Nightly workflow calls it every night; it
// publishes only the questions Andrew kept (up to LIVE_PUBLISH_LIMIT; any rest go the next night). Never keeps
// anything itself. One count a night; a Publish is the same path as his button, and no build (the JSON is SKIPPABLE).

export type AutoPublishDeps = {
  keptCount: () => Promise<number>;
  publish: () => Promise<LivePublishResult>;
};

export type AutoPublishResult =
  | { action: "skipped"; reason: "nothing-kept"; kept: number }
  | { action: "would-publish"; kept: number }
  | { action: "published"; kept: number; result: LivePublishResult };

const admin = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

const DEFAULT_DEPS: AutoPublishDeps = {
  keptCount: async () => {
    const { count, error } = await admin()
      .from("question_candidates")
      .select("id", { count: "exact", head: true })
      .eq("game", "live")
      .eq("status", "keep");
    if (error) throw new Error("Kept count failed.");
    return count ?? 0;
  },
  publish: () => publishLive(),
};

/** `dryRun` stops before publishing and says whether it would have. */
export const autoPublishLive = async (
  options: { dryRun?: boolean; deps?: AutoPublishDeps } = {},
): Promise<AutoPublishResult> => {
  const deps = options.deps ?? DEFAULT_DEPS;
  const kept = await deps.keptCount();
  if (kept < 1) return { action: "skipped", reason: "nothing-kept", kept };
  if (options.dryRun) return { action: "would-publish", kept };
  return { action: "published", kept, result: await deps.publish() };
};
