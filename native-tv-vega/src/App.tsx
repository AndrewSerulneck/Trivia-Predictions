import * as NetInfo from "@amazon-devices/keplerscript-netmgr-lib";
import AsyncStorage from "@amazon-devices/react-native-async-storage__async-storage";
import { useKeplerAppStateManager, useKeplerBackHandler, useTVEventHandler } from "@amazon-devices/react-native-kepler";
import { WebView } from "@amazon-devices/webview";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { askRemoteScript, bridgeScript, createNonce, navigateScript, parseShellMessage } from "./bridge";
import { APP_VERSION, SITE_HOSTS, START_URL } from "./config";
import { useKeepAwake } from "./keepAwake";
import { LogoReveal } from "./LogoReveal";
import { MainFrameLoad } from "./mainFrameLoad";
import {
  allowsPage,
  allowsRequest,
  backActionFor,
  changeVenueUrl,
  ERR_ABORTED,
  isServerOutage,
  isStaleAfterBackground,
  isStorableVenueId,
  NETWORK_LOSS_GRACE_MS,
  REMOTE_ANSWER_TIMEOUT_MS,
  type RemoteButton,
  retryDelayMs,
  tvUserAgent,
  withIntroSkipped,
} from "./policy";
import { REVEAL_FADE_MS } from "./revealTimeline";
import { CANVAS, FocusCatcher, MenuScreen, OfflineScreen } from "./Screens";
import { stopTimer } from "./timer";
import { useRevealCover } from "./useRevealCover";

// Hightop Challenge TV for Vega OS (docs/fire-tv-app-plan.md Phase 13): the same thin shell as native-tv/'s
// MainActivity.kt. One full-screen WebView on /tv-app; every screen is a page on the website (plan D5).

const VENUE_KEY = "venue_id";
/** Storage that never answers must not keep the TV blank. */
const STORAGE_TIMEOUT_MS = 2_000;
/** A press can arrive twice (the focused button and the key event). */
const PRESS_GUARD_MS = 600;
/** Buttons the logo reveal keeps from the shell. Not volume, and not the focus changes that arrive as events too. */
const REVEAL_BUTTONS: ReadonlySet<string> = new Set([
  "select", "enter", "up", "down", "left", "right", "menu", "context_menu", "playpause", "skip_backward", "skip_forward",
]);

type WebViewHandle = React.ElementRef<typeof WebView> & { injectJavaScript: (script: string) => void };
/** The first load goes through `source`, later ones (a new `id`) through `location.replace`. */
type Page = { url: string; id: number };
/** A Back / ☰ press the page is being asked about; `ownAction` runs if it doesn't handle it. */
type RemoteQuestion = { id: number; timer: ReturnType<typeof setTimeout>; ownAction: () => void };

/**
 * One WebView for the app's life, never a second one: while the first one's renderer is still stopping, Vega can't start
 * another and Chromium ends the app ("RendererService died, killing browser process").
 */
// The app draws the logo reveal; the page never plays its own.
const SOURCE = { uri: withIntroSkipped(START_URL) };

const readVenueId = async (): Promise<string | null> => {
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), STORAGE_TIMEOUT_MS));
    const stored = await Promise.race([AsyncStorage.getItem(VENUE_KEY), timeout]);
    return isStorableVenueId(stored) ? stored : null;
  } catch {
    return null;
  }
};

const writeVenueId = (venueId: string | null): void => {
  const write = venueId === null ? AsyncStorage.removeItem(VENUE_KEY) : AsyncStorage.setItem(VENUE_KEY, venueId);
  // The page's own localStorage still remembers it.
  write.catch(() => undefined);
};

