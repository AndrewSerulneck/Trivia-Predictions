#!/usr/bin/env node
// The printable bar card for the survey, 5×7 in (docs/crowd-sourced-plan.md S5; mockup
// docs/crowd-sourced-mockups/survey/project/QrCard.dc.html): npm run crowd-sourced:qr-card
// Printed cards can't be updated: the QR link below is permanent while cards are out.
// No network: Nunito comes from public/fonts. Needs Playwright's Chromium.
const fs = require("node:fs");
const path = require("node:path");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { QRCodeSVG } = require("qrcode.react");
const { chromium } = require("playwright");
const sharp = require("sharp");
const jsQR = require("jsqr");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs/crowd-sourced-survey-kit");
const URL_IN_QR = "https://hightopchallenge.com/ask?s=bar";
const WIDTH = 480;
const HEIGHT = 672;

const page = (font, qr) => `<!doctype html><meta charset="utf-8"><style>
@page{size:5in 7in;margin:0}
@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:200 1000}
html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
main{position:relative;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;box-sizing:border-box;padding:40px 36px;background:#2A0A20;color:#FFF8E7;font-family:Nunito;display:flex;flex-direction:column;align-items:center;gap:18px;text-align:center}
canvas{position:absolute;left:0;bottom:0;width:${WIDTH}px;height:150px}
h1{position:relative;margin:0;font-size:38px;line-height:1.08;font-weight:900;letter-spacing:-.02em;text-wrap:balance}
p{position:relative;margin:0;font-size:19px;font-weight:700;color:#BEF264}
div{position:relative;width:220px;height:220px;border-radius:18px;overflow:hidden;background:#fff}
div svg{display:block;width:220px;height:220px}
span{position:relative;font-size:16px;font-weight:800;color:#E7C9D8}
</style><main><canvas width="${WIDTH * 4}" height="600"></canvas>
<h1>Type the first thing that pops into your head!</h1><p>Scan. Answer a few. No sign-up.</p>
<div>${qr}</div><span>hightopchallenge.com/ask</span></main>
<script>
const c = document.querySelector("canvas").getContext("2d"); c.scale(4, 4);
const person = (x, y, s, col, up) => {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = "round";
  c.beginPath(); c.arc(0, -9, 2.7, 0, 6.3); c.fill();
  c.beginPath(); c.moveTo(-3.4, 0); c.lineTo(-3.4, -3); c.quadraticCurveTo(-3.4, -6, 0, -6);
  c.quadraticCurveTo(3.4, -6, 3.4, -3); c.lineTo(3.4, 0); c.closePath(); c.fill();
  if (up) { c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2.5, -4); c.lineTo(-5.5, -12); c.moveTo(2.5, -4); c.lineTo(5.5, -12); c.stroke(); }
  c.restore();
};
const dim = ["#8C4A70", "#7A3B5E", "#9A5A7E"];
for (let r = 0; r < 3; r += 1) for (let i = 0; i < 20; i += 1) {
  const k = r * 20 + i, lit = ((k * 37) % 100) < 34;
  person(14 + i * 23.5 + (r % 2 ? 11 : 0), 140 - (2 - r) * 24 - (lit ? 6 : 0), 1.7 + r * 0.25, lit ? "#BEF264" : dim[k % 3], lit);
}
</script>`;

async function main() {
  const font = fs.readFileSync(path.join(ROOT, "public/fonts/nunito-latin-v1.woff2")).toString("base64");
  const qr = renderToStaticMarkup(
    createElement(QRCodeSVG, { value: URL_IN_QR, level: "Q", marginSize: 4, size: 220, bgColor: "#FFFFFF", fgColor: "#000000" }),
  );
  fs.mkdirSync(OUT, { recursive: true });
  const png = path.join(OUT, "ask-bar-card.png");
  const browser = await chromium.launch();
  try {
    // 3.125 × 480 = 1500 px wide: 300 dpi at 5 in.
    const tab = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 3.125 });
    await tab.setContent(page(font, qr));
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: png });
    await tab.pdf({ path: path.join(OUT, "ask-bar-card.pdf"), width: "5in", height: "7in", printBackground: true });
  } finally {
    await browser.close();
  }
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const read = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  if (read?.data !== URL_IN_QR) throw new Error(`The card's QR reads ${read?.data ?? "nothing"}`);
  console.log(`ask-bar-card.png ${info.width}×${info.height} and ask-bar-card.pdf; QR reads ${read.data}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
