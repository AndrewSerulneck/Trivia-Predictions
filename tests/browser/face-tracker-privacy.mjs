// Proves the face tracker contacts only our own site (docs/funny-selfie-filters-plan.md G11, T1).
//   node tests/browser/face-tracker-privacy.mjs          about 75 s, Chrome's and Safari's engines side by side
// The library sends its usage report after 60 s and again when closed, so the test waits for both. A copy with the
// blocks taken out runs too: it must be caught trying, or this test proves nothing. Every outside request is stopped here.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { chromium, webkit } from "playwright";

const WAIT_MS = Number(process.env.WAIT_MS ?? 66_000);
const POLICY = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'";
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".jpg": "image/jpeg" };
const worker = await readFile("public/face/v1/tracker-worker.js", "utf8");
const cut = worker.slice(worker.indexOf("const realFetch"), worker.indexOf("const POINTS"));
if (!(await readFile("next.config.ts", "utf8")).includes(POLICY)) throw new Error("next.config.ts no longer serves this policy");
/** Which of the two blocks is on, by folder. */
const COPIES = { both: { lock: true, policy: true }, "lock-only": { lock: true, policy: false }, "policy-only": { lock: false, policy: true }, none: { lock: false, policy: false } };

const server = createServer(async ({ url }, reply) => {
  const { pathname } = new URL(url, "http://x");
  const [, copy, file] = pathname.split("/");
  try {
    if (pathname === "/") return reply.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>test</title>");
    if (pathname === "/photo.jpg") return reply.writeHead(200, { "content-type": TYPES[".jpg"] }).end(await readFile("docs/instagram-growth-plan-mockups/photos/solo.jpg"));
    const { lock, policy } = COPIES[copy];
    const data = file === "tracker-worker.js" && !lock ? worker.replace(cut, "") : await readFile(join("public/face/v1", file));
    reply.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(policy ? { "content-security-policy": POLICY } : {}) }).end(data);
  } catch {
    reply.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const site = `http://127.0.0.1:${server.address().port}`;

const run = async (name, engine) => {
  const browser = await engine.launch();
  const context = await browser.newContext();
  const results = await Promise.all(Object.keys(COPIES).map(async (copy) => {
    const page = await context.newPage();
    const outside = [];
    await page.route((url) => url.origin !== site && url.protocol.startsWith("http"), (route) => { outside.push(route.request().url()); return route.abort(); });
    page.on("request", (request) => { if (/^https?:/.test(request.url()) && !request.url().startsWith(site) && !outside.includes(request.url())) outside.push(request.url()); });
    await page.goto(site);
    const seen = await page.evaluate(async ({ copy, wait }) => {
      const image = new Image(); image.src = "/photo.jpg"; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 512; canvas.getContext("2d").drawImage(image, 0, 420, 1080, 1080, 0, 0, 512, 512);
      const open = async () => {
        const tracker = new Worker(`/${copy}/tracker-worker.js`, { type: "module" });
        const ask = (message, move = []) => new Promise((done, fail) => { tracker.onerror = (e) => fail(new Error(e.message || "worker error")); tracker.onmessage = ({ data }) => (data.type === "error" ? fail(new Error(data.message)) : done(data)); tracker.postMessage(message, move); });
        await ask({ type: "load", delegate: "CPU", maxFaces: 4 });
        const look = async () => { const picture = await createImageBitmap(canvas); return (await ask({ type: "detect", id: 1, picture, time: performance.now() }, [picture])).points.length / 1434; };
        return { look, close: () => ask({ type: "close" }) };
      };
      const [long, short] = [await open(), await open()];
      let faces = await short.look(); await short.close();
      const end = performance.now() + wait;
      while (performance.now() < end) { faces = Math.min(faces, await long.look()); await new Promise((r) => setTimeout(r, 400)); }
      const { blocked } = await long.close();
      await new Promise((r) => setTimeout(r, 1500));
      return { faces, blocked };
    }, { copy, wait: WAIT_MS });
    return { engine: name, copy, ...seen, outside: outside.length, to: [...new Set(outside.map((u) => new URL(u).host))].join(",") };
  }));
  await browser.close();
  return results;
};
const settled = await Promise.allSettled([run("chrome", chromium), run("safari", webkit)]);
server.close();
const rows = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
console.table(rows);
const problems = settled.flatMap((s) => (s.status === "rejected" ? [String(s.reason)] : []));
for (const { engine, copy, faces, outside } of rows) {
  if (faces !== 1) problems.push(`${engine} ${copy}: found ${faces} faces, not 1`);
  if (copy !== "none" && COPIES[copy].lock && outside) problems.push(`${engine} ${copy}: contacted another site`);
}
if (!rows.some(({ copy, outside }) => copy === "none" && outside)) problems.push("The unblocked copy wasn't caught either, so this test proves nothing");
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log("Only our own site was contacted.");
