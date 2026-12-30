import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isNativeUserAgent } from "@/lib/nativeApp";
import {
  forgetTvVenueId,
  isTvApp,
  notifyTvScreenReady,
  readRememberedTvVenueId,
  registerTvRemote,
  rememberTvVenueId,
  TV_APP_UA_TOKEN,
  TV_REMOTE_ANSWER_TIMEOUT_MS,
  TV_REMOTE_GLOBAL,
  tvAppHasRemoteHooks,
  tvAppVersion,
} from "@/lib/tvApp";
import { askRemoteScript, bridgeScript, createNonce, parseShellMessage } from "@/native-tv-vega/src/bridge";
import { APP_VERSION, BUILD_NUMBER, PACKAGE_ID, SITE_HOSTS, START_URL } from "@/native-tv-vega/src/config";
import { MainFrameLoad } from "@/native-tv-vega/src/mainFrameLoad";
import {
  allowsPage,
  allowsRequest,
  backActionFor,
  changeVenueUrl,
  isServerOutage,
  isStaleAfterBackground,
  isStorableVenueId,
  REMOTE_ANSWER_TIMEOUT_MS,
  retryDelayMs,
  TV_BRIDGE_NAME,
  withIntroSkipped,
  TV_REMOTE_NAME,
  TV_UA_TOKEN,
  tvUserAgent,
} from "@/native-tv-vega/src/policy";

// The Vega OS shell (docs/fire-tv-app-plan.md Phase 13) follows the same rules as the Fire OS shell (TvPolicyTest.kt,
// TvRecoveryTest.kt) and speaks the same bridge as lib/tvApp.ts. Its React Native files: tests/tv-vega-app.test.ts.

const root = "native-tv-vega";
const read = (file: string): string => readFileSync(path.resolve(process.cwd(), file), "utf8");
const page = (url: string) => allowsPage(url, SITE_HOSTS);

const listFiles = (dir: string): string[] =>
  readdirSync(path.resolve(process.cwd(), dir)).flatMap((entry) => {
    if (["node_modules", "build", "assets", "package-lock.json"].includes(entry) || entry.startsWith(".")) return [];
    const rel = path.join(dir, entry);
    return statSync(path.resolve(process.cwd(), rel)).isDirectory() ? listFiles(rel) : [rel];
  });

