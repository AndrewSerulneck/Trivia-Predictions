// @vitest-environment jsdom
import { createElement, forwardRef, useImperativeHandle, type ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The Vega shell's behavior (native-tv-vega/src/App.tsx) with the native modules faked: the repo doesn't install Amazon's
// packages. Pure rules are in tests/tv-vega-contract.test.ts.

const START = "https://hightopchallenge.com/tv-app";
const DISPLAY = "https://play.hightopchallenge.com/venue/v1/screen";
// D4: every load but the app being opened skips the intro.
const START_SKIP = `${START}?intro=skip`;
const DISPLAY_SKIP = `${DISPLAY}?intro=skip`;

type WebProps = Record<string, unknown> & {
  source: { uri: string };
  hasTVPreferredFocus: boolean;
  injectedJavaScriptBeforeContentLoaded: string;
  onLoadStart: (event: unknown) => void;
  onLoad: (event: unknown) => void;
  onError: (event: unknown) => void;
  onHttpError: (event: unknown) => void;
  onSslError: (error: unknown, callback: unknown) => void;
  onMessage: (event: unknown) => void;
  onShouldStartLoadWithRequest: (request: { url: string }) => boolean;
};

const native = vi.hoisted(() => ({
  web: null as unknown,
  mounts: 0,
  mountSpy: vi.fn(),
  inject: vi.fn(),
  onRender: vi.fn(),
  goBack: vi.fn(),
  exitApp: vi.fn(),
  back: (() => false) as () => boolean,
  key: (() => undefined) as (event: { eventType: string; eventKeyAction?: number }) => void,
  state: (() => undefined) as (state: string) => void,
  net: (() => undefined) as (state: { isConnected: boolean | null }) => void,
  stored: null as string | null,
  setItem: vi.fn(async (_key: string, _value: string) => undefined),
  removeItem: vi.fn(async (_key: string) => undefined),
  players: [] as Array<{ play: () => void; pause: () => void; deinitialize: () => void; loop: boolean; src: string; currentTime: number }>,
}));

const box = ({ children }: { children?: ReactNode }) => createElement("div", null, children);

vi.mock("react-native", () => ({
  View: box,
  Text: box,
  Image: Object.assign(() => null, { resolveAssetSource: () => ({ uri: "file:///pkg/assets/silence.mp3" }) }),
  TouchableOpacity: ({ children, onPress }: { children?: ReactNode; onPress: () => void }) =>
    createElement("button", { onClick: onPress }, children),
  useWindowDimensions: () => ({ width: 960, height: 540 }),
  StyleSheet: { create: (styles: unknown) => styles, absoluteFillObject: {} },
}));

vi.mock("@amazon-devices/react-native-kepler", () => {
  const subscription = { remove: () => undefined };
  const appState = { addAppStateListener: (_name: string, cb: typeof native.state) => ((native.state = cb), subscription) };
  const backHandler = {
    exitApp: native.exitApp,
    addEventListener: (_name: string, cb: typeof native.back) => ((native.back = cb), subscription),
  };
  return {
    TVFocusGuideView: box,
    useKeplerAppStateManager: () => appState,
    useKeplerBackHandler: () => backHandler,
    useTVEventHandler: (cb: typeof native.key) => {
      native.key = cb;
    },
  };
});

vi.mock("@amazon-devices/webview", async () => {
  const React = await import("react");
  const WebView = forwardRef((props: Record<string, unknown>, ref) => {
    native.onRender(props);
    useImperativeHandle(ref, () => ({ goBack: native.goBack, injectJavaScript: native.inject }));
    React.useEffect(() => void native.mountSpy(), []);
    return null;
  });
  WebView.displayName = "WebView";
  return { WebView };
});

vi.mock("@amazon-devices/react-native-async-storage__async-storage", () => ({
  default: { getItem: async () => native.stored, setItem: native.setItem, removeItem: native.removeItem },
}));

vi.mock("@amazon-devices/keplerscript-netmgr-lib", () => ({
  addEventListener: (cb: typeof native.net) => ((native.net = cb), () => undefined),
}));

vi.mock("@amazon-devices/react-native-w3cmedia", () => ({
  AudioPlayer: class {
    loop = false;
    src = "";
    currentTime = 0;
    initialize = async () => undefined;
    play = vi.fn(async () => undefined);
    pause = vi.fn();
    deinitialize = vi.fn(async () => undefined);
    constructor() {
      native.players.push(this);
    }
  },
}));

const web = () => native.web as WebProps;
const injected = (): string[] => native.inject.mock.calls.map(([js]) => String(js));
/** Every load the shell asked for: the first through `source`, the rest injected. */
const loads = (): string[] => [
  web().source.uri,
  ...injected().flatMap((js) => {
    const target = /^location\.replace\((.+)\);true;$/.exec(js)?.[1];
    return target ? [JSON.parse(target) as string] : [];
  }),
];
/** Every Back / ☰ question put to the page, oldest first. */
const askCalls = (): Array<{ button: string; id: number; deadline: number }> =>
  injected().flatMap((js) => {
    const match = /b\.askRemote\("(back|menu)",(\d+),(\d+)\)/.exec(js);
    return match ? [{ button: match[1], id: Number(match[2]), deadline: Number(match[3]) }] : [];
  });
const asks = (): Array<{ button: string; id: number }> => askCalls().map(({ button, id }) => ({ button, id }));
const lastLoad = () => loads().at(-1);
const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const event = (fields: Record<string, unknown>) => ({ nativeEvent: fields });
const finish = (url: string) =>
  act(() => {
    web().onLoadStart(event({ url }));
    web().onLoad(event({ url }));
  });
const offlineShown = () => screen.queryByText("Can't connect.") !== null;
const press = (eventType: string) => act(() => native.key({ eventType, eventKeyAction: 0 }));
const nonce = () => /var nonce = "([^"]+)"/.exec(web().injectedJavaScriptBeforeContentLoaded)?.[1];
const say = (message: Record<string, unknown>) =>
  act(() => web().onMessage(event({ data: JSON.stringify({ ...message, nonce: nonce() }) })));
