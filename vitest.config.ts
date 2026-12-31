import path from "node:path";
import { defineConfig } from "vitest/config";

// native-tv-vega/ (the Vega OS app) has its own packages, which the repo doesn't install. Its tests fake them with
// vi.mock; this only gives each name an empty module to stand on.
const vegaPackage = /^(react-native|@amazon-devices\/[\w-]+)$/;

export default defineConfig({
  plugins: [
    {
      name: "vega-native-packages",
      enforce: "pre",
      resolveId: (id) => (vegaPackage.test(id) ? `\0vega:${id}` : null),
      load: (id) => (id.startsWith("\0vega:") ? "export {};" : null),
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // "server-only" is a marker package: Next.js aliases it to a no-op
      // when bundling under the "react-server" condition, but Vitest
      // externalizes node_modules deps to plain Node `require`/`import`,
      // which ignores Vite's `resolve.conditions` and always resolves the
      // package's throwing default export. Alias it directly to its own
      // no-op build (the same file Next.js's react-server condition picks)
      // so tests that transitively import a server-only-guarded module
      // (e.g. lib/supabaseAdmin.ts, lib/llmCostTracker.ts) don't blow up at
      // import time before a single test runs.
      "server-only": path.resolve(__dirname, "node_modules/server-only/empty.js"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    clearMocks: true,
    // GitHub's runners are up to five times slower than a Mac, so honest tests passed Vitest's 5 s (10 s for hooks) now
    // and then. A test that hangs still fails, after 20 s.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
