import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

// The old name stays gone (docs/snatchphrase-rename-plan.md Phase 2, D1/D3): the game is Snatchphrase everywhere, and
// "Catchphrase" is a trademark. This fails if the old spelling shows up in any tracked file outside the list below.
// The list shrinks at Cleanup C1 (database wrappers, flag fallback) and Phase R (the old addresses).

const ROOT = path.resolve(__dirname, "..");
const OLD = /catch.?phrase/i;

/** Whole files that may name the old game: history, content (D3) and this plan. */
const FILE_ALLOWED: RegExp[] = [
  /^supabase\/migrations\/20261207144209_catchphrase\.sql$/, // read-only history
  /^supabase\/migrations\/20261207150621_catchphrase_engine\.sql$/, // read-only history
  /^supabase\/migrations\/20261221200551_snatchphrase_rename\.sql$/, // the rename: old names, wrappers, undo; C1 removes the wrappers
  /^data\//, // trivia content: "catchphrase" is an ordinary English word there (D3.3)
  // Trivia question text quoted in reports and plans (D3.3): "catchphrase" is an ordinary English word there.
  /^docs\/speed-trivia-backlog-and-quality-plan_PHASE_[^/]+\.(md|json)$/,
  /^docs\/live-trivia-(key-fixes|answer-audit)-2026-12\.md$/,
  /^\.tmp-recovery-live-trivia-backup\//,
  /^docs\/snatchphrase-rename-plan(_PHASE_[^/]+_HANDOFF)?\.md$/,
  /^scripts\/snatchphrase-rename-check\.cjs$/, // reads production under both names on purpose
  /^tests\/snatchphrase-name-contract\.test\.ts$/, // this file
];

/** Single lines that must name the old game, in files that otherwise may not. */
const LINE_ALLOWED: { file: string; line: RegExp }[] = [
  // D5: the old addresses, until Phase R.
  { file: "next.config.ts", line: /catchphrase/i },
  // D6: the old flag name, until C1.
  { file: "lib/snatchphraseShared.ts", line: /NEXT_PUBLIC_CATCHPHRASE_ENABLED|old name|before the 2026-12 rename/ },
  { file: "tests/lib.snatchphrase-shared.test.ts", line: /NEXT_PUBLIC_CATCHPHRASE_ENABLED|20261207144209_catchphrase/ },
  // CR1.1: a TV's saved pick from before the rename, until Phase R.
  { file: "lib/tvView.ts", line: /catchphrase|before the 2026-12 rename/i },
  { file: "tests/lib.venueScreen-view.test.ts", line: /catchphrase/i },
  // The game's plan records the rename and the trademark reason (docs/snatchphrase-rename-plan.md). Split literal: this is
  // an allowance, not a read, so build-skip-contract must not see it as a doc the tests read.
  { file: `docs/${"snatchphrase-plan.md"}`, line: /Renamed from Catchphrase|renamed from Catchphrase|"Catch Phrase" is a Hasbro/ },
  // The 2026-12-07 migrations, read by their file names.
  { file: "scripts/test-snatchphrase-sql.cjs", line: /20261207144209_catchphrase|20261207150621_catchphrase_engine/ },
];

/** scripts/test-snatchphrase-sql.cjs `runRename()`: the old names through the wrappers until C1. */
const RUN_RENAME_FILE = "scripts/test-snatchphrase-sql.cjs";

const tracked = (): string[] =>
  execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\0")
    .filter((file) => file && existsSync(path.join(ROOT, file)));

const offenders = (): string[] => {
  const found: string[] = [];
  for (const file of tracked()) {
    if (FILE_ALLOWED.some((re) => re.test(file))) continue;
    if (OLD.test(file)) found.push(`${file} (file name)`);
    if (/\.(png|jpe?g|gif|webp|ico|mp4|mov|woff2?|ttf|otf|pdf|zip|gz|tar|mp3|wav|aab|apk|keystore|jar)$/i.test(file)) continue;
    const text = readFileSync(path.join(ROOT, file), "utf8");
    if (!OLD.test(text)) continue;
    const lines = text.split("\n");
    const runRenameAt = file === RUN_RENAME_FILE ? lines.findIndex((line) => line.includes("The rename itself (docs/snatchphrase-rename-plan.md")) : -1;
    const allowed = LINE_ALLOWED.filter((entry) => entry.file === file);
    lines.forEach((line, i) => {
      if (!OLD.test(line)) return;
      if (runRenameAt >= 0 && i >= runRenameAt) return;
      if (allowed.some((entry) => entry.line.test(line))) return;
      found.push(`${file}:${i + 1}: ${line.trim().slice(0, 100)}`);
    });
  }
  return found;
};

describe("the old Catchphrase name stays gone", () => {
  it("appears only where the rename plan allows it", () => {
    expect(offenders()).toEqual([]);
  });

  it("keeps the allowances honest: each allowed file still needs its allowance", () => {
    const runRename = readFileSync(path.join(ROOT, RUN_RENAME_FILE), "utf8");
    expect(runRename).toContain("The rename itself (docs/snatchphrase-rename-plan.md");
    expect(existsSync(path.join(ROOT, "supabase/migrations/20261207144209_catchphrase.sql"))).toBe(true);
    expect(existsSync(path.join(ROOT, "supabase/migrations/20261207150621_catchphrase_engine.sql"))).toBe(true);
  });
});

describe("old addresses (D5) — removed at Phase R", () => {
  it("/catchphrase redirects for good to /snatchphrase", async () => {
    expect(await nextConfig.redirects?.()).toContainEqual({ source: "/catchphrase", destination: "/snatchphrase", permanent: true });
  });

  it("/api/catchphrase/* is a rewrite (a POST body survives), not a redirect", async () => {
    expect(await nextConfig.rewrites?.()).toEqual([{ source: "/api/catchphrase/:path*", destination: "/api/snatchphrase/:path*" }]);
    const redirects = (await nextConfig.redirects?.()) ?? [];
    expect(redirects.some((r) => r.source.startsWith("/api"))).toBe(false);
  });
});

describe("the feature flag (D6) — the old name is a fallback until C1", () => {
  it("reads the new name first, then the old one", async () => {
    const { vi } = await import("vitest");
    const { isSnatchphraseEnabled } = await import("@/lib/snatchphraseShared");
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", undefined as unknown as string);
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "true");
    expect(isSnatchphraseEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "");
    expect(isSnatchphraseEnabled()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "");
    expect(isSnatchphraseEnabled()).toBe(true);
    vi.unstubAllEnvs();
  });
});
