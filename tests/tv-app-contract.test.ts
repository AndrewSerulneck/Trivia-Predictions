import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as reveal from "@/components/venue-screen/logoRevealTimeline";
import { classifyPage } from "@/lib/domainSplit";
import { isNativeUserAgent } from "@/lib/nativeApp";
import { webOnlyPageFor } from "@/lib/nativeLinkOut";
import { isPlayerRuntimePath, isVenueDisplayPath } from "@/lib/playerRuntimePaths";
import { isPlayerPromotionPath } from "@/lib/appStorePromotion";
import {
  compareTvAppVersions,
  isTvAppUserAgent,
  registerTvRemote,
  TV_APP_UA_TOKEN,
  TV_REMOTE_ANSWER_MARGIN_MS,
  TV_REMOTE_ANSWER_TIMEOUT_MS,
  TV_REMOTE_GLOBAL,
  TV_REMOTE_MIN_VERSION,
  tvAppHasRemoteHooks,
  tvAppVersion,
} from "@/lib/tvApp";
import { TV_DEMO_STEP_MS, TV_DEMO_STEPS } from "@/lib/tvAppDemo";
import { TV_PAIR_POLL_MS, TV_PAIR_TTL_MS } from "@/lib/tvConnectShared";

// Tripwire for docs/fire-tv-app-plan.md Phase 3 (the website side of the Hightop Challenge TV app).
//
//  1. lib/tvApp.ts is the ONLY reader of the TV app's `HightopChallengeTV/` user-agent token and its bridge, and the
//     phone app's reader (lib/nativeApp.ts) never matches it (or proxy.ts would show the TV a "web only" notice).
//  2. /tv-app is public, never bounced across hosts, and a display path (no ads, no player runtime or guards).
//  3. A connection grants a venue id only; the table is server-only; rows are short-lived with no cron.
//  4. Try demo makes no request and shows launch content only (D21), 15 s a screen (D23).
//  5. The Connect screen says "Hightop Challenge" in full, with Option 1 OR Option 2 (D10).

const repoRoot = process.cwd();
const read = (relativePath: string): string => readFileSync(path.resolve(repoRoot, relativePath), "utf8");

const listSourceFiles = (dir: string): string[] =>
  readdirSync(path.resolve(repoRoot, dir)).flatMap((entry) => {
    const rel = path.join(dir, entry);
    if (statSync(path.resolve(repoRoot, rel)).isDirectory()) {
      return entry === "node_modules" || entry.startsWith(".") ? [] : listSourceFiles(rel);
    }
    return /\.(ts|tsx)$/.test(entry) && !/ 2\.(ts|tsx)$/.test(entry) ? [rel] : [];
  });

const TV_UA = "Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7633) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 HightopChallengeTV/1.0.0";
const PHONE_UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 HightopChallengeApp/2.0.1 (android)";

describe("the TV app has one reader and is never the phone app", () => {
  it("only lib/tvApp.ts mentions the TV token, the HightopTV bridge or the HightopTvRemote hooks", () => {
    const offenders = ["app", "components", "lib"]
      .flatMap(listSourceFiles)
      .filter((file) => file !== path.join("lib", "tvApp.ts"))
      .filter((file) => {
        const source = read(file);
        return source.includes("HightopChallengeTV") || /\bHightopTV\b/.test(source) || source.includes("HightopTvRemote");
      });
    expect(offenders).toEqual([]);
  });

  it("reads the TV token and its version", () => {
    expect(TV_APP_UA_TOKEN).toBe("HightopChallengeTV/");
    expect(isTvAppUserAgent(TV_UA)).toBe(true);
    expect(tvAppVersion(TV_UA)).toBe("1.0.0");
    expect(isTvAppUserAgent(PHONE_UA)).toBe(false);
    expect(isTvAppUserAgent(null)).toBe(false);
  });

  it("the phone app's reader never matches the TV app", () => {
    expect(isNativeUserAgent(TV_UA)).toBe(false);
    expect(isNativeUserAgent(PHONE_UA)).toBe(true);
  });
});

