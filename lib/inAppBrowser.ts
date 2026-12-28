// The browsers inside Instagram, Threads and Facebook (docs/instagram-growth-plan.md, Phase D1).
//
// A link tapped in a DM opens in the app's own web view, not Safari or Chrome. It can refuse location without asking, it
// usually shows no Apple Pay or Google Pay, and it shares no sign-in with the phone's browser. This file is the only
// place that recognises one and the only place that builds the link out of it.
//
// None of these links is documented by Meta or Apple, and they have stopped working before (sources: the D1 handoff).
// So nothing may depend on one: every screen that offers it still works without it, and "Copy link" is the way back.
// They only work from a REAL TAP on an <a href>. Never open one from code: Instagram drops it silently.
//
// Pure: no React, no `server-only`.

export type InAppBrowser = "instagram" | "threads" | "facebook";

export const inAppBrowserOf = (userAgent: string | null | undefined): InAppBrowser | null => {
  const ua = userAgent ?? "";
  // Threads first: its user agent can also carry Instagram's name.
  if (/\bBarcelona\b/.test(ua)) return "threads";
  if (/\bInstagram\b/.test(ua)) return "instagram";
  if (/\bFB(?:AN|AV|_IAB)\b/.test(ua)) return "facebook";
  return null;
};

/** The href that opens `url` (absolute, https) in the phone's own browser. Null when we know no way: offer "Copy link". */
export const openInBrowserHref = (url: string, userAgent: string | null | undefined): string | null => {
  const app = inAppBrowserOf(userAgent);
  if (!app || !url.startsWith("https://")) return null;
  const bare = url.slice("https://".length);
  if (/Android/i.test(userAgent ?? "")) {
    // Android reads the intent from the LAST "#", so a "#…" of our own in the address survives.
    return `intent://${bare}#Intent;scheme=https;action=android.intent.action.VIEW;package=com.android.chrome;end`;
  }
  if (app === "instagram") return `instagram://extbrowser/?url=${encodeURIComponent(url)}`;
  if (app === "threads") return `barcelona://extbrowser/?url=${encodeURIComponent(url)}`;
  return `x-safari-https://${bare}`;
};
