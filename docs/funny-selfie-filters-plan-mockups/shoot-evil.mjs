// Draws the evil-genius Brainiac. From the repo root: node docs/funny-selfie-filters-plan-mockups/shoot-evil.mjs [out folder]
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";
const S = "docs/funny-selfie-filters-plan-mockups", OUT = process.argv[2] ?? `${S}/out`;
const P = "docs/instagram-growth-plan-mockups/photos", FONT = "public/fonts/picture";
const FILES = { "/solo.jpg": `${P}/solo.jpg`, "/group.jpg": `${P}/group.jpg`, "/logo.webp": "public/brand/web/htc-logo-192.webp", "/archivo.woff2": `${FONT}/archivo-latin-v1.woff2`, "/league.woff2": `${FONT}/league-gothic-latin-v1.woff2` };
const TYPES = { ".js": "text/javascript", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };
const HTML = '<style>@font-face{font-family:Archivo;src:url(/archivo.woff2);font-weight:100 900}@font-face{font-family:"League Gothic";src:url(/league.woff2)}</style><script src="/art.js"></script><script src="/evil.js"></script>';
// Group: faces in the order they are drawn, nearest to the camera last.
const MANY = [{ f: 2, X: 192, Y: 680, S: 1.24 }, { f: 1, X: 888, Y: 680, S: 1.24 }, { f: 0, X: 540, Y: 965, S: 1.5 }];
const jobs = [["veiny", 1], ["dome", 2]].flatMap(([n, mode]) => [
  { out: n, img: "solo", f: 0, mode }, ...[0, 1, 2].map((f) => ({ out: `${n}-${f}`, img: "group", f, mode })), { out: `${n}-many`, img: "group", mode, many: MANY },
]);
await mkdir(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--ignore-gpu-blocklist"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.route("**/*", async (r) => {
  const { pathname } = new URL(r.request().url());
  if (pathname === "/") return r.fulfill({ contentType: "text/html", body: HTML });
  try { return await r.fulfill({ contentType: TYPES[extname(pathname)], body: await readFile(FILES[pathname] ?? join(S, pathname)) }); } catch { return r.abort(); }
});
await p.goto("https://x.test/");
await p.evaluate(async () => {
  const im = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
  await Promise.all(["800 58px Archivo", "700 56px Archivo", '100px "League Gothic"'].map((f) => document.fonts.load(f)));
  window.D = await (await fetch("/faces-evil.json")).json();
  window.IM = { solo: await im("/solo.jpg"), group: await im("/group.jpg") };
  OVAL = D.oval; setup(IM.solo, await im("/logo.webp"), D.solo[0]); EV.init(D); window.C = mk(W, HH);
});
for (const j of jobs) {
  const u = await p.evaluate((j) => {
    const load = (f) => EV.face(IM[j.img], D[j.img][f], 1080, 1920);
    if (j.many) j.many.forEach((m) => { m.load = () => load(m.f); }); else load(j.f);
    EV.scene(C[1], { ...j, t: 0.2 });
    const [c, x] = mk(720, 1280); x.imageSmoothingQuality = "high"; x.drawImage(C[0], 0, 0, 720, 1280);
    return c.toDataURL("image/jpeg", 0.88);
  }, j);
  await writeFile(`${OUT}/${j.out}.jpg`, Buffer.from(u.split(",")[1], "base64"));
}
await b.close();