// docs/tv-remote-control-plan.md D7: shells from 1.1.0 ask the page about Back and ☰ first.
describe("Back and ☰ go to the page first", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("names one global and one timeout, and the menu waits for a 1.1.0 shell", () => {
    expect(TV_REMOTE_GLOBAL).toBe("HightopTvRemote");
    expect(TV_REMOTE_ANSWER_TIMEOUT_MS).toBe(1000);
    expect(TV_REMOTE_ANSWER_MARGIN_MS).toBe(200);
    expect(TV_REMOTE_MIN_VERSION).toBe("1.1.0");
    expect(tvAppHasRemoteHooks(TV_UA)).toBe(false);
    expect(tvAppHasRemoteHooks(TV_UA.replace("1.0.0", "1.1.0"))).toBe(true);
    expect(tvAppHasRemoteHooks(TV_UA.replace("1.0.0", "1.10"))).toBe(true);
    expect(tvAppHasRemoteHooks(TV_UA.replace("1.0.0", "2"))).toBe(true);
    expect(tvAppHasRemoteHooks(TV_UA.replace("1.0.0", "1.0.9"))).toBe(false);
    expect(tvAppHasRemoteHooks(PHONE_UA)).toBe(false);
    expect(tvAppHasRemoteHooks(null)).toBe(false);
    expect([compareTvAppVersions("1.1", "1.1.0"), Math.sign(compareTvAppVersions("1.0.10", "1.0.9"))]).toEqual([0, 1]);
  });

  it("registers hooks that answer only true or false, and a cleanup that removes only its own", () => {
    const win: Record<string, unknown> = {};
    vi.stubGlobal("window", win);
    let menuOpen = false;
    const unregister = registerTvRemote({
      back: () => (menuOpen ? ((menuOpen = false), true) : false),
      menu: () => (menuOpen = true),
    });
    const hooks = win[TV_REMOTE_GLOBAL] as { back: () => unknown; menu: () => unknown };
    expect([hooks.back(), hooks.menu(), hooks.back(), hooks.back()]).toEqual([false, true, true, false]);
    const replaced = registerTvRemote({
      back: () => {
        throw new Error("broken");
      },
      menu: () => "yes" as unknown as boolean,
    });
    const next = win[TV_REMOTE_GLOBAL] as typeof hooks;
    expect([next.back(), next.menu()]).toEqual([false, false]);
    unregister();
    expect(win[TV_REMOTE_GLOBAL]).toBe(next);
    replaced();
    expect(TV_REMOTE_GLOBAL in win).toBe(false);
  });

  // Phase 9.4 (F1): for one press the page acts or the shell does, never both.
  it("a hook asked at or near the shell's deadline doesn't run and answers false", () => {
    const win: Record<string, unknown> = {};
    vi.stubGlobal("window", win);
    const now = 1_700_000_000_000;
    vi.spyOn(Date, "now").mockReturnValue(now);
    const ran: string[] = [];
    registerTvRemote({ back: () => (ran.push("back"), true), menu: () => (ran.push("menu"), true) });
    const hooks = win[TV_REMOTE_GLOBAL] as { back: (deadline?: unknown) => unknown; menu: (deadline?: unknown) => unknown };
    // Past the deadline: the shell has already acted.
    expect(hooks.back(now - 1)).toBe(false);
    expect(hooks.menu(now)).toBe(false);
    // Within the margin: the answer could still lose to the shell's timer.
    expect(hooks.back(now + TV_REMOTE_ANSWER_MARGIN_MS - 1)).toBe(false);
    expect(ran).toEqual([]);
    // In time.
    expect(hooks.back(now + TV_REMOTE_ANSWER_MARGIN_MS)).toBe(true);
    expect(hooks.menu(now + TV_REMOTE_ANSWER_TIMEOUT_MS)).toBe(true);
    // No usable deadline (a 1.1.0 shell, keyboard test mode): exactly as before.
    for (const deadline of [undefined, null, "1", Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(hooks.back(deadline)).toBe(true);
    }
    expect(ran).toEqual(["back", "menu", "back", "back", "back", "back", "back"]);
  });

  it("both shells pass their deadline: now plus the timeout", () => {
    expect(TV_REMOTE_ANSWER_MARGIN_MS).toBeLessThan(TV_REMOTE_ANSWER_TIMEOUT_MS);
    const activity = read("native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt");
    expect(activity).toContain("remoteAskScript(button, System.currentTimeMillis() + REMOTE_ANSWER_TIMEOUT_MS)");
    const app = read("native-tv-vega/src/App.tsx");
    expect(app).toContain("askRemoteScript(button, id, Date.now() + REMOTE_ANSWER_TIMEOUT_MS)");
  });

  it("both shells name the same global and timeout", () => {
    const kotlin = read("native-tv/app/src/main/java/com/hightopchallenge/tv/TvPolicy.kt");
    expect(kotlin).toContain(`const val TV_REMOTE_NAME = "${TV_REMOTE_GLOBAL}"`);
    expect(kotlin).toContain(`const val REMOTE_ANSWER_TIMEOUT_MS = ${TV_REMOTE_ANSWER_TIMEOUT_MS}L`);
    const activity = read("native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt");
    expect(activity).toContain("remotePressed(RemoteButton.BACK)");
    expect(activity).toContain("remotePressed(RemoteButton.MENU)");
    const vega = read("native-tv-vega/src/policy.ts");
    expect(vega).toContain(`export const TV_REMOTE_NAME = "${TV_REMOTE_GLOBAL}";`);
    expect(vega).toContain(`export const REMOTE_ANSWER_TIMEOUT_MS = ${TV_REMOTE_ANSWER_TIMEOUT_MS};`);
  });

  it("the Fire OS shell that asks the page says it is 1.1.0 or later", () => {
    const versionName = /versionName = "([^"]+)"/.exec(read("native-tv/app/build.gradle.kts"))?.[1] ?? "";
    expect(compareTvAppVersions(versionName, TV_REMOTE_MIN_VERSION)).toBeGreaterThanOrEqual(0);
  });
});

