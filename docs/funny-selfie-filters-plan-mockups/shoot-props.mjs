// Draws Nerd, Crown, Empty Head and Brain Loading. From the repo root: node docs/funny-selfie-filters-plan-mockups/shoot-props.mjs [out folder] [jobs, e.g. nerd,empty, or all] [moving frames]
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";
const S = "docs/funny-selfie-filters-plan-mockups", OUT = process.argv[2] ?? `${S}/out`, ONLY = process.argv[3] && process.argv[3] !== "all" ? process.argv[3].split(",") : null, FR = +(process.argv[4] ?? 0);
const P = "docs/instagram-growth-plan-mockups/photos", FONT = "public/fonts/picture";
const FILES = { "/solo.jpg": `${P}/solo.jpg`, "/group.jpg": `${P}/group.jpg`, "/logo.webp": "public/brand/web/htc-logo-192.webp", "/archivo.woff2": `${FONT}/archivo-latin-v1.woff2`, "/league.woff2": `${FONT}/league-gothic-latin-v1.woff2` };
const TYPES = { ".js": "text/javascript", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };
const HTML = '<style>@font-face{font-family:Archivo;src:url(/archivo.woff2);font-weight:100 900}@font-face{font-family:"League Gothic";src:url(/league.woff2)}</style><script src="/art.js"></script><script src="/evil.js"></script><script src="/heads.js"></script><script src="/props.js"></script>';
// Friends: nearest to the camera last and biggest.
const MANY = [{ x: 540, y: 850, s: 2 }, { x: 850, y: 560, s: 1.55 }, { x: 230, y: 560, s: 1.55 }];
const at = { x: 540, y: 640, s: 2.75 }, atE = { x: 508, y: 800, s: 2.42 };
const MANYE = [{ x: 490, y: 930, s: 1.68 }, { x: 858, y: 665, s: 1.22 }, { x: 178, y: 625, s: 1.22 }], MOVES = ["nerd", "crown", "empty", "loading"];
const jobs = [
  { out: "nerd-photo", kind: 0, photo: 1, img: "solo", f: [0] }, { out: "nerd", kind: 0, photo: 0, img: "solo", f: [0] },
  { out: "crown", kind: 1, photo: 1, img: "solo", f: [0] }, { out: "crown-group", kind: 1, photo: 1, img: "group", f: [2, 1, 3, 0] },
  { out: "nerd-many", kind: 0, photo: 0, img: "group", f: [2, 1, 0], many: 1 },
  { out: "empty", kind: 2, photo: 0, img: "solo", f: [0] }, { out: "empty-many", kind: 2, photo: 0, img: "group", f: [2, 1, 0], many: 1 },
  { out: "loading", kind: 3, photo: 1, img: "solo", f: [0] }, { out: "loading-group", kind: 3, photo: 1, img: "group", f: [2, 1, 3, 0] },
  ...[0, 1, 2].flatMap((i) => [{ out: `nerd-${i}`, kind: 0, photo: 0, img: "group", f: [i] }, { out: `empty-${i}`, kind: 2, photo: 0, img: "group", f: [i] }]),
].filter((j) => !ONLY || ONLY.includes(j.out));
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
  OVAL = D.oval; setup(IM.solo, await im("/logo.webp"), D.solo[0]); EV.init(D); PR.init(); window.C = mk(W, HH);
});
const all = jobs.flatMap((j) => [j, ...(FR && MOVES.includes(j.out) ? Array.from({ length: FR }, (_, i) => ({ ...j, out: `f-${j.out}-${String(i).padStart(2, "0")}`, t: i / FR })) : [])]);
for (const j of all) {
  const u = await p.evaluate(([j, at, MANY]) => {
    PR.scene(C[1], { ...j, faces: j.f.map((i) => ({ img: IM[j.img], P: D[j.img][i], ...(j.many ? MANY[i] : at) })), t: j.t ?? 0.2 });
    const [c, x] = mk(720, 1280); x.imageSmoothingQuality = "high"; x.drawImage(C[0], 0, 0, 720, 1280);
    return c.toDataURL("image/jpeg", 0.9);
  }, [j, j.kind === 2 ? atE : at, j.kind === 2 ? MANYE : MANY]);
  await writeFile(`${OUT}/${j.out}.jpg`, Buffer.from(u.split(",")[1], "base64"));
}
await b.close();
