// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";

// docs/crowd-sourced-tv-display-plan.md CR1.2 (F2): "Game sounds" shows only where Crowd Sourced is on, since nothing
// else on the TV makes a sound. createElement, not JSX (*.test.ts glob).

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/owner/OwnerShell", () => ({ OwnerShell: ({ children }: { children: ReactNode }) => children }));

const { default: OwnerDisplayPage } = await import("@/app/owner/display/page");

const venues = [{ id: "venue-1", name: "The Pour House", displayCode: "7K3M", screenSound: false }];

const open = async () => {
  render(createElement(OwnerDisplayPage));
  await screen.findByText("Display URL");
};

describe("Venue Display: Game sounds", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, venues }), { status: 200 })));
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("is absent while Crowd Sourced is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    await open();
    expect(screen.queryByRole("switch", { name: "Game sounds" })).toBeNull();
  });

  it("shows once Crowd Sourced is on", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
    await open();
    expect(screen.getByRole("switch", { name: "Game sounds" }).getAttribute("aria-checked")).toBe("false");
  });
});
