import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VENUE_HUB_TILE_SUBTITLE_BY_KEY } from "@/components/venue/venueHubShared";
import { TvGameWaiting } from "@/components/venue-screen/TvGameWaiting";
import { APP_DOWNLOAD_DISPLAY_URL } from "@/lib/appDownloadLink";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import type { VenueScreenState } from "@/lib/venueScreen";

// docs/tv-remote-control-plan.md D18 (mockup frames 7A / 7B): a TV set to Category Blitz or Snatchphrase with nobody
// playing shows the game's name and the three steps, with the step-1 QR as the only QR.
type WaitingState = Extract<VenueScreenState, { mode: "waiting" }>;

const makeState = (game: WaitingState["waiting"]["game"]): WaitingState => ({
  ok: true,
  mode: "waiting",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: null,
  waiting: { game },
  updatedAt: 0,
});

const render = (game: WaitingState["waiting"]["game"]) =>
  renderToStaticMarkup(React.createElement(TvGameWaiting, { state: makeState(game), accent: "#f0abfc" }));

describe("TvGameWaiting", () => {
  it.each([
    ["category-blitz", "Category Blitz"],
    ["snatchphrase", SNATCHPHRASE_NAME],
  ] as const)("%s: the name, then get the app / sign in / tap the game", (game, name) => {
    const html = render(game);
    expect(html).toContain(`data-testid="waiting-title"`);
    expect(html).toContain(`>${name}</p>`);
    expect(html).toContain("Get the app");
    expect(html).toContain("Sign in");
    expect(html).toContain(`Tap ${name}`);
    expect(html).toContain(VENUE_HUB_TILE_SUBTITLE_BY_KEY[game]);
    // One QR: the step-1 "Get the app" code, with its printed address.
    expect(html.match(/data-testid="app-download-qr"/g)).toHaveLength(1);
    expect(html).toContain(APP_DOWNLOAD_DISPLAY_URL);
  });

  it("has no countdown, polling or storage of its own, and says nothing about the remote", () => {
    const src = readFileSync("components/venue-screen/TvGameWaiting.tsx", "utf8");
    expect(src).not.toMatch(/fetch\(|setInterval|localStorage|\/api\//);
    expect(src).not.toMatch(/\bOK\b|Firestick|"Hightop"/);
  });

  it("is drawn by the display client, without the corner QR or the stage twinkles", () => {
    const client = readFileSync("components/venue-screen/VenueScreenClient.tsx", "utf8");
    expect(client).toContain('{state.mode === "waiting" ? <TvGameWaiting state={state} accent={theme.accent} /> : null}');
    expect(client).not.toMatch(/showsCornerQr =[^;]*"waiting"/);
  });
});
