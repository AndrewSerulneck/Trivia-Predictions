// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The app's lobby scanner on the start screen (docs/crowd-sourced-plan.md D127: no typed code; scanning stays).
// createElement, not JSX (*.test.ts glob).

const native = vi.hoisted(() => ({ canScan: true }));
const scan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/useIsNativeApp", () => ({ useHasNativeCapability: () => native.canScan }));
vi.mock("@/lib/nativeQrScan", () => ({ scanLobbyQr: scan, NOT_A_HIGHTOP_CODE_MESSAGE: "Not a Hightop code." }));
vi.mock("@/lib/storage", () => ({ getVenueId: () => "venue-a" }));

const { ScanLobbyRow } = await import("@/components/crowd-sourced/ScanLobbyRow");

const draw = () => {
  const onCode = vi.fn();
  render(createElement("ul", null, createElement(ScanLobbyRow, { className: "", onCode })));
  return onCode;
};

const tapScan = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Scan QR code" }));
  });
};

afterEach(() => {
  cleanup();
  scan.mockReset();
  native.canScan = true;
});

describe("Scan QR code on the start screen", () => {
  it("is app only", () => {
    native.canScan = false;
    draw();
    expect(screen.queryByRole("button", { name: "Scan QR code" })).toBeNull();
  });

  it("a lobby QR at this bar goes to picking a side, with no message", async () => {
    scan.mockResolvedValue({ status: "scanned", code: "KRVT", venueId: null });
    const onCode = draw();
    await tapScan();
    expect(onCode).toHaveBeenCalledWith("KRVT");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says so when it isn't one of ours", async () => {
    scan.mockResolvedValue({ status: "invalid" });
    const onCode = draw();
    await tapScan();
    expect(onCode).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("Not a Hightop code.");
  });
});