/** The page answers the last question, as the injected bridge would. */
const answer = (handled: boolean) => say({ type: "remote-answer", id: asks().at(-1)?.id, handled });
const back = () => act(() => void native.back());

const open = async (stored: string | null = null) => {
  native.stored = stored;
  // A variable path: root tsc must not follow files whose packages the repo doesn't install.
  const entry = "@/native-tv-vega/src/App";
  const { App } = (await import(/* @vite-ignore */ entry)) as { App: () => ReactNode };
  render(createElement(App));
  await advance(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  native.mounts = 0;
  native.onRender.mockImplementation((props: unknown) => void (native.web = props));
  native.mountSpy.mockImplementation(() => (native.mounts += 1));
  native.players.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const mock of [native.goBack, native.inject, native.exitApp, native.setItem, native.removeItem]) mock.mockClear();
});

describe("Vega shell", () => {
  it("opens /tv-app with the remembered venue already in the bridge", async () => {
    await open("venue_1");
    expect(web().source.uri).toBe(START);
    expect(web().injectedJavaScriptBeforeContentLoaded).toContain('var venueId = "venue_1";');
  });

  it("remembers and forgets the venue from the page", async () => {
    await open();
    say({ type: "set-venue", venueId: "venue_2" });
    expect(native.setItem).toHaveBeenCalledWith("venue_id", "venue_2");
    say({ type: "clear-venue" });
    expect(native.removeItem).toHaveBeenCalledWith("venue_id");
  });

  it("blocks foreign and partner pages", async () => {
    await open();
    expect(web().onShouldStartLoadWithRequest({ url: DISPLAY })).toBe(true);
    expect(web().onShouldStartLoadWithRequest({ url: "https://example.com/" })).toBe(false);
    expect(web().onShouldStartLoadWithRequest({ url: "https://hightopchallenge.com/owner" })).toBe(false);
  });

  it("a 5xx shows Can't connect., keeps it through the late finish, and retries at 2, 4, 8 s until a good load", async () => {
    await open();
    const fail = () =>
      act(() => {
        web().onHttpError(event({ url: START, statusCode: 503, isMainFrame: true }));
        web().onLoadStart(event({ url: START }));
        web().onLoad(event({ url: START }));
      });
    fail();
    expect(offlineShown()).toBe(true);
    expect(web().hasTVPreferredFocus).toBe(false);
    for (const delay of [2_000, 4_000, 8_000]) {
      const before = loads().length;
      await advance(delay - 1);
      expect(loads().length).toBe(before);
      await advance(1);
      expect(loads().length).toBe(before + 1);
      fail();
    }
    await advance(16_000);
    finish(START);
    expect(offlineShown()).toBe(false);
  });

  it("ignores subresource, 404 and frame errors; a certificate error on the page is never passed", async () => {
    await open();
    finish(START);
    act(() => {
      web().onError(event({ url: "https://cdn.example/x.png", code: -2 }));
      web().onHttpError(event({ url: START, statusCode: 404, isMainFrame: true }));
      web().onHttpError(event({ url: START, statusCode: 503, isMainFrame: false }));
    });
    expect(offlineShown()).toBe(false);
    const callback = { proceed: vi.fn(), cancel: vi.fn() };
    act(() => web().onSslError({ url: START, code: 1 }, callback));
    expect(callback.proceed).not.toHaveBeenCalled();
    expect(callback.cancel).toHaveBeenCalledOnce();
    expect(offlineShown()).toBe(true);
  });

  it("a Wi-Fi loss shows after 10 s and recovers at once; a blip or an unknown state doesn't show", async () => {
    await open();
    finish(DISPLAY);
    act(() => native.net({ isConnected: false }));
    await advance(9_999);
    act(() => native.net({ isConnected: true }));
    act(() => native.net({ isConnected: null }));
    await advance(20_000);
    expect(offlineShown()).toBe(false);
    act(() => native.net({ isConnected: false }));
    await advance(10_000);
    expect(offlineShown()).toBe(true);
    act(() => native.net({ isConnected: true }));
    expect(lastLoad()).toBe(DISPLAY_SKIP);
    finish(DISPLAY);
    expect(offlineShown()).toBe(false);
  });

  it("OK retries even when the page has the focus, once per press", async () => {
    await open();
    act(() => web().onError(event({ url: START, code: -2 })));
    const before = loads().length;
    press("select");
    fireEvent.click(screen.getByText("Retry"));
    expect(loads().length).toBe(before + 1);
  });

  it("makes no request in the background and picks up on return", async () => {
    await open();
    act(() => web().onError(event({ url: START, code: -2 })));
    act(() => native.state("background"));
    const before = loads().length;
    await advance(10 * 60_000);
    expect(loads().length).toBe(before);
    act(() => native.state("active"));
    expect(loads().length).toBe(before + 1);
  });

  it("an error that arrives in the background schedules nothing", async () => {
    await open();
    act(() => native.state("background"));
    act(() => web().onError(event({ url: START, code: -2 })));
    const before = loads().length;
    await advance(10 * 60_000);
    expect(loads().length).toBe(before);
    act(() => native.state("active"));
    expect(loads().length).toBe(before + 1);
  });

  it("reloads the page it was on after 5 minutes away, not after a short trip", async () => {
    await open();
    finish(DISPLAY);
    for (const [ms, added] of [[60_000, 0], [300_000, 1]] as const) {
      const before = loads().length;
      act(() => native.state("background"));
      await advance(ms);
      act(() => native.state("active"));
      expect(loads().length).toBe(before + added);
    }
    expect(lastLoad()).toBe(DISPLAY_SKIP);
  });

  it("Back exits from Connect, the display and Can't connect., and leaves Try demo", async () => {
    await open();
    finish(START);
    say({ type: "location", url: `${START}/demo`, depth: 2 });
    expect(native.back()).toBe(true);
    answer(false);
    expect(native.goBack).toHaveBeenCalledOnce();
    expect(native.exitApp).not.toHaveBeenCalled();
    // A demo page with no history (reloaded) goes to the start page instead of nowhere.
    say({ type: "location", url: `${START}/demo`, depth: 1 });
    back();
    answer(false);
    expect(lastLoad()).toBe(START_SKIP);
    finish(DISPLAY);
    expect(native.back()).toBe(true);
    answer(false);
    expect(native.exitApp).toHaveBeenCalledOnce();
  });

  it("Menu offers Change venue and Reload; Back closes it", async () => {
    await open("venue_1");
    finish(DISPLAY);
    press("menu");
    answer(false);
    expect(screen.queryByText("Reload")).not.toBeNull();
    const asked = asks().length;
    back();
    expect(asks().length).toBe(asked);
    expect(screen.queryByText("Reload")).toBeNull();
    expect(native.exitApp).not.toHaveBeenCalled();
    press("menu");
    answer(false);
    fireEvent.click(screen.getByText("Reload"));
    expect(lastLoad()).toBe(DISPLAY_SKIP);
    press("menu");
    answer(false);
    fireEvent.click(screen.getByText("Change venue"));
    expect(lastLoad()).toBe(`${START}?change=1&intro=skip`);
    expect(native.removeItem).toHaveBeenCalledWith("venue_id");
    expect(web().injectedJavaScriptBeforeContentLoaded).toContain("var venueId = null;");
  });

  it("keeps one WebView for life: a second one makes Vega's renderer service kill the app", async () => {
    await open("venue_1");
    for (let round = 0; round < 3; round += 1) {
      act(() => web().onError(event({ url: START, code: -2 })));
      await advance(30_000);
    }
    act(() => native.net({ isConnected: false }));
    act(() => native.net({ isConnected: true }));
    finish(START);
    press("menu");
    answer(false);
    fireEvent.click(screen.getByText("Reload"));
    press("menu");
    answer(false);
    fireEvent.click(screen.getByText("Change venue"));
    expect(native.mounts).toBe(1);
    expect(web().source.uri).toBe(START);
    expect(loads().length).toBeGreaterThan(4);
    // The next page must get the venue as it is now.
    expect(web().injectedJavaScriptBeforeContentLoaded).toContain("var venueId = null;");
    say({ type: "set-venue", venueId: "venue_2" });
    expect(web().injectedJavaScriptBeforeContentLoaded).toContain('var venueId = "venue_2";');
  });

  it("Back and ☰ go to the page first; what it handles, the shell leaves alone (D7)", async () => {
    await open("venue_1");
    finish(DISPLAY);
    expect(native.back()).toBe(true);
    expect(asks()).toEqual([{ button: "back", id: 1 }]);
    answer(true);
    await advance(1_000);
    expect(native.exitApp).not.toHaveBeenCalled();
    press("menu");
    expect(asks().at(-1)).toEqual({ button: "menu", id: 2 });
    answer(true);
    await advance(1_000);
    expect(screen.queryByText("Reload")).toBeNull();
  });

  it("a page that doesn't answer within 1 s gets the shell's own action; a late answer changes nothing", async () => {
    await open();
    finish(DISPLAY);
    back();
    // The page is told when the shell stops waiting, so a late page never acts too (Phase 9.4, F1).
    expect(askCalls().at(-1)?.deadline).toBe(Date.now() + 1_000);
    await advance(999);
    expect(native.exitApp).not.toHaveBeenCalled();
    await advance(1);
    expect(native.exitApp).toHaveBeenCalledOnce();
    answer(true);
    press("menu");
    await advance(1_000);
    expect(screen.queryByText("Reload")).not.toBeNull();
    answer(false);
    expect(native.exitApp).toHaveBeenCalledOnce();
  });

  it("one question at a time: a second press while asking is dropped", async () => {
    await open();
    finish(DISPLAY);
    back();
    back();
    press("menu");
    expect(asks()).toHaveLength(1);
    answer(false);
    expect(native.exitApp).toHaveBeenCalledOnce();
    expect(screen.queryByText("Reload")).toBeNull();
  });

  it("an answer without the nonce or for another question is ignored", async () => {
    await open();
    finish(DISPLAY);
    back();
    act(() => web().onMessage(event({ data: JSON.stringify({ type: "remote-answer", id: 1, handled: true, nonce: "x" }) })));
    say({ type: "remote-answer", id: 99, handled: true });
    await advance(1_000);
    expect(native.exitApp).toHaveBeenCalledOnce();
  });

  it("Can't connect. never asks the page: Back exits, ☰ opens the menu", async () => {
    await open();
    act(() => web().onError(event({ url: START, code: -2 })));
    press("menu");
    expect(screen.queryByText("Reload")).not.toBeNull();
    back();
    expect(screen.queryByText("Reload")).toBeNull();
    back();
    expect(native.exitApp).toHaveBeenCalledOnce();
    expect(asks()).toEqual([]);
  });

  it("leaving the screen drops an open question", async () => {
    await open();
    finish(DISPLAY);
    back();
    act(() => native.state("background"));
    await advance(1_000);
    expect(native.exitApp).not.toHaveBeenCalled();
  });

  it("a load replaced by a newer one (ERR_ABORTED) isn't a failure", async () => {
    await open();
    act(() => web().onError(event({ url: START, code: -3 })));
    expect(offlineShown()).toBe(false);
  });

  it("plays the silent keep-awake loop only while on screen", async () => {
    await open();
    // Late, so it never takes the audio focus from the intro stinger.
    await advance(29_999);
    expect(native.players).toHaveLength(0);
    await advance(1);
    expect(native.players).toHaveLength(1);
    const [first] = native.players;
    expect(first).toMatchObject({ loop: true, src: "/pkg/assets/silence.mp3" });
    expect(first.play).toHaveBeenCalledOnce();
    act(() => native.state("background"));
    expect(first.pause).toHaveBeenCalledOnce();
    expect(first.deinitialize).toHaveBeenCalledOnce();
    await advance(10 * 60_000);
    expect(native.players).toHaveLength(1);
    act(() => native.state("active"));
    await advance(30_000);
    expect(native.players).toHaveLength(2);
  });

  it("restarts the loop when the page's sound stopped it, not while it plays", async () => {
    await open();
    await advance(30_000);
    for (let check = 1; check <= 4; check += 1) {
      native.players[0].currentTime = check * 30;
      await advance(30_000);
    }
    expect(native.players).toHaveLength(1);
    // The intro took the audio focus for good: the time stands still.
    await advance(30_000);
    expect(native.players).toHaveLength(2);
    expect(native.players[0].deinitialize).toHaveBeenCalledOnce();
    expect(native.players[1].play).toHaveBeenCalledOnce();
  });

  it("never starts the loop when the app left the screen first", async () => {
    await open();
    await advance(29_000);
    act(() => native.state("background"));
    await advance(60_000);
    expect(native.players).toHaveLength(0);
  });

  it("still opens when storage never answers", async () => {
    const hang = vi.fn(() => new Promise<string | null>(() => undefined));
    const storage = "@amazon-devices/react-native-async-storage__async-storage";
    const fake = (await import(/* @vite-ignore */ storage)) as { default: { getItem: () => Promise<string | null> } };
    const original = fake.default.getItem;
    fake.default.getItem = hang;
    native.web = null;
    await open();
    expect(native.web).toBeNull();
    await advance(2_000);
    expect(lastLoad()).toBe(START);
    fake.default.getItem = original;
  });
});
