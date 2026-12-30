/** How long a winner waits for Crown, the first time and again, on a slow connection (docs/funny-selfie-filters-plan.md F4).
 * One made-up pipe for everything: SPEED (Mbit/s, default 12) and DELAY (ms, default 60). Files are sent compressed, as Vercel does.
 * Run: node tests/browser/funny-selfie-open-time.mjs     About 30 s. A computer's own work is much faster than a phone's. */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { chromium } from "playwright";

const BYTES_PER_MS = (Number(process.env.SPEED ?? 12) * 1_000_000) / 8 / 1000;
const DELAY = Number(process.env.DELAY ?? 60);
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const css = join(tmpdir(), `open-time-${process.pid}.css`);
execFileSync(process.execPath, ["node_modules/tailwindcss/lib/cli.js", "-i", "app/globals.css", "-o", css, "--content", "./components/social-share/*.{ts,tsx}"], { stdio: "pipe" });
const bundle = await build({ entryPoints: ["tests/browser/funny-selfie.fixture.tsx"], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", define: { "process.env": "{}", "process.env.NODE_ENV": '"development"', "process.env.NEXT_PUBLIC_FUNNY_SELFIES": '"all"' } });
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${await readFile(css, "utf8")}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`;

let sent = 0;
const queue = [];
let pumping = false;
/** Everybody shares the pipe, a slice at a time. */
const pump = async () => {
  if (pumping) return;
  pumping = true;
  let due = performance.now();
  while (queue.length) {
    const job = queue.shift();
    const slice = job.body.subarray(job.at, job.at + 16_384);
    job.at += slice.length;
    sent += slice.length;
    due = Math.max(due, performance.now() - 20) + slice.length / BYTES_PER_MS;
    const wait = due - performance.now();
    if (wait > 1) await new Promise((done) => setTimeout(done, wait));
    job.reply.write(slice);
    if (job.at < job.body.length) queue.push(job);
    else job.reply.end();
  }
  pumping = false;
};
const packed = new Map();
const server = createServer(async ({ url }, reply) => {
  const { pathname } = new URL(url, "http://x");
  const type = TYPES[extname(pathname)];
  if (!type) {
    if (!pathname.startsWith("/api/") && extname(pathname) !== ".task" && extname(pathname) !== ".bin") return reply.writeHead(200, { "content-type": "text/html" }).end(html);
  }
  if (pathname.startsWith("/api/")) return setTimeout(() => reply.writeHead(200, { "content-type": "application/json" }).end('{"ok":true,"allowed":true}'), DELAY + 60);
  const file = pathname.startsWith("/photos/") ? join("docs/instagram-growth-plan-mockups/photos", pathname.slice(8)) : join("public", pathname);
  if (!existsSync(file)) return reply.writeHead(404).end();
  if (pathname.startsWith("/photos/")) return reply.writeHead(200, { "content-type": type }).end(await readFile(file));
  const small = [".js", ".mjs", ".wasm", ".json"].includes(extname(file));
  if (!packed.has(file)) packed.set(file, small ? gzipSync(await readFile(file)) : await readFile(file));
  setTimeout(() => {
    reply.writeHead(200, { "content-type": type ?? "application/octet-stream", "cache-control": "public, max-age=31536000, immutable", ...(small ? { "content-encoding": "gzip" } : {}) });
    queue.push({ reply, body: packed.get(file), at: 0 });
    void pump();
  }, DELAY);
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));

const setUp = () => {
  const image = new Image();
  image.src = "/photos/solo.jpg";
  const getUserMedia = async () => {
    await image.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [1080, 1920];
    setInterval(() => canvas.getContext("2d").drawImage(image, 0, 0, 1080, 1920), 33);
    return canvas.captureStream(30);
  };
  Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: getUserMedia, configurable: true });
  const Real = window.Worker;
  window.Worker = class extends Real {
    constructor(...args) {
      super(...args);
      this.addEventListener("message", ({ data }) => {
        if (data.type === "ready") window.__loaded ??= performance.now();
        if (data.type === "faces") window.__faces ??= performance.now();
      });
    }
  };
  // The crown's own pictures arrive before it can be drawn: its first frame is the first drawing-engine picture on the page.
  const drawImage = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    if (this.canvas.isConnected && args.length === 5 && args[0] instanceof HTMLCanvasElement && args[0].getContext("webgl2")) window.__crown ??= performance.now();
    return drawImage.apply(this, args);
  };
};

const browser = await chromium.launch({ ...(existsSync("/Applications/Google Chrome.app") ? { channel: "chrome" } : {}), args: ["--use-angle=metal", "--enable-gpu"] });
try {
  for (let round = 1; round <= 2; round += 1) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    for (const which of ["first open", "second open"]) {
      const page = await context.newPage();
      await page.addInitScript(setUp);
      await page.goto(`http://127.0.0.1:${server.address().port}/first`);
      sent = 0;
      const start = await page.evaluate(() => performance.now());
      await page.getByRole("button", { name: /^Take a/ }).click();
      await page.waitForFunction(() => document.querySelector("canvas")?.classList.contains("opacity-100"));
      const camera = await page.evaluate(() => performance.now());
      await page.waitForFunction(() => window.__crown, null, { timeout: 40_000 });
      const at = await page.evaluate(() => [window.__loaded, window.__faces, window.__crown]);
      console.log(`${which}: camera ${Math.round(camera - start)} ms, tracker loaded ${Math.round(at[0] - start)}, first face ${Math.round(at[1] - start)}, crown ${Math.round(at[2] - start)} ms, ${(sent / 1e6).toFixed(1)} MB`);
      await page.close();
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
