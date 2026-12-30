// @vitest-environment jsdom
import { createElement, forwardRef, useImperativeHandle, type ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The Vega shell's behavior (native-tv-vega/src/App.tsx) with the native modules faked: the repo doesn't install Amazon's
// packages. Pure rules are in tests/tv-vega-contract.test.ts.

const START = "https://hightopchallenge.com/tv-app";
const DISPLAY = "https://play.hightopchallenge.com/venue/v1/screen";
// The app draws the logo reveal, so every load skips the page's own.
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
  pictures: [] as Array<{ onLoad?: () => void; onError?: () => void }>,
  animations: [] as Array<{ toValue: number; duration: number; useNativeDriver: boolean }>,
  /** How long a new sound player takes to get ready. */
  playerInitMs: 0,
  players: [] as Array<{ play: () => void; pause: () => void; deinitialize: () => void; loop: boolean; src: string; currentTime: number }>,
}));

const box = ({ children }: { children?: ReactNode }) => createElement("div", null, children);

vi.mock("react-native", () => ({
  View: box,
  Text: box,
  Image: Object.assign(() => null, { resolveAssetSource: (asset: string) => ({ uri: `file:///pkg${asset}` }) }),
  Easing: { linear: (t: number) => t },
  Animated: (() => {
    const run = (config: { toValue: number; duration: number; useNativeDriver: boolean }) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      return {
        start: (done?: (result: { finished: boolean }) => void) => {
          native.animations.push(config);
          timer = setTimeout(() => done?.({ finished: true }), config.duration);
        },
        stop: () => clearTimeout(timer),
      };
    };
    return {
      Value: class {
        interpolate = () => 0;
        stopAnimation = () => undefined;
      },
      multiply: () => 0,
      timing: (_value: unknown, config: { toValue: number; duration: number; useNativeDriver: boolean }) => run(config),
      loop: (animation: unknown) => animation,
      View: box,
      Image: (props: { onLoad?: () => void; onError?: () => void }) => {
        native.pictures.push(props);
        return createElement("i", { "data-testid": "reveal-picture" });
      },
    };
  })(),
  TouchableOpacity: ({ children, onPress }: { children?: ReactNode; onPress?: () => void }) =>
    createElement("button", { onClick: onPress, "data-testid": onPress ? "button" : "catcher" }, children),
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
    initialize = async () => {
      if (native.playerInitMs > 0) await new Promise((resolve) => setTimeout(resolve, native.playerInitMs));
    };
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
/** The button goes down, or repeats while it's held. */
const hold = (eventType: string) => act(() => native.key({ eventType, eventKeyAction: 0 }));
const letGo = (eventType: string) => act(() => native.key({ eventType, eventKeyAction: 1 }));
const press = (eventType: string) => {
  hold(eventType);
  letGo(eventType);
};
const nonce = () => /var nonce = "([^"]+)"/.exec(web().injectedJavaScriptBeforeContentLoaded)?.[1];
const say = (message: Record<string, unknown>) =>
  act(() => web().onMessage(event({ data: JSON.stringify({ ...message, nonce: nonce() }) })));
/** The page answers the last question, as the injected bridge would. */
const answer = (handled: boolean) => say({ type: "remote-answer", id: asks().at(-1)?.id, handled });
const back = () => act(() => void native.back());

/** How long the cover's fade takes. */
const FADE = 384;
/** Back does nothing this long after the cover has gone. */
const BACK_GUARD = 600;
/** The app opened, with the logo reveal still up. */
const launch = async (stored: string | null = null) => {
  native.stored = stored;
  // A variable path: root tsc must not follow files whose packages the repo doesn't install.
  const entry = "@/native-tv-vega/src/App";
  const { App } = (await import(/* @vite-ignore */ entry)) as { App: () => ReactNode };
  render(createElement(App));
  await advance(0);
};
const covered = () => screen.queryAllByTestId("catcher").length > 0;
const picturesLoad = async () => {
  act(() => native.pictures.slice(-4).forEach((picture) => picture.onLoad?.()));
  // The two frames before the first movement.
  await advance(16);
  await advance(16);
};
const ready = () => say({ type: "screen-ready" });
/** The app open and the reveal over: pictures that fail don't hold a ready page back. OPENED ms have passed. */
const OPENED = FADE + BACK_GUARD;
const open = async (stored: string | null = null) => {
  await launch(stored);
  act(() => native.pictures.at(-1)?.onError?.());
  act(() => web().onLoadStart(event({ url: START })));
  ready();
  await advance(0);
  await advance(FADE);
  expect(covered()).toBe(false);
  await advance(BACK_GUARD);
};

