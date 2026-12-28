// @vitest-environment jsdom
import { createElement, forwardRef } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeofenceEditor } from "@/components/admin/GeofenceEditor";
import { AddressStep } from "@/components/signup/steps/AddressStep";
import type { GeofenceEditorValue } from "@/lib/geofenceEditor";
import { NO_ANSWER_MS } from "@/lib/positionRequest";
import { BLANK_SIGNUP_DRAFT, type SignupDraft } from "@/lib/selfServeSignup";

/**
 * A location that arrives late counts only while the pin is still where it was at the tap
 * (docs/instagram-growth-plan.md, D-CR.1, F26).
 */

vi.mock("@/components/admin/VenueMapPicker", () => ({
  VenueMapPicker: forwardRef<unknown, { onChange: (lat: number, lng: number) => void }>(function MapStub(props, _ref) {
    return createElement("button", { type: "button", onClick: () => props.onChange(40, -75) }, "Drag pin");
  }),
}));

const PHONE = { coords: { latitude: 39.5, longitude: -104.5, accuracy: 8 } } as GeolocationPosition;
let answer: PositionCallback | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  answer = null;
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: (ok: PositionCallback) => { answer = ok; } },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "geolocation");
});

const askAndWait = () => {
  fireEvent.click(screen.getByRole("button", { name: /Use my current location/ }));
  act(() => { vi.advanceTimersByTime(NO_ANSWER_MS); });
  expect(screen.getByText(/Couldn't get a fix/)).not.toBeNull();
};
const answerNow = () => act(() => { answer?.(PHONE); });

describe("the address step", () => {
  const props = { onPinSource: vi.fn(), onEnter: vi.fn() };
  const typed: SignupDraft = { ...BLANK_SIGNUP_DRAFT, street: "12 Main St" };
  const openStep = (onPatch: (patch: Partial<SignupDraft>) => void) => {
    const view = render(createElement(AddressStep, { ...props, draft: typed, onPatch }));
    fireEvent.click(screen.getByRole("button", { name: /Enter it by hand/ }));
    return view;
  };
  beforeEach(() => { props.onPinSource.mockClear(); });

  it("drops the answer once the step is closed", () => {
    const onPatch = vi.fn();
    const view = openStep(onPatch);
    askAndWait();
    view.unmount();
    answerNow();
    expect(onPatch).not.toHaveBeenCalled();
    expect(props.onPinSource).not.toHaveBeenCalled();
  });

  it("keeps an address picked in the meantime", () => {
    const onPatch = vi.fn();
    const view = openStep(onPatch);
    askAndWait();
    view.rerender(createElement(AddressStep, { ...props, draft: { ...typed, latitude: 41, longitude: -90, placeId: "bar" }, onPatch }));
    answerNow();
    expect(onPatch).not.toHaveBeenCalled();
    expect(props.onPinSource).not.toHaveBeenCalled();
  });

  it("still takes a late answer when nothing has changed", () => {
    const onPatch = vi.fn();
    openStep(onPatch);
    askAndWait();
    answerNow();
    expect(onPatch).toHaveBeenCalledWith({ latitude: 39.5, longitude: -104.5, placeId: "" });
    expect(props.onPinSource).toHaveBeenCalledWith("gps");
    expect(screen.queryByText(/Couldn't get a fix/)).toBeNull();
  });
});

describe("the map editor", () => {
  let value: GeofenceEditorValue;
  let view: ReturnType<typeof render>;
  const changes = vi.fn();
  const editor = () =>
    createElement(GeofenceEditor, {
      latitude: value.lat,
      longitude: value.lng,
      radius: value.radius,
      source: value.source,
      onChange: (next: GeofenceEditorValue) => { changes(next); setForm(next); },
    });
  const setForm = (next: GeofenceEditorValue) => {
    value = next;
    view.rerender(editor());
  };
  beforeEach(() => {
    changes.mockClear();
    value = { lat: 41, lng: -90, radius: 150, source: "lookup" };
    view = render(editor());
  });

  it("keeps a pin dragged in the meantime", () => {
    askAndWait();
    fireEvent.click(screen.getByRole("button", { name: "Drag pin" }));
    answerNow();
    expect(value).toEqual({ lat: 40, lng: -75, radius: 150, source: "map" });
    expect(screen.queryByText("Getting a fix…")).toBeNull();
  });

  it("keeps a pin dragged before the wait is up, and lets them ask again", () => {
    fireEvent.click(screen.getByRole("button", { name: /Use my current location/ }));
    fireEvent.click(screen.getByRole("button", { name: "Drag pin" }));
    answerNow();
    expect(value).toMatchObject({ lat: 40, lng: -75, source: "map" });
    fireEvent.click(screen.getByRole("button", { name: /Use my current location/ }));
    answerNow();
    expect(value).toMatchObject({ lat: 39.5, lng: -104.5, source: "gps" });
  });

  it("keeps an address the form set in the meantime", () => {
    askAndWait();
    act(() => setForm({ lat: 42, lng: -91, radius: 150, source: "lookup" }));
    answerNow();
    expect(value).toEqual({ lat: 42, lng: -91, radius: 150, source: "lookup" });
  });

  it("keeps a circle resized in the meantime, and still moves the pin", () => {
    askAndWait();
    fireEvent.keyDown(screen.getByRole("slider", { name: "Geofence radius" }), { key: "ArrowRight" });
    expect(value.radius).toBe(175);
    answerNow();
    expect(value).toEqual({ lat: 39.5, lng: -104.5, radius: 175, source: "gps" });
  });

  it("drops the answer once the editor is closed", () => {
    askAndWait();
    view.unmount();
    answerNow();
    expect(changes).not.toHaveBeenCalled();
  });

  it("still takes a late answer when nothing has changed", () => {
    askAndWait();
    answerNow();
    expect(value).toEqual({ lat: 39.5, lng: -104.5, radius: 150, source: "gps" });
    expect(screen.queryByText(/Couldn't get a fix/)).toBeNull();
  });
});
