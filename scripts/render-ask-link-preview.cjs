#!/usr/bin/env node
// The survey page's link preview picture, 1200×630 (docs/crowd-sourced-plan.md S3; mockup
// docs/crowd-sourced-mockups/survey/project/LinkPreview.dc.html, headline D105): npm run brand:ask-preview
// /brand/web/ is cached forever, so new artwork ships under a NEW file name.
// No network: Nunito comes from public/fonts. Needs Playwright's Chromium.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const OUTPUT = path.join(ROOT, "public/brand/web/ask-link-preview-v1.png");
const WIDTH = 1200;
const HEIGHT = 630;

const page = (font) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:200 1000}
body{margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;color:#FFF8E7;font-family:Nunito}
canvas{position:absolute;inset:0;width:${WIDTH}px;height:${HEIGHT}px}
main{position:absolute;left:0;right:0;top:64px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}
span{font-size:26px;font-weight:800;color:#E7C9D8;letter-spacing:.02em}
h1{margin:0;font-size:72px;line-height:1.04;font-weight:900;letter-spacing:-.02em}
p{margin:0;font-size:30px;font-weight:700;color:#BEF264}
</style><canvas width="${WIDTH}" height="${HEIGHT}"></canvas>
<main><span>Hightop Challenge</span><h1>Type the first thing that<br>pops into your head!</h1>
<p>Help build our next game by answering survey questions.</p></main>
<script>
const c = document.querySelector("canvas").getContext("2d");
const bg = c.createRadialGradient(${WIDTH / 2}, ${HEIGHT * 0.3}, 20, ${WIDTH / 2}, ${HEIGHT * 0.3}, ${WIDTH * 0.7});
bg.addColorStop(0, "#5C1440"); bg.addColorStop(1, "#22081A"); c.fillStyle = bg; c.fillRect(0, 0, ${WIDTH}, ${HEIGHT});
const person = (x, y, s, col, up) => {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round";
  c.beginPath(); c.arc(0, -9, 2.7, 0, 6.3); c.fill();
  c.beginPath(); c.moveTo(-3.4, 0); c.lineTo(-3.4, -3); c.quadraticCurveTo(-3.4, -6, 0, -6);
  c.quadraticCurveTo(3.4, -6, 3.4, -3); c.lineTo(3.4, 0); c.closePath(); c.fill();
  if (up) { c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2.5, -4); c.lineTo(-5.5, -12); c.moveTo(2.5, -4); c.lineTo(5.5, -12); c.stroke(); }
  c.restore();
};
const dim = ["#8C4A70", "#7A3B5E", "#9A5A7E"];
for (let r = 0; r < 3; r += 1) for (let i = 0; i < 34; i += 1) {
  const k = r * 34 + i, lit = ((k * 37) % 100) < 34;
  person(26 + i * 34.5 + (r % 2 ? 17 : 0) + (((k * 73) % 7) - 3), ${HEIGHT} - 18 - (2 - r) * 44 - (lit ? 10 : 0), 3.1 + r * 0.45, lit ? "#BEF264" : dim[k % 3], lit);
}
</script>`;

async function main() {
  const font = fs.readFileSync(path.join(ROOT, "public/fonts/nunito-latin-v1.woff2")).toString("base64");
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
    await tab.setContent(page(font));
    await tab.evaluate(() => document.fonts.ready);
    const picture = await tab.screenshot();
    const info = await sharp(picture).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(OUTPUT);
    console.log(`${path.relative(ROOT, OUTPUT)} ${info.width}×${info.height} ${(info.size / 1024).toFixed(1)} KB`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