beforeEach(() => {
  vi.useFakeTimers();
  native.mounts = 0;
  native.onRender.mockImplementation((props: unknown) => void (native.web = props));
  native.mountSpy.mockImplementation(() => (native.mounts += 1));
  native.players.length = 0;
  native.playerInitMs = 0;
  native.pictures.length = 0;
  native.animations.length = 0;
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
    expect(web().source.uri).toBe(START_SKIP);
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
    expect(web().source.uri).toBe(START_SKIP);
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
    native.players.length = 0;
    // Late, so it never meets the logo reveal's chime.
    await advance(30_000 - OPENED - 1);
    expect(native.players).toHaveLength(0);
    await advance(1);
    expect(native.players).toHaveLength(1);
    const [first] = native.players;
    expect(first).toMatchObject({ loop: true, src: expect.stringContaining("silence.mp3") });
    expect(first.play).toHaveBeenCalledOnce();
    act(() => native.state("background"));
    expect(first.pause).toHaveBeenCalledOnce();
    expect(first.deinitialize).toHaveBeenCalledOnce();
    await advance(10 * 60_000);
    expect(native.players).toHaveLength(1);
    act(() => native.state("active"));
    await advance(30_000);
    // The chime of the new appearance, freed again, then the loop.
    expect(native.players).toHaveLength(3);
    expect(native.players[1].deinitialize).toHaveBeenCalledOnce();
    expect(native.players[2]).toMatchObject({ loop: true });
  });

  it("restarts the loop when the page's sound stopped it, not while it plays", async () => {
    await open();
    native.players.length = 0;
    await advance(30_000 - OPENED);
    for (let check = 1; check <= 4; check += 1) {
      native.players[0].currentTime = check * 30;
      await advance(30_000);
    }
    expect(native.players).toHaveLength(1);
    // A game sound took the audio focus for good: the time stands still.
    await advance(30_000);
    expect(native.players).toHaveLength(2);
    expect(native.players[0].deinitialize).toHaveBeenCalledOnce();
    expect(native.players[1].play).toHaveBeenCalledOnce();
  });

  it("never starts the loop when the app left the screen first", async () => {
    await open();
    native.players.length = 0;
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
    await launch();
    expect(native.web).toBeNull();
    expect(covered()).toBe(true);
    await advance(2_000);
    expect(lastLoad()).toBe(START_SKIP);
    fake.default.getItem = original;
  });
});