describe("/tv-app routing", () => {
  it("is a display path: no ads, no player runtime", () => {
    for (const p of ["/tv-app", "/tv-app/demo"]) {
      expect(isVenueDisplayPath(p)).toBe(true);
      expect(isPlayerRuntimePath(p)).toBe(false);
    }
    expect(isVenueDisplayPath("/tv-apps")).toBe(false);
  });

  it("is neutral (served on whatever host the app loads) and never web-only in the phone app's sense", () => {
    expect(classifyPage("/tv-app")).toBe("neutral");
    expect(classifyPage("/tv-app/demo")).toBe("neutral");
    expect(webOnlyPageFor("/tv-app")).toBeNull();
  });

  it("is public at the edge and skipped by the player auth guards", () => {
    expect(read("proxy.ts")).toMatch(/pathname === "\/tv-app" \|\| pathname\.startsWith\("\/tv-app\/"\)/);
    for (const guard of ["components/auth/AuthNavigationGuard.tsx", "components/auth/LoginStuckStateBreaker.tsx"]) {
      expect(read(guard)).toMatch(/isVenueScreenPath\(currentPath\) \|\| isVenueDisplayPath\(currentPath\)/);
    }
  });

  it("never shows the phone app's store banner", () => {
    expect(isPlayerPromotionPath("/tv-app")).toBe(false);
    expect(isPlayerPromotionPath("/tv-app/demo")).toBe(false);
  });
});

