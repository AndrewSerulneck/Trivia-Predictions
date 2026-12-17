// Renders the TV intro stinger to PNG frames (60 fps, 1920x1080, navy kept opaque to the end).
// docs/tv-app-smoothness-plan.md Phase 3. Usage: node scripts/render-stinger-video.mjs <frames-dir> [fps]
// Then: swift scripts/encode-stinger-video.swift <frames-dir> <out.mp4> [fps]
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..");
const outDir = resolve(process.argv[2] ?? "");
const fps = Number(process.argv[3] ?? 60);
if (!process.argv[2]) throw new Error("usage: render-stinger-video.mjs <frames-dir> [fps]");
mkdirSync(outDir, { recursive: true });

const bundle = await build({
  stdin: {
    contents: `
      import { buildScene, renderStingerFrame } from "@/components/venue-screen/TvIntroStinger";
      import { T_REVEAL_END } from "@/components/venue-screen/stingerTimeline";
      import { SCREEN_COLORS } from "@/lib/venueScreenBrand";
      window.Stinger = { buildScene, renderStingerFrame, T_REVEAL_END, NAVY: SCREEN_COLORS.canvas };`,
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  alias: { "@": root },
  define: { "process.env.NODE_ENV": '"production"' },
  jsx: "automatic",
});
const js = bundle.outputFiles[0].text;

const html = `<!doctype html><html><head><link rel="stylesheet" href="/fonts/nunito-v1.css"></head><body style="margin:0"><canvas id="out"></canvas><script>${js.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
const types = { ".webp": "image/webp", ".woff2": "font/woff2", ".css": "text/css" };
const server = createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  if (path === "/") {
    res.setHeader("content-type", "text/html");
    res.end(html);
    return;
  }
  const file = join(root, "public", path);
  if (!file.startsWith(join(root, "public")) || !existsSync(file)) {
    res.statusCode = 404;
    res.end();
    return;
  }
  res.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
  res.end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto(url);
  const frames = await page.evaluate(
    async ({ fps }) => {
      const S = window.Stinger;
      await document.fonts.load('900 48px "Hightop Nunito"');
      const img = new Image();
      img.src = "/brand/web/htc-logo-1254.webp";
      await img.decode();
      const W = 1920;
      const H = 1080;
      const stage = document.createElement("canvas");
      stage.width = W;
      stage.height = H;
      const out = document.getElementById("out");
      out.width = W;
      out.height = H;
      // Resolve the font variable the same way the app does (the page sets it on :root).
      document.documentElement.style.setProperty("--ht-font-body", '"Hightop Nunito", sans-serif');
      const scene = S.buildScene(W, H, img);
      window.__draw = (i) => {
        const t = i / fps;
        S.renderStingerFrame(stage.getContext("2d"), scene, t, false);
        const o = out.getContext("2d");
        o.globalAlpha = 1;
        o.fillStyle = S.NAVY;
        o.fillRect(0, 0, W, H);
        o.drawImage(stage, 0, 0);
        return out.toDataURL("image/png");
      };
      return Math.ceil(S.T_REVEAL_END * fps);
    },
    { fps },
  );
  for (let i = 0; i < frames; i++) {
    const data = await page.evaluate((n) => window.__draw(n), i);
    writeFileSync(join(outDir, `f${String(i).padStart(4, "0")}.png`), Buffer.from(data.split(",")[1], "base64"));
  }
  console.log(`rendered ${frames} frames at ${fps} fps to ${outDir}`);
} finally {
  await browser.close();
  server.close();
}