describe("the Vega app matches the Fire OS app and the website", () => {
  it("shares the listing's package id, start URL and hosts with the Fire OS app", () => {
    const gradle = read("native-tv/app/build.gradle.kts");
    expect(/applicationId = "([^"]+)"/.exec(gradle)?.[1]).toBe(PACKAGE_ID);
    expect(gradle).toContain(`val siteStartUrl = "${START_URL}"`);
    expect(gradle).toContain(`val siteHosts = "${SITE_HOSTS.join(",")}"`);
    const manifest = read(`${root}/manifest.toml`);
    expect(manifest).toContain(`id = "${PACKAGE_ID}"`);
    expect(manifest).toContain(`id = "${PACKAGE_ID}.main"`);
    expect(JSON.parse(read(`${root}/app.json`)).name).toBe(`${PACKAGE_ID}.main`);
  });

  it("sends the TV token with its version, never the phone app's token", () => {
    expect(TV_UA_TOKEN).toBe(TV_APP_UA_TOKEN);
    expect(tvAppVersion(tvUserAgent(APP_VERSION))).toBe(APP_VERSION);
    expect(isNativeUserAgent(tvUserAgent(APP_VERSION))).toBe(false);
    expect(listFiles(root).filter((file) => read(file).includes("HightopChallengeApp/"))).toEqual([]);
  });

  it("has one version, a build number, and a main component Amazon accepts", () => {
    expect(JSON.parse(read(`${root}/package.json`)).version).toBe(APP_VERSION);
    expect(BUILD_NUMBER).toBeGreaterThan(0);
    const manifest = read(`${root}/manifest.toml`);
    expect(manifest).toContain('categories = ["com.amazon.category.main"]');
    expect(manifest).toMatch(/\[os\.version\]\s+min = "2\.0"\s+target = "2\.0"/);
    expect(manifest).toContain('id = "com.amazon.inputd.service"');
  });

  it("asks for no privileges and installs only from the public npm registry", () => {
    expect(read(`${root}/manifest.toml`)).not.toMatch(/\[\[(needs|wants)\.privilege\]\]/);
    const resolved = [...read(`${root}/package-lock.json`).matchAll(/"resolved": "([^"]+)"/g)].map((m) => m[1]);
    expect(resolved.length).toBeGreaterThan(0);
    expect(resolved.filter((url) => !url.startsWith("https://registry.npmjs.org/"))).toEqual([]);
  });

  it("links every native package: the SDK skips a range without its own build suffix and the app crashes on launch", () => {
    const { dependencies } = JSON.parse(read(`${root}/package.json`)) as { dependencies: Record<string, string> };
    expect(dependencies["@amazon-devices/react-native-async-storage__async-storage"]).toBe("~2.1.9000000001+1.23.1");
    expect(dependencies["@amazon-devices/react-native-kepler"]).toBe("~4.0.0+rn0.83.0");
    expect(read(`${root}/scripts/build.sh`)).toContain('grep -q "Skipping module lineage"');
  });

  it("makes sound only with the chime and the one switchable keep-awake workaround", () => {
    const keepAwake = read(`${root}/src/keepAwake.ts`);
    expect(keepAwake).toContain("if (!SILENT_AUDIO_KEEP_AWAKE || !active) return;");
    expect(listFiles(root).filter((file) => /\.tsx?$/.test(file) && read(file).includes("w3cmedia"))).toEqual(
      ["chime.ts", "keepAwake.ts"].map((file) => path.join(root, "src", file)),
    );
  });

  it("sizes Can't connect. and Menu from the screen's width: Vega's layout width depends on the device", () => {
    const screens = read(`${root}/src/Screens.tsx`);
    expect(screens).toContain("createStyles(width / DESIGN_WIDTH)");
    expect(screens).not.toMatch(/(fontSize|minWidth|marginTop|marginBottom|paddingHorizontal|paddingVertical): \d+,/);
  });

  it("locks the WebView down", () => {
    const app = read(`${root}/src/App.tsx`);
    for (const prop of [
      "allowFileAccess={false}",
      "allowJavaScriptInBackground={false}",
      "thirdPartyCookiesEnabled={false}",
      'mixedContentMode="never"',
      "callback.cancel()",
      "request.deny()",
    ]) {
      expect(app).toContain(prop);
    }
    expect(app).not.toContain("callback.proceed");
  });
});

describe("page allow-list", () => {
  it("allows https pages on the site hosts", () => {
    for (const url of [
      START_URL,
      "https://www.hightopchallenge.com/tv/K7P2",
      "https://play.hightopchallenge.com/venue/abc-123/screen",
      "https://HIGHTOPCHALLENGE.COM/tv-app",
      "https://hightopchallenge.com:443/tv-app",
      "https://hightopchallenge.com",
      "https://hightopchallenge.com/ownership-faq",
      "https://hightopchallenge.com/venue/a%20b+c/screen",
    ]) {
      expect(page(url), url).toBe(true);
    }
  });

  it("blocks other schemes, hosts, ports and ambiguous URLs", () => {
    for (const url of [
      "http://hightopchallenge.com/tv-app",
      "https://evil.example/tv-app",
      "https://hightopchallenge.com.evil.example/",
      "https://foo.hightopchallenge.com/",
      "https://hightopchallenge.com:8443/",
      "https://user@hightopchallenge.com/",
      "https://evil.example\\@hightopchallenge.com/",
      "https://evil.example\t/",
      " https://hightopchallenge.com/",
      "file:///data/x.html",
      "javascript:alert(1)",
      "data:text/html,x",
      "blob:https://hightopchallenge.com/1",
      "about:blank",
      "about:srcdoc",
      "",
    ]) {
      expect(page(url), url).toBe(false);
    }
    expect(allowsRequest("about:blank", SITE_HOSTS)).toBe(true);
    expect(allowsRequest("about:srcdoc", SITE_HOSTS)).toBe(false);
  });

  it("blocks partner and admin pages, however the path is spelled", () => {
    for (const p of ["/owner", "/owner/login?next=/x", "/Owner/display", "/admin/questions", "/%6Fwner/display", "/%256Fwner", "//owner", "/owner;x=1/display", "/./owner", "/x/../owner", "/x/%2e%2e/admin", "/%2Fadmin", "/%5Cowner", "/owner#x"]) {
      expect(page(`https://hightopchallenge.com${p}`), p).toBe(false);
    }
  });
});