describe("tv_device_pairings", () => {
  const name = readdirSync("supabase/migrations").find((file) => file.endsWith("_tv_device_pairings.sql"));
  const sql = (name ? read(`supabase/migrations/${name}`) : "").replace(/--.*$/gm, "");

  it("is server-only: RLS forced, browser roles revoked, service_role granted", () => {
    expect(sql).toMatch(/alter table public\.tv_device_pairings enable row level security;/);
    expect(sql).toMatch(/alter table public\.tv_device_pairings force row level security;/);
    expect(sql).toMatch(/revoke all on table public\.tv_device_pairings from anon, authenticated;/);
    expect(sql).toMatch(/grant select, insert, update, delete on table public\.tv_device_pairings to service_role;/);
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/grant [^;]* to (anon|authenticated)/i);
  });

  it("stores a venue id and the secret's hash only, and expires in 10 minutes", () => {
    expect(sql).toMatch(/poll_secret_hash text not null/);
    expect(sql).not.toMatch(/poll_secret text|owner_id|session/i);
    expect(sql).toMatch(/expires_at timestamptz not null default \(now\(\) \+ interval '10 minutes'\)/);
    expect(TV_PAIR_TTL_MS).toBe(10 * 60_000);
  });

  it("needs no cron, and the TV polls at most every 3 s", () => {
    expect(read("vercel.json")).not.toMatch(/tv-app|tv_device/);
    expect(TV_PAIR_POLL_MS).toBe(3_000);
    expect(TV_PAIR_TTL_MS / TV_PAIR_POLL_MS).toBeLessThanOrEqual(200);
  });

  it("the TV polls only while visible and never regenerates a code by itself", () => {
    // The create-and-poll loop is shared with the display menu's Change venue panel (tv-remote-control Phase 7).
    const pairing = read("components/venue-screen/useTvPairing.ts");
    expect(pairing).toMatch(/document\.visibilityState === "visible"/);
    expect(pairing).not.toMatch(/setInterval/);
    expect(read("components/venue-screen/TvChangeVenue.tsx")).not.toMatch(/setInterval/);
    const screen = read("components/venue-screen/TvConnectScreen.tsx");
    expect(screen).toMatch(/useTvPairing\(/);
    // Renews only on OK / Enter (CR1.5, F11), never on any key or on focus.
    expect(screen).toMatch(/window\.addEventListener\("keydown", onKeyDown\)/);
    expect(screen).toMatch(/event\.key === "Enter"/);
    expect(screen).not.toMatch(/addEventListener\("focus"/);
    expect(screen).not.toMatch(/setInterval/);
  });
});

describe("Try demo (D21, D23, D44)", () => {
  it("shows what TVs show: idle, Live Trivia and Category Blitz (no Squares or Bracket)", () => {
    const modes = new Set(TV_DEMO_STEPS.map((step) => step.build(0).mode));
    expect([...modes].sort()).toEqual(["category-blitz", "idle", "live-trivia", "live-trivia-pregame"]);
    const phases = TV_DEMO_STEPS.flatMap((step) => {
      const state = step.build(0);
      return state.mode === "live-trivia" ? [state.liveTrivia.phase] : [];
    });
    expect(phases).toEqual(["question", "reveal", "intermission", "final"]);
    const blitz = TV_DEMO_STEPS.flatMap((step) => {
      const state = step.build(0);
      return state.mode === "category-blitz" ? [state.categoryBlitz.phase] : [];
    });
    expect(blitz).toEqual(["round", "results"]);
  });

  it("is 15 s a screen, on a fake venue, with no request", () => {
    expect(TV_DEMO_STEP_MS).toBe(15_000);
    for (const step of TV_DEMO_STEPS) expect(step.build(0).venue.id).toBe("demo");
    const demo = read("components/venue-screen/TvDemo.tsx");
    expect(demo).toMatch(/poll=\{false\}/);
    expect(demo).not.toMatch(/fetch\(/);
    expect(read("lib/tvAppDemo.ts")).not.toMatch(/fetch\(|supabase/);
    expect(read("components/venue-screen/VenueScreenClient.tsx")).toMatch(/if \(!poll\) return;/);
  });
});

describe("Connect screen copy (D10)", () => {
  const screen = read("components/venue-screen/TvConnectScreen.tsx");
  it("says Hightop Challenge in full, with two equal options and Try demo", () => {
    expect(screen).toContain("Hightop Challenge");
    expect(screen).toContain("Option 1");
    expect(screen).toContain("Option 2");
    expect(screen).toMatch(/>\s*OR\s*</);
    expect(screen).toContain("Try demo");
    expect(screen).toContain('router.push("/tv-app/demo")');
  });

  // Phase 5 (emulator): a programmatic focus on the input right after a remote press opens the on-screen keyboard
  // over the QR, and the keyboard eats the next Back. Focus lands on the boxes; only OK/tap/typing enters the input.
  it("never auto-focuses the code input; the boxes take focus and OK opens it", () => {
    // F64: tokens, not exact lines. The original Phase 5 bug was `autoFocus` on the input.
    expect(screen).not.toMatch(/autoFocus/);
    // Phase 8 (remote plan): the same effect also blurs while the nearby list is up.
    const connectEffect = screen.match(/useEffect\(\(\) => \{\s*if \(view !== "connect"\) return;([\s\S]*?)\}, \[picking, view\]\)/);
    expect(connectEffect?.[1]).toContain("boxesRef.current?.focus()");
    expect(connectEffect?.[1]).not.toContain("codeRef");
    expect(screen).toContain("ref={boxesRef}");
    expect(screen).toContain("tabIndex={0}");
    const boxesHandler = screen.slice(screen.indexOf("const onBoxesKeyDown"), screen.indexOf("if (view === \"checking\")"));
    expect(boxesHandler).toMatch(/event\.key === "Enter"[\s\S]*codeRef\.current\?\.focus\(\)/);
    // inputmode="none" is not a fix: Android's WebView keeps the remote's OK on a focused input.
    expect(screen).not.toMatch(/inputMode=\{?["']none/);
  });
});

// Phase 4: the Fire OS shell in native-tv/ must speak the same contract as lib/tvApp.ts.
describe("the Fire OS app (native-tv/) matches the website", () => {
  const nativeRoot = "native-tv";
  const kotlin = (name: string) => read(`${nativeRoot}/app/src/main/java/com/hightopchallenge/tv/${name}`);
  const listNativeText = (dir: string): string[] =>
    readdirSync(path.resolve(repoRoot, dir)).flatMap((entry) => {
      const rel = path.join(dir, entry);
      if (statSync(path.resolve(repoRoot, rel)).isDirectory()) {
        return entry.startsWith(".") || entry === "build" || entry === "out" ? [] : listNativeText(rel);
      }
      return /\.(kt|kts|xml|pro|properties|mjs|md)$/.test(entry) && !/ 2\./.test(entry) ? [rel] : [];
    });

  it("never sends the phone app's token", () => {
    const offenders = listNativeText(nativeRoot).filter((file) => read(file).includes("HightopChallengeApp/"));
    expect(offenders).toEqual([]);
  });

  it("uses the same UA token, bridge name and bridge methods", () => {
    const policy = kotlin("TvPolicy.kt");
    expect(policy).toContain(`const val TV_UA_TOKEN = "${TV_APP_UA_TOKEN}"`);
    expect(policy).toContain('const val TV_BRIDGE_NAME = "HightopTV"');
    const bridge = kotlin("TvBridge.kt");
    const webBridge = read("lib/tvApp.ts");
    for (const method of ["getVenueId", "setVenueId", "clearVenueId", "screenReady"]) {
      expect(webBridge).toContain(`${method}?:`);
      expect(bridge).toMatch(new RegExp(`@JavascriptInterface\\s+fun ${method}\\(`));
    }
    // The "ready" signal (docs/tv-logo-reveal-plan.md L6): optional, carries no data. Vega: tests/tv-vega-contract.test.ts.
    expect(webBridge).toContain("screenReady?: () => void;");
    expect(bridge).toMatch(/fun screenReady\(\)/);
    const rules = read(`${nativeRoot}/app/proguard-rules.pro`);
    expect(rules).toContain("com.hightopchallenge.tv.TvBridge");
    expect(rules).toContain("@android.webkit.JavascriptInterface <methods>;");
    expect(kotlin("MainActivity.kt")).toContain("addJavascriptInterface(bridge, TV_BRIDGE_NAME)");
  });

  // docs/tv-logo-reveal-plan.md L4, L8: drawn by the app from bundled files, with the website's numbers and pictures.
  it("draws the same logo reveal as the website", () => {
    const timeline = kotlin("RevealTimeline.kt");
    const compact = (source: string) => source.replace(/\/\/.*$/gm, "").replace(/\s+/g, "").replace(/,\)/g, ")");
    const f = (value: number) => `${value}f`;

    for (const [name, value] of Object.entries({
      REVEAL_MIN_MS: reveal.REVEAL_MIN_MS,
      REVEAL_FADE_MS: reveal.REVEAL_FADE_MS,
      REVEAL_CHIME_AT_MS: reveal.REVEAL_CHIME_AT_MS,
      REVEAL_PAGE_GRACE_MS: reveal.REVEAL_PAGE_GRACE_MS,
      REVEAL_MAX_MS: reveal.REVEAL_MAX_MS,
      REVEAL_HOLD_GLOW_PERIOD_MS: reveal.REVEAL_HOLD_GLOW.periodMs,
      REVEAL_STILL_MS: reveal.REVEAL_STILL_MS,
      REVEAL_STILL_FADE_MS: reveal.REVEAL_STILL_FADE_MS,
    })) {
      expect(timeline).toContain(`const val ${name} = ${value}L\n`);
    }
    expect(timeline).toContain(`const val REVEAL_HOLD_GLOW_LOW = ${f(reveal.REVEAL_HOLD_GLOW.low)}\n`);
    expect(timeline).toContain(`const val REVEAL_STAGE_HEIGHT = ${f(reveal.REVEAL_STAGE.height)}\n`);

    for (const [layer, box] of Object.entries(reveal.REVEAL_BOXES)) {
      expect(timeline).toContain(
        `${layer.toUpperCase()}(RevealBox(${[box.width, box.height, box.x, box.y].map(f).join(", ")}))`,
      );
    }

    const tracks = reveal.REVEAL_TRACKS.map(({ layer, startMs, endMs, easing, stops }) => {
      const stopList = stops.map((stop) => {
        const moves = (["opacity", "scale", "x", "rotate"] as const)
          .filter((key) => stop[key] !== undefined)
          .map((key) => `${key}=${f(stop[key] ?? 0)}`);
        return `RevealStop(${[f(stop.at), ...moves].join(",")})`;
      });
      return `RevealTrack(RevealLayer.${layer.toUpperCase()},${startMs},${endMs},RevealEasing(${easing.map(f).join(",")}),listOf(${stopList.join(",")}))`;
    });
    expect(compact(timeline)).toContain(`valREVEAL_TRACKS:List<RevealTrack>=listOf(${tracks.join(",")})`);

    const bytes = (file: string) => readFileSync(path.resolve(repoRoot, file));
    const res = `${nativeRoot}/app/src/main/res`;
    for (const [name, src] of Object.entries(reveal.REVEAL_ART)) {
      expect(bytes(`${res}/drawable-nodpi/htc_reveal_${name}_v1.webp`).equals(bytes(`public${src}`))).toBe(true);
    }
    expect(bytes(`${res}/raw/htc_reveal_chime_v1.m4a`).equals(bytes(`public${reveal.REVEAL_CHIME_SRC}`))).toBe(true);
  });

  it("plays the reveal whenever the app appears, over the page and under \"Can't connect.\"", () => {
    const activity = kotlin("MainActivity.kt");
    expect(activity).toMatch(/override fun onStart\(\) \{[^}]*if \(revealOnStart\) cover\.appear\(\)/);
    expect(activity).toMatch(/override fun onStop\(\) \{[^}]*cover\.park\(\)/);
    expect(activity.match(/cover\.appear\(\)/g)).toHaveLength(1);
    // A "ready" from the previous page never counts.
    expect(activity).toContain("handler.post { if (mainFrame.finishedOk()) cover.pageReady() }");
    // Nor does the previous page once it moves on: the next one may take seconds to answer.
    expect(activity).toMatch(/if \(allowed && request\.isForMainFrame\) \{\s*mainFrame\.follow\(url\)\s*cover\.pageLeaving\(\)\s*\}/);
    expect(activity.match(/cover\.pageLeaving\(\)/g)).toHaveLength(1);
    const layout = read(`${nativeRoot}/app/src/main/res/layout/activity_main.xml`);
    const order = ["@+id/web", "@+id/reveal", "@+id/offline"].map((id) => layout.indexOf(`"${id}"`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((at) => at > 0)).toBe(true);
    // Its own clock: Android animators finish at once when the device has animations turned off.
    expect(kotlin("RevealView.kt")).not.toMatch(/ObjectAnimator|ValueAnimator|\.animate\(\)/);
  });

  it("starts on /tv-app, allows only the site's hosts, and its versionName parses as a UA version", () => {
    const gradle = read(`${nativeRoot}/app/build.gradle.kts`);
    expect(gradle).toContain('val siteStartUrl = "https://hightopchallenge.com/tv-app"');
    expect(gradle).toContain('val siteHosts = "hightopchallenge.com,www.hightopchallenge.com,play.hightopchallenge.com"');
    const versionName = /versionName = "([^"]+)"/.exec(gradle)?.[1] ?? "";
    expect(tvAppVersion(`Base HightopChallengeTV/${versionName}`)).toBe(versionName);
  });

  it("is a separate app from the phone app", () => {
    const tvId = /applicationId = "([^"]+)"/.exec(read(`${nativeRoot}/app/build.gradle.kts`))?.[1];
    const phoneId = /applicationId "([^"]+)"/.exec(read("native/android/app/build.gradle"))?.[1];
    expect(tvId).toBe("com.hightopchallenge.tv");
    expect(phoneId).toBeTruthy();
    expect(tvId).not.toBe(phoneId);
  });

  it("is a TV app with https only and no extra permissions", () => {
    const manifest = read(`${nativeRoot}/app/src/main/AndroidManifest.xml`);
    expect(manifest).toMatch(/android\.software\.leanback" android:required="true"/);
    expect(manifest).toMatch(/android\.hardware\.touchscreen" android:required="false"/);
    expect(manifest).toContain("android.intent.category.LEANBACK_LAUNCHER");
    expect(manifest).toContain('android:banner="@drawable/tv_banner"');
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
    const permissions = [...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(permissions).toEqual(["android.permission.ACCESS_NETWORK_STATE", "android.permission.INTERNET"]);
    expect(read(`${nativeRoot}/app/src/main/res/xml/network_security_config.xml`)).toContain(
      'cleartextTrafficPermitted="false"',
    );
  });

  it("keeps the screen on natively, so the web keep-awake hook stands down in the app", () => {
    expect(kotlin("MainActivity.kt")).toContain("FLAG_KEEP_SCREEN_ON");
    const hook = read("lib/useKeepScreenAwake.ts");
    expect(hook).toContain('import { isTvApp } from "@/lib/tvApp"');
    expect(hook).toMatch(/if \(isTvApp\(\)\) \{\s+setStatus\(\{ method: "native"/);
  });
});
