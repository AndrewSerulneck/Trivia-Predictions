import "server-only";
import { LIVE_PUBLISH_LIMIT, publishLive } from "@/lib/liveTriviaReview";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { LivePublishResult } from "@/types/liveTriviaReview";

// Weekly automatic Live Publish (docs/admin-simplification-plan.md Phase 7, D12). The Trivia Nightly workflow calls
// it every night; it publishes only the questions Andrew kept, and only when the last Live import is at least
// AUTO_PUBLISH_DAYS old (his Publish button resets that clock) or a full Publish's worth (LIVE_PUBLISH_LIMIT) is
// waiting. Never keeps anything itself. Two small reads a night; a Publish is the same path as his button.

export const AUTO_PUBLISH_DAYS = 6;
const DAY_MS = 86_400_000;

export type AutoPublishDeps = {
  keptCount: () => Promise<number>;
  lastImportAt: () => Promise<string | null>;
  publish: () => Promise<LivePublishResult>;
  now: () => number;
};

export type AutoPublishResult =
  | { action: "skipped"; reason: "nothing-kept" | "recent"; kept: number }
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
  lastImportAt: async () => {
    const { data, error } = await admin()
      .from("trivia_questions")
      .select("created_at")
      .eq("question_pool", "live_showdown")
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) throw new Error("Last import read failed.");
    return (data?.[0] as { created_at?: string } | undefined)?.created_at ?? null;
  },
  publish: () => publishLive(),
  now: () => Date.now(),
};

/** `dryRun` stops before publishing and says whether it would have. */
export const autoPublishLive = async (
  options: { dryRun?: boolean; deps?: AutoPublishDeps } = {},
): Promise<AutoPublishResult> => {
  const deps = options.deps ?? DEFAULT_DEPS;
  const kept = await deps.keptCount();
  if (kept < 1) return { action: "skipped", reason: "nothing-kept", kept };
  if (kept < LIVE_PUBLISH_LIMIT) {
    const last = await deps.lastImportAt();
    const lastMs = last ? Date.parse(last) : Number.NaN;
    if (Number.isFinite(lastMs) && deps.now() - lastMs < AUTO_PUBLISH_DAYS * DAY_MS) {
      return { action: "skipped", reason: "recent", kept };
    }
  }
  if (options.dryRun) return { action: "would-publish", kept };
  return { action: "published", kept, result: await deps.publish() };
};
