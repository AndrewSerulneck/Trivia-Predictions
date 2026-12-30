// Builds the private test page into public/face-test: node scripts/face-filters/test-page/build.mjs. Preview branch only.
import { copyFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

const HERE = "scripts/face-filters/test-page", OUT = "public/face-test";
await mkdir(OUT, { recursive: true });
await Promise.all([
  build({ entryPoints: [`${HERE}/page.ts`], outfile: `${OUT}/page.js`, bundle: true, minify: true, format: "iife", target: "es2022", define: { "process.env": "{}" }, alias: { "@": process.cwd() } }),
  copyFile(`${HERE}/index.html`, `${OUT}/index.html`),
]);