describe("remote, retry and staleness rules", () => {
  it("Back leaves the demo but exits from Connect and the display", () => {
    expect(backActionFor("https://hightopchallenge.com/tv-app/demo")).toBe("go-back");
    for (const url of [START_URL, `${START_URL}?change=1`, "https://play.hightopchallenge.com/venue/v1/screen", ""]) {
      expect(backActionFor(url)).toBe("exit");
    }
    expect(changeVenueUrl(`${START_URL}?x=1#y`)).toBe(`${START_URL}?change=1`);
  });

  it("skips the page's own logo reveal on every load: the app draws it", () => {
    expect(withIntroSkipped(START_URL)).toBe(`${START_URL}?intro=skip`);
    expect(withIntroSkipped(`${START_URL}?change=1`)).toBe(`${START_URL}?change=1&intro=skip`);
    expect(withIntroSkipped("https://hightopchallenge.com/venue/a/screen?tvperf=1#x")).toBe(
      "https://hightopchallenge.com/venue/a/screen?tvperf=1&intro=skip#x",
    );
    expect(withIntroSkipped("https://hightopchallenge.com/venue/a/screen?intro=0")).toBe(
      "https://hightopchallenge.com/venue/a/screen?intro=0",
    );
    expect(page(withIntroSkipped(START_URL))).toBe(true);
    const app = readFileSync(path.join(process.cwd(), "native-tv-vega/src/App.tsx"), "utf8");
    expect(app).toContain("const SOURCE = { uri: withIntroSkipped(START_URL) };");
    expect(app).toContain("const url = withIntroSkipped(rawUrl);");
  });

  it("backs off to 30 s, reloads after 5 minutes away, and only 5xx is an outage", () => {
    expect([0, 1, 2, 3, 4, 500].map(retryDelayMs)).toEqual([2_000, 4_000, 8_000, 16_000, 30_000, 30_000]);
    expect(retryDelayMs(-3)).toBe(2_000);
    expect(isStaleAfterBackground(0, 10_000_000)).toBe(false);
    expect(isStaleAfterBackground(1_000, 1_000 + 299_999)).toBe(false);
    expect(isStaleAfterBackground(1_000, 1_000 + 300_000)).toBe(true);
    expect([404, 500, 503].map(isServerOutage)).toEqual([false, true, true]);
  });

  it("stores only plain venue ids", () => {
    expect(["3f0c5a1e-9b2d-4c1a-8f7e-0a1b2c3d4e5f", "venue_1"].every(isStorableVenueId)).toBe(true);
    expect([null, "", "a".repeat(101), "../x", "<script>", "vénue", "a\n"].some(isStorableVenueId)).toBe(false);
  });
});

describe("MainFrameLoad", () => {
  const begin = () => {
    const load = new MainFrameLoad();
    load.begin(START_URL);
    return load;
  };

  it("a failure survives both callback orders and clears only with the next load", () => {
    const a = begin();
    a.onStarted(START_URL);
    a.onFailed();
    expect(a.finishedOk()).toBe(false);
    const b = begin();
    b.onFailed();
    b.onStarted(START_URL);
    expect(b.finishedOk()).toBe(false);
    b.begin(START_URL);
    expect(b.finishedOk()).toBe(false);
    b.onStarted(START_URL);
    expect(b.finishedOk()).toBe(true);
  });

  it("owns any error before the page starts, then only the page's own", () => {
    const load = begin();
    expect(load.ownsError("https://cdn.example/x.png")).toBe(true);
    load.onStarted(START_URL);
    expect(load.ownsError("https://cdn.example/x.png")).toBe(false);
    expect(load.ownsError(`${START_URL}/`)).toBe(true);
    expect(load.ownsError("")).toBe(true);
  });
});

