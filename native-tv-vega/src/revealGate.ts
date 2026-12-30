// When the logo reveal's cover goes up, and when it must come down (docs/tv-logo-reveal-plan.md L1, L6, L7). The same
// rules as the Fire OS app's RevealGate.kt. No React Native imports: tests/tv-vega-reveal.test.ts runs this file.
// Two differences, both because of Vega: there is no "renderer gone" (it ends the app), and a press is one event.

import { REVEAL_MAX_MS, REVEAL_PAGE_GRACE_MS } from "./revealTimeline";

/** down: gone. parked: plain navy while the app is off screen. up: playing or waiting. lifting: fading away. */
export type RevealPhase = "down" | "parked" | "up" | "lifting";
/** What to do with a remote button while the cover is, or just was, up. */
export type RevealPress = "pass" | "swallow" | "end-reveal" | "leave-app";

/**
 * The cover can never trap a TV. Once up, it lifts at whichever comes first: the reveal has played and the page is
 * ready; it has played and the page finished loading REVEAL_PAGE_GRACE_MS ago; it has played and "Can't connect." is
 * waiting; a button was pressed over a ready page; or REVEAL_MAX_MS after it went up.
 *
 * All times are one clock's ms. The shell asks `liftAtMs` after every event and calls `lift` then.
 */
export class RevealGate {
  phase: RevealPhase = "down";
  isOffline = false;
  private wentUpAt = 0;
  private playedAt: number | null = null;
  private liftNow = false;
  /** Facts about the page on screen; they outlive the cover, so a short trip to Home keeps "ready". */
  private isPageReady = false;
  private pageFinishedAt: number | null = null;

  /** The app appeared (L1). */
  appear(nowMs: number): void {
    this.phase = "up";
    this.wentUpAt = nowMs;
    this.playedAt = null;
    this.liftNow = false;
  }

  /** The app left the screen. */
  park(): void {
    this.phase = "parked";
  }

  /** The first movement, and how long the reveal lasts (0: its pictures are unusable, so don't wait for it). */
  started(nowMs: number, lastsMs: number): void {
    if (this.phase === "up") this.playedAt = nowMs + lastsMs;
  }

  /** A new page is on its way: whatever the previous one said no longer counts. */
  pageLoading(): void {
    this.isPageReady = false;
    this.pageFinishedAt = null;
  }

  pageFinished(nowMs: number): void {
    this.pageFinishedAt = nowMs;
  }

  pageReady(): void {
    this.isPageReady = true;
  }

  /** "Can't connect." is wanted, or no longer. */
  offline(wanted: boolean): void {
    this.isOffline = wanted;
  }

  /** When the cover should lift, as things stand; null while there's nothing to lift. A past time means now. */
  liftAtMs(): number | null {
    if (this.phase !== "up") return null;
    if (this.liftNow) return this.wentUpAt;
    const cap = this.wentUpAt + REVEAL_MAX_MS;
    if (this.playedAt === null) return cap;
    if (this.isPageReady || this.isOffline) return Math.min(cap, this.playedAt);
    if (this.pageFinishedAt === null) return cap;
    return Math.min(cap, Math.max(this.playedAt, this.pageFinishedAt + REVEAL_PAGE_GRACE_MS));
  }

  /** True once, when it's time: start the fade, then call `gone`. */
  lift(nowMs: number): boolean {
    const at = this.liftAtMs();
    if (at === null || nowMs < at) return false;
    this.phase = "lifting";
    return true;
  }

  gone(): void {
    if (this.phase === "lifting") this.phase = "down";
  }

  /**
   * Over a ready page any press ends the reveal and does nothing else. Before that, Back leaves the app and every other
   * button does nothing.
   */
  press(isBack: boolean): RevealPress {
    if (this.phase === "down") return "pass";
    if (this.phase !== "up") return "swallow";
    if (this.isPageReady && !this.isOffline) {
      this.liftNow = true;
      return "end-reveal";
    }
    return isBack ? "leave-app" : "swallow";
  }
}
