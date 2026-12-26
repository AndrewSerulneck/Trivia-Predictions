// The small "Get the app?" page behind hightopchallenge.com/app (docs/native-app-store-plan.md
// Phase 9g). Pure: returns small HTML with a local Nunito stylesheet (no player runtime, no scripts
// except the iPad check). Both choices are plain links, so it works without JavaScript.

import { JOIN_QR_URL } from "@/lib/joinQr";

export type AppAskDevice = "ios" | "android" | "ipad-maybe";

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SITE_FALLBACK = "/info#app";

const page = ({ title, styles, body }: { title: string; styles: string; body: string }): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#020617">
<title>${title}</title>
<link rel="stylesheet" href="/fonts/nunito-v1.css">
<style>
html,body{margin:0;background:#020617;color:#f8fafc;font-family:var(--ht-font-body)}
main{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px 16px;text-align:center;box-sizing:border-box}
img{width:96px;height:96px}
p{margin:0;font-size:20px;line-height:1.3;max-width:20em}
a{display:block;box-sizing:border-box;width:100%;max-width:320px;border-radius:12px;font-size:17px;font-weight:700;text-decoration:none;padding:14px 16px}
.get{background:#38bdf8;color:#020617}
${styles}
</style></head><body><main>
<img src="/brand/web/htc-logo-96.webp" width="96" height="96" alt="Hightop Challenge">
${body}</body></html>`;

/** A touch screen keeps the page (an iPad sends a Mac's User-Agent); a real Mac goes on to `target`. */
const macScript = (target: string): string =>
  `<script>if(!(navigator.maxTouchPoints>1))location.replace(${JSON.stringify(target).replace(/</g, "\\u003c")});</script>`;

export const buildAppAskPage = (device: AppAskDevice, storeUrl: string): string => {
  const maybeIpad = device === "ipad-maybe";
  const store = escapeHtml(storeUrl);
  const primary = maybeIpad ? "Get the iPad app" : "Get the app";
  const secondary = maybeIpad
    ? `<a class="skip" href="${SITE_FALLBACK}">Continue to the website</a>`
    : `<a class="skip" href="${escapeHtml(JOIN_QR_URL)}">No thanks, play in the browser</a>`;
  return page({
    title: "Get the Hightop Challenge app",
    styles: ".skip{color:#cbd5e1;font-weight:500;font-size:15px}",
    body: `<p>Hightop Challenge is better in the app</p>
<a class="get" href="${store}">${primary}</a>
${secondary}
</main>${maybeIpad ? macScript(SITE_FALLBACK) : ""}`,
  });
};

/**
 * The page a TV's "Scan to pick" code opens on a phone without the app (docs/tv-pickem-channel-plan.md P4): the bar, the
 * game, "Get the app", then "Play now". Served by app/go/[game]/route.ts; the links are its own, so the press is counted.
 */
export const buildGameScanPage = ({ device, game, venueName, appHref, playHref, macHref }: {
  device: AppAskDevice;
  game: string;
  venueName: string | null;
  appHref: string;
  playHref: string;
  /** Where a real Mac goes instead: straight to the game. */
  macHref: string;
}): string =>
  page({
    title: `${escapeHtml(game)} | Hightop Challenge`,
    styles: `.where{color:#94a3b8;font-size:17px;font-weight:700}
h1{margin:0 0 8px;font-size:32px;font-weight:900;line-height:1.15}
.where+h1{margin-top:-12px}
.get,.play{font-weight:900}
.play{color:#cbd5e1;border:1px solid rgba(148,163,184,.3)}`,
    body: `${venueName ? `<p class="where">${escapeHtml(venueName)}</p>\n` : ""}<h1>${escapeHtml(game)}</h1>
<a class="get" href="${escapeHtml(appHref)}">Get the app</a>
<a class="play" href="${escapeHtml(playHref)}">Play now</a>
</main>${device === "ipad-maybe" ? macScript(macHref) : ""}`,
  });
