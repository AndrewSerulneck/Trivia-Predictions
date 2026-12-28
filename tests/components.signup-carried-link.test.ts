// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://hightop.test/"}
import { createElement, type ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OpenInBrowser } from "@/components/owner/OpenInBrowser";
import { SignupWizard } from "@/components/signup/SignupWizard";
import { signupHandoffPath } from "@/components/signup/signupDraft";
import { BLANK_SIGNUP_DRAFT, type SignupDraft } from "@/lib/selfServeSignup";

/** A link carried over from Instagram works in a tab already on sign-up (docs/instagram-growth-plan.md, D-CR.1, F27, F32). */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock("@/components/signup/SignupShell", () => ({
  SignupShell: (props: { stepKey: string; onNext?: () => void; footerHint?: string; children: ReactNode }) =>
    createElement(
      "div",
      null,
      createElement("span", { "data-testid": "step" }, props.stepKey),
      createElement("span", { "data-testid": "hint" }, props.footerHint ?? ""),
      createElement("button", { type: "button", onClick: props.onNext }, "Next"),
      props.children
    ),
}));
vi.mock("@/components/signup/steps/AddressStep", () => ({ AddressStep: () => null }));
vi.mock("@/components/signup/steps/GeofenceStep", () => ({
  GeofenceStep: (props: { source: string }) => createElement("span", { "data-testid": "pin" }, props.source),
}));

const CARRIED: SignupDraft = {
  ...BLANK_SIGNUP_DRAFT,
  businessType: "bar_restaurant",
  name: "Zoë",
  email: "zoe@example.com",
  venueName: "Zoë’s Café",
  street: "12 Main St",
  city: "Denver",
  state: "CO",
  zipCode: "80202",
  latitude: 39.7,
  longitude: -104.9,
};

/** What pasting a link that differs only after the "#" does. */
const paste = async (path: string) => {
  await act(async () => {
    window.history.replaceState(null, "", path);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
};
const step = () => screen.getByTestId("step").textContent;
const next = async () => { await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Next" })); }); };
const emailBox = () => screen.getByLabelText("Email address") as HTMLInputElement;

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/owner/signup?ref=instagram");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a carried link in a tab already on sign-up", () => {
  it("brings the answers in, opens the email step and cleans the address", async () => {
    render(createElement(SignupWizard));
    expect(step()).toBe("business");
    await next();
    expect(screen.getByTestId("hint").textContent).not.toBe("");
    await paste(signupHandoffPath(CARRIED, "instagram"));
    expect(step()).toBe("email");
    expect(emailBox().value).toBe("zoe@example.com");
    expect(screen.getByTestId("hint").textContent).toBe("");
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?ref=instagram");
    expect(JSON.parse(window.sessionStorage.getItem("hc_signup_draft") ?? "{}")).toMatchObject({ venueName: "Zoë’s Café" });
  });

  it("changes nothing for any other hash, or a broken link", async () => {
    render(createElement(SignupWizard));
    await paste("/owner/signup?ref=instagram#other");
    expect(step()).toBe("business");
    expect(window.location.hash).toBe("#other");
    await paste("/owner/signup?ref=instagram#d=%%%");
    expect(step()).toBe("business");
    expect(window.location.hash).toBe("");
  });

  it("ignores an email check that was for the earlier answers", async () => {
    let finish: (value: unknown) => void = () => undefined;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => { finish = resolve; })));
    window.history.replaceState(null, "", signupHandoffPath({ ...CARRIED, email: "old@example.com" }, "instagram"));
    render(createElement(SignupWizard));
    await next();
    await paste(signupHandoffPath(CARRIED, "instagram"));
    await act(async () => { finish({ ok: true, status: 200, json: async () => ({ ok: true, available: true }) }); });
    expect(step()).toBe("email");
    expect(emailBox().value).toBe("zoe@example.com");
  });

  it("leaves a sign-up that is being sent alone, and still cleans the address", async () => {
    vi.stubGlobal("fetch", vi.fn((url: string) =>
      url.includes("email-available")
        ? Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, available: true }) })
        : new Promise(() => undefined)));
    window.history.replaceState(null, "", signupHandoffPath(CARRIED, "instagram"));
    render(createElement(SignupWizard));
    await next();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    await next();
    await next();
    expect(screen.getByTestId("pin").textContent).toBe("existing");
    await next();
    expect(step()).toBe("review");
    await next();
    await paste(signupHandoffPath({ ...CARRIED, email: "other@example.com" }, "instagram"));
    expect(step()).toBe("review");
    expect(window.location.hash).toBe("");
  });

  it("stops listening when the page closes", async () => {
    const view = render(createElement(SignupWizard));
    view.unmount();
    await paste(signupHandoffPath(CARRIED, "instagram"));
    expect(window.location.hash).not.toBe("");
  });
});

describe("Copy link instead", () => {
  it("says Copied only for the link that was copied", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 389.0.0.35.71 (iPhone15,2)");
    Object.defineProperty(window.navigator, "clipboard", { configurable: true, value: { writeText: vi.fn(async () => undefined) } });
    const view = render(createElement(OpenInBrowser, { path: "/owner/signup#d=one" }));
    const link = screen.getByRole("link", { name: "Open in browser" });
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy link instead" })); });
    expect(screen.getByRole("button", { name: /^Copied/ })).not.toBeNull();
    view.rerender(createElement(OpenInBrowser, { path: "/owner/signup#d=two" }));
    expect(screen.getByRole("button", { name: "Copy link instead" })).not.toBeNull();
  });
});