describe("the injected bridge is what lib/tvApp.ts reads", () => {
  const nonce = "n0nce";

  const open = (venueId: string | null, top = true) => {
    const sent: string[] = [];
    const listeners = new Map<string, () => void>();
    const stored = new Map<string, string>();
    const location = { href: START_URL };
    const history = {
      length: 1,
      pushState: (_s: unknown, _t: string, url: string) => {
        location.href = `https://hightopchallenge.com${url}`;
        history.length += 1;
      },
      replaceState: () => undefined,
    };
    const win: Record<string, unknown> = {
      ReactNativeWebView: { postMessage: (data: string) => sent.push(data) },
      addEventListener: (name: string, listener: () => void) => listeners.set(name, listener),
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
        removeItem: (key: string) => void stored.delete(key),
      },
      navigator: { userAgent: "Mozilla/5.0" },
    };
    win.top = top ? win : {};
    vm.runInNewContext(bridgeScript(venueId, nonce), { window: win, location, history });
    vi.stubGlobal("window", win);
    return { win, sent, history, messages: () => sent.map((data) => parseShellMessage(data, nonce)) };
  };

  afterEach(() => vi.unstubAllGlobals());

  it("is recognized as the TV app and hands over the remembered venue", () => {
    open("venue_1");
    expect(isTvApp()).toBe(true);
    expect(readRememberedTvVenueId()).toBe("venue_1");
  });

  it("posts set and clear, and the page sees the new value at once", () => {
    const { messages } = open(null);
    expect(readRememberedTvVenueId()).toBeNull();
    rememberTvVenueId("venue_2");
    expect(readRememberedTvVenueId()).toBe("venue_2");
    forgetTvVenueId();
    expect(readRememberedTvVenueId()).toBeNull();
    expect(messages().slice(1)).toEqual([{ type: "set-venue", venueId: "venue_2" }, { type: "clear-venue" }]);
  });

  it("reports pushState, so Back knows it's inside Try demo", () => {
    const { history, messages } = open(null);
    expect(messages()).toEqual([{ type: "location", url: START_URL, depth: 1 }]);
    history.pushState({}, "", "/tv-app/demo");
    expect(messages().at(-1)).toEqual({ type: "location", url: "https://hightopchallenge.com/tv-app/demo", depth: 2 });
  });

  it("gives iframes nothing, and never leaks the nonce", () => {
    const frame = open("venue_1", false);
    expect(frame.win[TV_BRIDGE_NAME]).toBeUndefined();
    expect(frame.sent).toEqual([]);
    const { win } = open("venue_1");
    const bridge = win[TV_BRIDGE_NAME] as Record<string, () => unknown>;
    for (const method of Object.values(bridge)) expect(String(method)).not.toContain(nonce);
    expect(createNonce()).not.toBe(createNonce());
  });

  it("asks the page's Back / ☰ hooks (lib/tvApp.ts registerTvRemote) and posts only true or false (D7)", () => {
    expect(TV_REMOTE_NAME).toBe(TV_REMOTE_GLOBAL);
    expect(REMOTE_ANSWER_TIMEOUT_MS).toBe(TV_REMOTE_ANSWER_TIMEOUT_MS);
    expect(tvAppHasRemoteHooks(tvUserAgent(APP_VERSION))).toBe(true);
    const { win, messages } = open(null);
    const fresh = () => Date.now() + REMOTE_ANSWER_TIMEOUT_MS;
    const ask = (button: string, id: number, deadline = fresh()) => {
      vm.runInNewContext(askRemoteScript(button as "back", id, deadline), { window: win });
      return messages().at(-1);
    };
    expect(ask("back", 1)).toEqual({ type: "remote-answer", id: 1, handled: false });
    let open_ = false;
    const unregister = registerTvRemote({ back: () => (open_ ? ((open_ = false), true) : false), menu: () => (open_ = true) });
    expect(ask("menu", 2)).toEqual({ type: "remote-answer", id: 2, handled: true });
    expect(ask("back", 3)).toEqual({ type: "remote-answer", id: 3, handled: true });
    expect(ask("back", 4)).toEqual({ type: "remote-answer", id: 4, handled: false });
    // Phase 9.4 (F1): asked after the deadline, the page's hook never runs, so its menu stays shut.
    expect(ask("menu", 41, Date.now() - 1)).toEqual({ type: "remote-answer", id: 41, handled: false });
    expect(ask("back", 42)).toEqual({ type: "remote-answer", id: 42, handled: false });
    unregister();
    registerTvRemote({ back: () => { throw new Error("x"); }, menu: () => "yes" as unknown as boolean });
    expect(ask("back", 5)).toEqual({ type: "remote-answer", id: 5, handled: false });
    expect(ask("menu", 6)).toEqual({ type: "remote-answer", id: 6, handled: false });
    // Raw hooks that throw are caught inside the bridge too.
    win[TV_REMOTE_NAME] = { back: () => { throw new Error("x"); } };
    expect(ask("back", 7)).toEqual({ type: "remote-answer", id: 7, handled: false });
    // The bridge hands the hook the deadline as a whole number.
    const given: unknown[] = [];
    win[TV_REMOTE_NAME] = { back: (deadline: unknown) => (given.push(deadline), true) };
    expect(ask("back", 71, 1234.9)).toEqual({ type: "remote-answer", id: 71, handled: true });
    expect(given).toEqual([1234]);
    const before = messages().length;
    vm.runInNewContext(askRemoteScript("reload" as "back", 8, fresh()), { window: win });
    expect(messages()).toHaveLength(before);
    // No bridge (an iframe, Chromium's error page before injection): no answer, so the shell's timeout decides.
    expect(() => vm.runInNewContext(askRemoteScript("back", 9, fresh()), { window: {} })).not.toThrow();
  });

  it("parses only well-formed remote answers", () => {
    expect(parseShellMessage(JSON.stringify({ type: "remote-answer", id: 3, handled: true, nonce }), nonce)).toEqual({
      type: "remote-answer",
      id: 3,
      handled: true,
    });
    for (const bad of [{ id: "3", handled: true }, { id: 3, handled: "true" }, { id: 1.5, handled: true }, { handled: true }]) {
      expect(parseShellMessage(JSON.stringify({ type: "remote-answer", ...bad, nonce }), nonce)).toBeNull();
    }
    expect(askRemoteScript("back", 7.9, 1234.9)).toContain('askRemote("back",7,1234)');
  });

  it("passes on the page's ready signal, which carries nothing (tv-logo-reveal-plan L6)", () => {
    const { messages } = open(null);
    notifyTvScreenReady();
    expect(messages().at(-1)).toEqual({ type: "screen-ready" });
    expect(parseShellMessage(JSON.stringify({ type: "screen-ready", nonce: "x" }), nonce)).toBeNull();
  });

  it("never injects a value that isn't a plain venue id", () => {
    expect(bridgeScript('"};alert(1);//', nonce)).toContain("var venueId = null;");
  });

  it("ignores messages without the nonce or with bad values", () => {
    expect(parseShellMessage(JSON.stringify({ type: "clear-venue", nonce: "x" }), nonce)).toBeNull();
    expect(parseShellMessage(JSON.stringify({ type: "set-venue", venueId: "../x", nonce }), nonce)).toBeNull();
    expect(parseShellMessage(JSON.stringify({ type: "other", nonce }), nonce)).toBeNull();
    for (const data of ["null", "[]", "{", "x".repeat(5_000), undefined, 3]) expect(parseShellMessage(data, nonce)).toBeNull();
  });
});