export const App = () => {
  const appState = useKeplerAppStateManager();
  const backHandler = useKeplerBackHandler();
  const webRef = useRef<WebViewHandle>(null);
  const nonce = useRef(createNonce()).current;

  const [page, setPage] = useState<Page | null>(null);
  const [venueId, setVenueId] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState(true);

  // Read by callbacks that outlive a render.
  const shell = useRef({
    load: new MainFrameLoad(),
    pendingUrl: START_URL,
    currentUrl: START_URL,
    historyDepth: 1,
    attempt: 0,
    connected: true,
    offline: false,
    menuOpen: false,
    paused: false,
    pausedAtMs: 0,
    lastPressMs: 0,
    remoteId: 0,
    remote: null as RemoteQuestion | null,
    retryTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    lostTimer: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;

  const { phase: revealPhase, appearance, holding, actions: reveal } = useRevealCover();
  /** Nothing under the cover shows, "Can't connect." included. */
  const covered = revealPhase === "up" || revealPhase === "parked";
  /** The page gets no button while the cover is there, or while one pressed under it is still down. */
  const keepsFocus = covered || (!offline && !menuOpen && (revealPhase === "lifting" || holding));

  useKeepAwake(active);

  const showOverlay = useCallback((visible: boolean) => {
    shell.offline = visible;
    setOffline(visible);
    reveal.offline(visible);
  }, [reveal, shell]);

  const showMenu = useCallback((visible: boolean) => {
    shell.menuOpen = visible;
    setMenuOpen(visible);
  }, [shell]);

  const load = useCallback((rawUrl: string) => {
    const url = withIntroSkipped(rawUrl);
    stopTimer(shell.retryTimer);
    shell.pendingUrl = url;
    shell.currentUrl = url;
    shell.historyDepth = 1;
    shell.load.begin(url);
    reveal.pageLoading();
    setPage((previous) => ({ url, id: (previous?.id ?? 0) + 1 }));
  }, [reveal, shell]);

  // After the render, so the new page gets the new bridge script. Works on Chromium's own error page too.
  useEffect(() => {
    if (page && page.id > 1) webRef.current?.injectJavaScript(navigateScript(page.url));
  }, [page]);

  const showOffline = useCallback((failedUrl: string) => {
    shell.load.onFailed();
    // Vega may report the last allowed URL or none; never retry something the shell wouldn't open.
    if (allowsPage(failedUrl, SITE_HOSTS)) shell.pendingUrl = failedUrl;
    stopTimer(shell.retryTimer);
    if (!shell.paused) {
      shell.retryTimer = setTimeout(() => load(shell.pendingUrl), retryDelayMs(shell.attempt));
      shell.attempt += 1;
    }
    showOverlay(true);
  }, [load, shell, showOverlay]);

  const hideOffline = useCallback(() => {
    stopTimer(shell.retryTimer);
    shell.attempt = 0;
    showOverlay(false);
  }, [shell, showOverlay]);

  const watchForLoss = useCallback(() => {
    stopTimer(shell.lostTimer);
    if (shell.paused || shell.connected) return;
    shell.lostTimer = setTimeout(() => {
      if (!shell.connected && !shell.paused) showOffline(shell.currentUrl);
    }, NETWORK_LOSS_GRACE_MS);
  }, [shell, showOffline]);

  const pressGuard = useCallback((): boolean => {
    const now = Date.now();
    if (now - shell.lastPressMs < PRESS_GUARD_MS) return false;
    shell.lastPressMs = now;
    return true;
  }, [shell]);

  const retryPressed = useCallback(() => {
    if (!pressGuard()) return;
    shell.attempt = 0;
    load(shell.pendingUrl);
  }, [load, pressGuard, shell]);

  const settleRemote = useCallback((id: number, handled: boolean) => {
    const question = shell.remote;
    if (!question || question.id !== id) return;
    stopTimer(question.timer);
    shell.remote = null;
    if (!handled) question.ownAction();
  }, [shell]);

  const cancelRemote = useCallback(() => {
    stopTimer(shell.remote?.timer);
    shell.remote = null;
  }, [shell]);

  /**
   * The page gets the first say on Back and ☰ (docs/tv-remote-control-plan.md D7). No hooks, `false`, or no answer within
   * REMOTE_ANSWER_TIMEOUT_MS: the shell's own action, so old and new site versions both work. The page is told the
   * deadline, so one asked late leaves the press to the shell rather than act as well (F1). One question at a time;
   * a press while one is open is dropped.
   */
  const askPage = useCallback((button: RemoteButton, ownAction: () => void) => {
    if (shell.remote) return;
    shell.remoteId += 1;
    const id = shell.remoteId;
    const timer = setTimeout(() => {
      console.warn("[HightopTV] No answer from the page for", button);
      settleRemote(id, false);
    }, REMOTE_ANSWER_TIMEOUT_MS);
    shell.remote = { id, timer, ownAction };
    webRef.current?.injectJavaScript(askRemoteScript(button, id, Date.now() + REMOTE_ANSWER_TIMEOUT_MS));
  }, [settleRemote, shell]);

  const changeVenue = useCallback(() => {
    showMenu(false);
    // The app's copy first; `?change=1` makes the page forget its localStorage copy too.
    setVenueId(null);
    writeVenueId(null);
    shell.attempt = 0;
    load(changeVenueUrl(START_URL));
  }, [load, shell, showMenu]);

  const reload = useCallback(() => {
    showMenu(false);
    shell.attempt = 0;
    load(shell.offline ? shell.pendingUrl : shell.currentUrl);
  }, [load, shell, showMenu]);

  // First open: the remembered venue must be known before the page runs.
  useEffect(() => {
    let mounted = true;
    void readVenueId().then((stored) => {
      if (!mounted) return;
      setVenueId(stored);
      load(START_URL);
    });
    return () => {
      mounted = false;
      stopTimer(shell.retryTimer);
      stopTimer(shell.lostTimer);
      stopTimer(shell.remote?.timer);
    };
  }, [load, shell]);

  useEffect(
    () =>
      NetInfo.addEventListener((state) => {
        // Unknown (null) is not "lost": only a definite "no" covers the display.
        shell.connected = state.isConnected !== false;
        if (!shell.connected) {
          watchForLoss();
          return;
        }
        stopTimer(shell.lostTimer);
        if (shell.offline && !shell.paused) {
          shell.attempt = 0;
          load(shell.pendingUrl);
        }
      }),
    [load, shell, watchForLoss],
  );

  // In the background nothing retries: a TV on the Home screen makes no requests.
  useEffect(() => {
    const onChange = (state: unknown) => {
      if (state !== "active") {
        if (shell.paused) return;
        shell.paused = true;
        shell.pausedAtMs = Date.now();
        stopTimer(shell.retryTimer);
        stopTimer(shell.lostTimer);
        cancelRemote();
        showMenu(false);
        setActive(false);
        reveal.park();
        return;
      }
      if (!shell.paused) return;
      shell.paused = false;
      setActive(true);
      reveal.appear();
      if (shell.offline) {
        shell.attempt = 0;
        load(shell.pendingUrl);
      } else {
        if (isStaleAfterBackground(shell.pausedAtMs, Date.now())) load(shell.currentUrl);
        watchForLoss();
      }
    };
    const subscription = appState.addAppStateListener("change", onChange);
    return () => subscription.remove();
  }, [appState, cancelRemote, load, reveal, shell, showMenu, watchForLoss]);

  useEffect(() => {
    const ownBack = () => {
      if (shell.offline || backActionFor(shell.currentUrl) === "exit") {
        backHandler.exitApp();
      } else if (shell.historyDepth > 1) {
        shell.load.follow(shell.currentUrl);
        webRef.current?.goBack();
      } else {
        load(START_URL);
      }
    };
    const subscription = backHandler.addEventListener("hardwareBackPress", () => {
      const press = reveal.back();
      if (press === "leave-app") backHandler.exitApp();
      if (press !== "pass") return true;
      // The shell's own screens first; "Can't connect." has no page to ask.
      if (shell.menuOpen) showMenu(false);
      else if (shell.offline) backHandler.exitApp();
      else askPage("back", ownBack);
      return true;
    });
    return () => subscription.remove();
  }, [askPage, backHandler, load, reveal, shell, showMenu]);

  useTVEventHandler((event) => {
    // 1 = released: act once, on the press.
    if (event.eventKeyAction === 1) {
      reveal.release(event.eventType);
      return;
    }
    if (REVEAL_BUTTONS.has(event.eventType) && reveal.press(event.eventType) !== "pass") return;
    if (event.eventType === "menu") {
      if (shell.menuOpen) showMenu(false);
      else if (shell.offline) showMenu(true);
      else askPage("menu", () => showMenu(true));
    }
    // A retry loading behind the overlay can take the focus; OK must still press Retry.
    else if (event.eventType === "select" && shell.offline && !shell.menuOpen) retryPressed();
  });

  return (
    <View style={styles.root}>
      {page ? (
        <WebView
          ref={webRef}
          style={styles.web}
          source={SOURCE}
          userAgent={tvUserAgent(APP_VERSION)}
          hasTVPreferredFocus={!offline && !menuOpen && !keepsFocus}
          javaScriptEnabled
          domStorageEnabled
          mediaPlaybackRequiresUserAction={false}
          allowFileAccess={false}
          allowJavaScriptInBackground={false}
          allowSystemKeyEvents={false}
          allowsDefaultMediaControl={false}
          thirdPartyCookiesEnabled={false}
          mixedContentMode="never"
          injectedJavaScriptBeforeContentLoaded={bridgeScript(venueId, nonce)}
          onShouldStartLoadWithRequest={(request) => {
            const allowed = allowsRequest(request.url, SITE_HOSTS);
            if (!allowed) console.warn("[HightopTV] Blocked navigation", request.url);
            return allowed;
          }}
          onLoadStart={(event) => {
            const { url } = event.nativeEvent;
            shell.load.onStarted(url);
            // Also when the page moves on by itself: /tv-app opening the remembered venue's display.
            reveal.pageLoading();
            if (allowsPage(url, SITE_HOSTS)) shell.currentUrl = url;
          }}
          onLoad={(event) => {
            const { url } = event.nativeEvent;
            if (allowsPage(url, SITE_HOSTS)) shell.currentUrl = url;
            if (!shell.load.finishedOk()) return;
            hideOffline();
            reveal.pageFinished();
          }}
          onError={(event) => {
            const { code, url } = event.nativeEvent;
            if (code !== ERR_ABORTED && shell.load.ownsError(url)) showOffline(url);
          }}
          onHttpError={(event) => {
            const { isMainFrame, statusCode, url } = event.nativeEvent;
            if (isMainFrame && isServerOutage(statusCode)) showOffline(url);
          }}
          onSslError={(error, callback) => {
            // Never proceed past a certificate error.
            callback.cancel();
            if (shell.load.ownsError(error.url)) showOffline(error.url);
          }}
          onPermissionRequest={(request) => request.deny()}
          onCloseWindow={() => backHandler.exitApp()}
          onMessage={(event) => {
            const message = parseShellMessage(event.nativeEvent.data, nonce);
            if (message?.type === "set-venue") {
              setVenueId(message.venueId);
              writeVenueId(message.venueId);
            } else if (message?.type === "clear-venue") {
              setVenueId(null);
              writeVenueId(null);
            } else if (message?.type === "location" && allowsPage(message.url, SITE_HOSTS)) {
              shell.currentUrl = message.url;
              shell.historyDepth = message.depth;
            } else if (message?.type === "remote-answer") {
              settleRemote(message.id, message.handled);
            } else if (message?.type === "screen-ready" && shell.load.finishedOk()) {
              // Until the new page has started, a "ready" is the previous page's.
              reveal.pageReady();
            }
          }}
        />
      ) : null}
      {revealPhase === "down" ? null : (
        <LogoReveal
          key={appearance}
          phase={revealPhase}
          canStart={page !== null}
          offline={offline}
          onPlaying={reveal.playing}
          onUnusable={reveal.unusable}
        />
      )}
      {keepsFocus ? <FocusCatcher key={`focus-${appearance}`} /> : null}
      {offline && !covered ? (
        <OfflineScreen onRetry={retryPressed} fadeInMs={revealPhase === "lifting" ? REVEAL_FADE_MS : 0} />
      ) : null}
      {menuOpen ? <MenuScreen onChangeVenue={changeVenue} onReload={reload} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CANVAS },
  web: { flex: 1, backgroundColor: CANVAS },
});
