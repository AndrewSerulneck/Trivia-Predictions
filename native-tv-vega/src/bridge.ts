// `window.HightopTV` on Vega. lib/tvApp.ts reads the venue synchronously, but Vega only has one-way string messages, so
// the bridge is injected before the page runs with the remembered venue already inside, and writes are posted back.
// That gives the page the same three methods as Fire OS, so the website needs no Vega code. It holds a venue id only.

import { isStorableVenueId, TV_BRIDGE_NAME } from "./policy";

export type ShellMessage =
  | { type: "set-venue"; venueId: string }
  | { type: "clear-venue" }
  | { type: "location"; url: string; depth: number };

/** A value the page can't guess, so only the injected script in the top frame can speak to the shell. */
export const createNonce = (): string =>
  Array.from({ length: 4 }, () => Math.floor(Math.random() * 0x100000000).toString(36)).join("");

/**
 * `location` messages exist because Vega's WebView can't be asked for its URL: pushState (Try demo) loads nothing.
 * Iframes get no bridge.
 */
export const bridgeScript = (venueId: string | null, nonce: string): string => `(function () {
  if (window.top !== window || window.${TV_BRIDGE_NAME}) return;
  var venueId = ${JSON.stringify(isStorableVenueId(venueId) ? venueId : null)};
  var nonce = ${JSON.stringify(nonce)};
  var rn = window.ReactNativeWebView;
  var post = rn && rn.postMessage ? rn.postMessage.bind(rn) : function () {};
  var stringify = JSON.stringify;
  var send = function (message) { message.nonce = nonce; post(stringify(message)); };
  window.${TV_BRIDGE_NAME} = {
    getVenueId: function () { return venueId; },
    setVenueId: function (id) { venueId = String(id).trim(); send({ type: "set-venue", venueId: venueId }); },
    clearVenueId: function () { venueId = null; send({ type: "clear-venue" }); }
  };
  var report = function () { send({ type: "location", url: String(location.href), depth: history.length }); };
  ["pushState", "replaceState"].forEach(function (name) {
    var original = history[name];
    history[name] = function () { var result = original.apply(this, arguments); report(); return result; };
  });
  window.addEventListener("popstate", report);
  report();
})();
true;`;

/** Loads `url`, even when it's the page already open. The result is checked like any link (onShouldStartLoad...). */
export const navigateScript = (url: string): string => `location.replace(${JSON.stringify(url)});true;`;

export const parseShellMessage = (data: unknown, nonce: string): ShellMessage | null => {
  if (typeof data !== "string" || data.length > 4_000) return null;
  try {
    const message: unknown = JSON.parse(data);
    if (typeof message !== "object" || message === null) return null;
    const fields = message as Record<string, unknown>;
    if (fields.nonce !== nonce) return null;
    if (fields.type === "set-venue" && isStorableVenueId(fields.venueId)) return { type: "set-venue", venueId: fields.venueId };
    if (fields.type === "clear-venue") return { type: "clear-venue" };
    if (fields.type === "location" && typeof fields.url === "string" && typeof fields.depth === "number") {
      return { type: "location", url: fields.url, depth: fields.depth };
    }
    return null;
  } catch {
    return null;
  }
};