// docs/tv-logo-reveal-plan.md Phase 4. The rules themselves: tests/tv-vega-reveal.test.ts.
describe("Vega logo reveal", () => {
  /** Opened, moving, its first page up and ready. */
  const playing = async () => {
    await launch("venue_1");
    await picturesLoad();
    finish(DISPLAY);
    ready();
  };
  const moves = () => native.animations.filter(({ duration }) => duration === 2_500).length;
  const leaveAndReturn = async (awayMs: number) => {
    act(() => native.state("background"));
    expect(covered()).toBe(true);
    await advance(awayMs);
    act(() => native.state("active"));
  };

  it("covers the screen from the first render, plays once the pictures and the page view exist, then goes", async () => {
    await launch();
    expect(covered()).toBe(true);
    expect(web().hasTVPreferredFocus).toBe(false);
    expect(moves()).toBe(0);
    await picturesLoad();
    expect(moves()).toBe(1);
    finish(DISPLAY);
    ready();
    await advance(2_499);
    expect(native.animations.at(-1)?.duration).toBe(2_500);
    await advance(1);
    expect(native.animations.at(-1)).toMatchObject({ toValue: 0, duration: 350 });
    expect(covered()).toBe(true);
    await advance(FADE);
    expect(covered()).toBe(false);
    expect(web().hasTVPreferredFocus).toBe(true);
    expect(native.animations.every((animation) => animation.useNativeDriver)).toBe(true);
  });

  it("plays again whenever the app comes back, and a short trip keeps the page's ready", async () => {
    await playing();
    await advance(2_500 + FADE);
    for (const [ms, times] of [[5_000, 2], [306_000, 3]] as const) {
      await leaveAndReturn(ms);
      await picturesLoad();
      expect(moves()).toBe(times);
      if (ms > 300_000) {
        // Away 5 minutes: the page reloads underneath, so its old "ready" is gone.
        await advance(5_000);
        expect(covered()).toBe(true);
        finish(DISPLAY);
        ready();
        await advance(0);
        await advance(FADE);
      } else {
        await advance(2_500 + FADE);
      }
      expect(covered()).toBe(false);
    }
  });

  it("doesn't play for Reload, Change venue or a retry", async () => {
    await open("venue_1");
    finish(DISPLAY);
    for (const choice of ["Reload", "Change venue"]) {
      press("menu");
      answer(false);
      fireEvent.click(screen.getByText(choice));
      expect(covered()).toBe(false);
    }
    act(() => web().onError(event({ url: START, code: -2 })));
    await advance(2_000);
    expect(covered()).toBe(false);
  });

  it("ignores a ready from the page before the new one has started", async () => {
    await playing();
    await advance(2_500 + FADE);
    await leaveAndReturn(306_000);
    await picturesLoad();
    ready();
    await advance(5_000);
    expect(covered()).toBe(true);
  });

  it("lifts 4 s after loading if the page never signals, and after 15 s whatever happens", async () => {
    await launch();
    await picturesLoad();
    finish(DISPLAY);
    await advance(3_999);
    expect(native.animations.some(({ duration }) => duration === 350)).toBe(false);
    await advance(1);
    await advance(FADE);
    expect(covered()).toBe(false);
    cleanup();
    native.pictures.length = 0;
    await launch();
    await advance(14_999);
    expect(covered()).toBe(true);
    await advance(1);
    await advance(FADE);
    expect(covered()).toBe(false);
  });

  it("pictures that never load don't hold a ready page back for long", async () => {
    await launch();
    finish(DISPLAY);
    ready();
    await advance(2_499);
    expect(covered()).toBe(true);
    await advance(2);
    await advance(FADE);
    expect(covered()).toBe(false);
    expect(moves()).toBe(0);
  });

  it("plays in full with no network, then shows Can't connect.", async () => {
    await launch();
    await picturesLoad();
    act(() => web().onError(event({ url: START, code: -2 })));
    expect(offlineShown()).toBe(false);
    await advance(2_499);
    expect(offlineShown()).toBe(false);
    await advance(1);
    expect(offlineShown()).toBe(true);
    // The cover stays under it, frozen; the page behind may be an error page.
    expect(native.animations.at(-1)).toMatchObject({ toValue: 1, duration: 350 });
    await advance(FADE);
    press("select");
    expect(loads()).toHaveLength(3);
  });

  it("a press over a ready page only ends the reveal; the next one is the page's", async () => {
    for (const end of [() => press("select"), back]) {
      await playing();
      press("volume_up");
      press("focus");
      await advance(500);
      expect(native.animations.some(({ duration }) => duration === 350)).toBe(false);
      end();
      await advance(0);
      await advance(FADE);
      expect(covered()).toBe(false);
      expect(asks()).toEqual([]);
      expect(native.exitApp).not.toHaveBeenCalled();
      await advance(BACK_GUARD);
      back();
      expect(asks()).toHaveLength(1);
      cleanup();
      native.inject.mockClear();
      native.animations.length = 0;
    }
  });

  it("before the page is ready, Back leaves the app and nothing else does anything", async () => {
    await launch();
    await picturesLoad();
    press("select");
    press("menu");
    expect(asks()).toEqual([]);
    expect(screen.queryByText("Reload")).toBeNull();
    expect(native.exitApp).not.toHaveBeenCalled();
    back();
    expect(native.exitApp).toHaveBeenCalledOnce();
  });

  it("rings the chime on its cue, frees the player, and is over long before keep-awake starts", async () => {
    await playing();
    expect(native.players).toHaveLength(1);
    const [chime] = native.players;
    expect(chime.src).toContain("htc_reveal_chime_v1.m4a");
    await advance(1_679);
    expect(chime.play).not.toHaveBeenCalled();
    await advance(1);
    expect(chime.play).toHaveBeenCalledOnce();
    await advance(2_000);
    expect(chime.deinitialize).toHaveBeenCalledOnce();
    await advance(20_000);
    expect(native.players).toHaveLength(1);
  });

  it("frees a player that got ready after its cue, without a sound", async () => {
    native.playerInitMs = 1_800;
    await playing();
    await advance(2_000);
    expect(native.players).toHaveLength(1);
    expect(native.players[0].play).not.toHaveBeenCalled();
    expect(native.players[0].deinitialize).toHaveBeenCalledOnce();
  });

  it("a button held past the end of the logo does nothing, and the page gets the remote when it's let go", async () => {
    for (const button of ["menu", "select"]) {
      await playing();
      hold(button);
      await advance(0);
      for (let repeat = 0; repeat < 5; repeat += 1) {
        await advance(200);
        hold(button);
      }
      // The logo itself is gone; only the remote is still kept from the page.
      expect(screen.queryAllByTestId("reveal-picture")).toHaveLength(0);
      expect(asks()).toEqual([]);
      expect(web().hasTVPreferredFocus).toBe(false);
      expect(covered()).toBe(true);
      letGo(button);
      expect(web().hasTVPreferredFocus).toBe(true);
      expect(covered()).toBe(false);
      press("menu");
      expect(asks()).toHaveLength(1);
      cleanup();
      native.inject.mockClear();
    }
  });

  it("a release that never comes gives the page the remote after 5 s", async () => {
    await playing();
    hold("select");
    await advance(4_999);
    expect(web().hasTVPreferredFocus).toBe(false);
    await advance(1);
    expect(web().hasTVPreferredFocus).toBe(true);
    expect(covered()).toBe(false);
  });

  it("forgets a held button when the app leaves the screen", async () => {
    await playing();
    hold("menu");
    await leaveAndReturn(1_000);
    await picturesLoad();
    await advance(2_500 + FADE);
    expect(covered()).toBe(false);
    hold("menu");
    expect(asks()).toHaveLength(1);
  });

  it("a held button never keeps the focus from Can't connect.", async () => {
    await launch();
    await picturesLoad();
    act(() => web().onError(event({ url: START, code: -2 })));
    await advance(2_000);
    hold("select");
    await advance(500 + FADE);
    expect(offlineShown()).toBe(true);
    expect(covered()).toBe(false);
    const before = loads().length;
    hold("select");
    expect(loads()).toHaveLength(before);
    letGo("select");
    press("select");
    expect(loads()).toHaveLength(before + 1);
  });

  it("a Back as the logo ends doesn't leave the app; a later one is the page's", async () => {
    await playing();
    await advance(2_500 + FADE);
    await advance(300);
    expect(native.back()).toBe(true);
    expect(asks()).toEqual([]);
    expect(native.exitApp).not.toHaveBeenCalled();
    await advance(400);
    back();
    expect(asks()).toHaveLength(1);
  });

  it("never rings after the app left or the reveal was ended early", async () => {
    for (const stop of [() => act(() => native.state("background")), () => press("select")]) {
      native.players.length = 0;
      await playing();
      stop();
      await advance(5_000);
      expect(native.players[0].play).not.toHaveBeenCalled();
      expect(native.players[0].deinitialize).toHaveBeenCalledOnce();
      cleanup();
    }
  });
});
