"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
};

// All routes that should fill the full viewport with zero AppShell padding.
const FULLSCREEN_PATHS = [
  "/trivia",
  "/category-blitz",
  "/crowd-sourced",
  "/snatchphrase",
  // The public survey page (docs/crowd-sourced-plan.md S3): its own full-screen frame.
  "/ask",
  "/bingo",
  "/pickem",
  "/fantasy",
  "/predictions",
  "/venue/",
  // Hightop Challenge TV app (Connect screen, Try demo): a fixed full-screen TV canvas.
  "/tv-app",
  "/active-games",
  "/pending-challenges",
  "/info",
  "/coming-soon",
  // Partner self-serve signup wizard — a full-bleed takeover that owns its own
  // height (`--tp-vh`), safe areas and sticky footer. It must not inherit the
  // 720px clamp, the `pb-24` or the decorative blobs.
  // docs/partner-self-serve-signup-plan.md Phase 3. Rename the route and this
  // entry moves with it.
  "/owner/signup",
];

// Subset of fullscreen routes that are pure game screens — these need a dark
// background so the underlying page never bleeds through when the soft keyboard
// shrinks the visual viewport. The venue hub is fullscreen but not a game screen;
// it sits on the body's natural background and sets its own surface colors.
const GAME_SCREEN_PATHS = [
  "/trivia",
  "/category-blitz",
  "/bingo",
  "/pickem",
  "/fantasy",
  "/predictions",
  "/active-games",
  "/pending-challenges",
];

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");
  const isFullscreen = !isAdmin && FULLSCREEN_PATHS.some((p) => pathname?.startsWith(p));
  const isGameScreen = !isAdmin && GAME_SCREEN_PATHS.some((p) => pathname?.startsWith(p));
  const showShellDecor = !isAdmin && !isFullscreen;
  // Only Category Blitz needs the hard 100svh clamp: its gameplay renders
  // through a body-level fixed portal (CategoryBlitzPlayShell) that manages
  // its own scroll/keyboard behavior independently of this shell. The other
  // GAME_SCREEN_PATHS routes (trivia, bingo, pickem, fantasy, predictions,
  // active-games, pending-challenges) render normal scrolling pages through
  // PageShell/GameLandingExperience without lockViewport, so clamping their
  // main to a fixed height with overflow:hidden traps their bottom content
  // (e.g. tutorial next/back buttons) below the visible viewport with no way
  // to scroll to it — see docs/mobile-game-screen-blackout-plan.md. Do not
  // widen this clamp back to all GAME_SCREEN_PATHS without giving each of
  // those routes its own locked-viewport frame first.
  const isCategoryBlitzRoute = !isAdmin && Boolean(pathname?.startsWith("/category-blitz"));
  const mainClassName = isAdmin
    ? "h-full min-h-0"
    : isCategoryBlitzRoute
    ? "h-full min-h-0 overflow-hidden p-0"
    : isGameScreen
    ? "flex-1 pb-24"
    : isFullscreen
    ? "min-h-0 p-0"
    : "flex-1 pb-24";

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const html = document.documentElement;
    const body = document.body;
    if (isAdmin) {
      html.classList.add("tp-admin-theme");
      body.classList.add("tp-admin-theme");
    } else {
      html.classList.remove("tp-admin-theme");
      body.classList.remove("tp-admin-theme");
    }

    return () => {
      html.classList.remove("tp-admin-theme");
      body.classList.remove("tp-admin-theme");
    };
  }, [isAdmin]);

  return (
    <div
      className={`tp-app-shell relative w-full ${
        isAdmin
          ? "fixed inset-0 h-screen w-screen max-w-full p-0 m-0 gap-0 overflow-hidden"
          : isCategoryBlitzRoute
          ? "h-[100svh] min-h-[100svh] max-h-[100svh] overflow-hidden bg-slate-950"
          : isGameScreen
          ? "bg-ht-canvas"
          : isFullscreen
          ? ""
          : "tp-app-shell-safe-area mx-auto flex flex-col max-w-[720px] box-border overflow-x-hidden overflow-y-visible"
      }`}
      style={isAdmin || isFullscreen ? undefined : { minHeight: "100lvh" }}
    >
      {showShellDecor ? (
        <>
          <div className="pointer-events-none absolute -top-20 right-0 h-52 w-52 rounded-full bg-cyan-500/8 blur-3xl" />
          <div className="pointer-events-none absolute top-24 left-0 h-44 w-44 rounded-full bg-violet-500/6 blur-3xl" />
        </>
      ) : null}

      <Suspense fallback={null}>
        <main className={mainClassName}>{children}</main>
      </Suspense>
    </div>
  );
}
