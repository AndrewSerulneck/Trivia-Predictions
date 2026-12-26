// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ComponentProps } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DRAWER_EXIT_MS } from "@/components/owner/sheet/sheetMotion";
import { OWNER_MENU_HINT_KEY, resetMenuHintDecision } from "@/lib/ownerMenuHint";
import { SHEET_DEPTH_KEY } from "@/lib/ownerSheetParams";

// Code-review fixes (docs/partner-dashboard-app-redesign-plan.md, final review):
// the ☰ hint is only spent where the logo is shown, a menu link closes the
// drawer BEFORE navigating (so its scroll lock is released on this page), and
// Menu → Partner Manual leaves focus in the manual. createElement, not JSX
// (*.test.ts glob).

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/owner/dashboard",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/lib/auth", () => ({ signOut: vi.fn() }));
vi.mock("@/lib/authFastPath", () => ({ hardClearAuthAndCache: vi.fn() }));

const { OwnerAppBar } = await import("@/components/owner/OwnerAppBar");

// `children` is required, but lint wants it passed positionally (react/no-children-prop).
type BarProps = ComponentProps<typeof OwnerAppBar>;
const bar = (props: Partial<BarProps>, title: string) => createElement(OwnerAppBar, props as BarProps, title);

const drawer = () => screen.queryByRole("dialog", { name: "Menu" });
const bell = (container: HTMLElement) => container.querySelector<HTMLButtonElement>("[data-alerts-bell]");

describe("OwnerAppBar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    resetMenuHintDecision();
    push.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.removeAttribute("style");
    document.body.className = "";
  });

  it("a sub-page with its own Back never spends the first-visit ☰ hint", () => {
    render(bar({ leading: createElement("span", null, "Back") }, "Billing"));
    expect(window.localStorage.getItem(OWNER_MENU_HINT_KEY)).toBeNull();
    cleanup();

    const { container } = render(bar({}, "Dashboard"));
    expect(container.querySelector("[data-menu-hint-pulse]")).not.toBeNull();
    expect(window.localStorage.getItem(OWNER_MENU_HINT_KEY)).toBe("1");
  });

  it("a menu link closes the drawer first, then navigates", () => {
    render(bar({}, "Dashboard"));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(drawer()).not.toBeNull();

    fireEvent.click(screen.getByRole("link", { name: /Billing/ }));
    expect(push).not.toHaveBeenCalled();
    expect(drawer()?.className).toContain("animate-tp-drawer-out");

    act(() => {
      vi.advanceTimersByTime(DRAWER_EXIT_MS);
    });
    expect(drawer()).toBeNull();
    expect(document.body.classList.contains("tp-popup-open")).toBe(false);
    expect(push).toHaveBeenCalledWith("/owner/billing");
  });

  it("Menu → Partner Manual: the drawer's exit leaves focus in the manual", () => {
    render(bar({}, "Dashboard"));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Partner Manual/ }));
    const manual = screen.getByRole("dialog", { name: /Partner Manual/ });
    expect(manual.contains(document.activeElement)).toBe(true);

    act(() => {
      vi.advanceTimersByTime(DRAWER_EXIT_MS);
    });
    expect(drawer()).toBeNull();
    expect(manual.contains(document.activeElement)).toBe(true);
  });

  it("Order Join Merch closes the drawer first, then pushes ?sheet=store with a sheet depth (no router.push)", () => {
    window.history.replaceState(null, "", "/owner/dashboard?venueId=v1");
    render(bar({}, "Dashboard"));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const row = within(drawer() as HTMLElement).getByRole("button", { name: /Order Join Merch/ });
    expect(row.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(row);
    expect(window.location.search).toBe("?venueId=v1");
    expect(drawer()?.className).toContain("animate-tp-drawer-out");

    act(() => {
      vi.advanceTimersByTime(DRAWER_EXIT_MS);
    });
    expect(drawer()).toBeNull();
    expect(document.body.classList.contains("tp-popup-open")).toBe(false);
    expect(window.location.pathname).toBe("/owner/dashboard");
    expect(window.location.search).toBe("?venueId=v1&sheet=store");
    expect((window.history.state as Record<string, unknown>)[SHEET_DEPTH_KEY]).toBe(1);
    expect(push).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/");
  });

  it("reopening the menu mid-exit abandons the pending store open", () => {
    window.history.replaceState(null, "", "/owner/dashboard");
    render(bar({}, "Dashboard"));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(within(drawer() as HTMLElement).getByRole("button", { name: /Order Join Merch/ }));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    act(() => {
      vi.advanceTimersByTime(DRAWER_EXIT_MS);
    });
    expect(window.location.search).toBe("");
    window.history.replaceState(null, "", "/");
  });

  it("off the dashboard, a sheet row does nothing — never a navigation to a sheet URL (join-merch Phase 4.1, F5)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    window.history.replaceState(null, "", "/owner/somewhere");
    const before = window.history.length;
    render(bar({}, "Elsewhere"));
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(within(drawer() as HTMLElement).getByRole("button", { name: /Order Join Merch/ }));
    act(() => {
      vi.advanceTimersByTime(DRAWER_EXIT_MS);
    });
    expect(push).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/owner/somewhere");
    expect(window.location.search).toBe("");
    expect(window.history.length).toBe(before);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    window.history.replaceState(null, "", "/");
  });

  it("the Alerts bell pushes ?sheet=alerts in place, takes focus, and has dialog semantics", () => {
    window.history.replaceState(null, "", "/owner/dashboard?venueId=v1");
    const { container } = render(bar({ unreadAlerts: 3 }, "Dashboard"));
    const button = bell(container);
    expect(button?.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button?.getAttribute("aria-expanded")).toBe("false");
    expect(button?.getAttribute("aria-label")).toBe("Alerts, 3 new");
    expect(button?.textContent).toBe("3");
    expect(screen.queryByText("Shop")).toBeNull();

    fireEvent.click(button as HTMLButtonElement);
    expect(drawer()).toBeNull(); // no drawer round trip
    expect(window.location.search).toBe("?venueId=v1&sheet=alerts");
    expect((window.history.state as Record<string, unknown>)[SHEET_DEPTH_KEY]).toBe(1);
    expect(push).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    window.history.replaceState(null, "", "/");
  });

  it("the bell's badge stops at 9+, and none means no badge", () => {
    const { container } = render(bar({ unreadAlerts: 100 }, "Dashboard"));
    expect(bell(container)?.textContent).toBe("9+");
    expect(bell(container)?.getAttribute("aria-label")).toBe("Alerts, 9+ new");
    cleanup();

    const none = render(bar({}, "Dashboard")).container;
    expect(bell(none)?.textContent).toBe("");
    expect(bell(none)?.getAttribute("aria-label")).toBe("Alerts");
  });

  it("the bell shows aria-expanded while the Alerts sheet is in the URL", () => {
    window.history.replaceState(null, "", "/owner/dashboard?sheet=alerts");
    const { container } = render(bar({}, "Dashboard"));
    expect(bell(container)?.getAttribute("aria-expanded")).toBe("true");
    window.history.replaceState(null, "", "/");
  });

  it("sub-pages (with `leading`) get no bell, just the centring spacer", () => {
    const { container } = render(bar({ leading: createElement("span", null, "Back") }, "Billing"));
    expect(bell(container)).toBeNull();
    expect(container.querySelector("span.h-10.w-10.shrink-0[aria-hidden='true']")).not.toBeNull();
  });
});
