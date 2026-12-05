import * as NetInfo from "@amazon-devices/keplerscript-netmgr-lib";
import AsyncStorage from "@amazon-devices/react-native-async-storage__async-storage";
import { useKeplerAppStateManager, useKeplerBackHandler, useTVEventHandler } from "@amazon-devices/react-native-kepler";
import { WebView } from "@amazon-devices/webview";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { bridgeScript, createNonce, navigateScript, parseShellMessage } from "./bridge";
import { APP_VERSION, SITE_HOSTS, START_URL } from "./config";
import { useKeepAwake } from "./keepAwake";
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
  retryDelayMs,
  tvUserAgent,
} from "./policy";
import { CANVAS, MenuScreen, OfflineScreen } from "./Screens";

// Hightop Challenge TV for Vega OS (docs/fire-tv-app-plan.md Phase 13): the same thin shell as native-tv/'s
// MainActivity.kt. One full-screen WebView on /tv-app; every screen is a page on the website (plan D5).

const VENUE_KEY = "venue_id";
/** Storage that never answers must not keep the TV blank. */
const STORAGE_TIMEOUT_MS = 2_000;
/** A press can arrive twice (the focused button and the key event). */
const PRESS_GUARD_MS = 600;

type WebViewHandle = React.ElementRef<typeof WebView> & { injectJavaScript: (script: string) => void };
/** The first load goes through `source`, later ones (a new `id`) through `location.replace`. */
type Page = { url: string; id: number };

/**
 * One WebView for the app's life, never a second one: while the first one's renderer is still stopping, Vega can't start
 * another and Chromium ends the app ("RendererService died, killing browser process").
 */
const SOURCE = { uri: START_URL };

const stopTimer = (timer: ReturnType<typeof setTimeout> | undefined): void => {
  if (timer !== undefined) clearTimeout(timer);
};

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
    retryTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    lostTimer: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;

  useKeepAwake(active);

  const showOverlay = useCallback((visible: boolean) => {
    shell.offline = visible;
    setOffline(visible);
  }, [shell]);

  const showMenu = useCallback((visible: boolean) => {
    shell.menuOpen = visible;
    setMenuOpen(visible);
  }, [shell]);

  const load = useCallback((url: string) => {
    stopTimer(shell.retryTimer);
    shell.pendingUrl = url;
    shell.currentUrl = url;
    shell.historyDepth = 1;
    shell.load.begin(url);
    setPage((previous) => ({ url, id: (previous?.id ?? 0) + 1 }));
  }, [shell]);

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
        showMenu(false);
        setActive(false);
        return;
      }
      if (!shell.paused) return;
      shell.paused = false;
      setActive(true);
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
  }, [appState, load, shell, showMenu, watchForLoss]);

  useEffect(() => {
    const subscription = backHandler.addEventListener("hardwareBackPress", () => {
      if (shell.menuOpen) {
        showMenu(false);
      } else if (shell.offline || backActionFor(shell.currentUrl) === "exit") {
        backHandler.exitApp();
      } else if (shell.historyDepth > 1) {
        shell.load.follow(shell.currentUrl);
        webRef.current?.goBack();
      } else {
        load(START_URL);
      }
      return true;
    });
    return () => subscription.remove();
  }, [backHandler, load, shell, showMenu]);

  useTVEventHandler((event) => {
    // 1 = released: act once, on the press.
    if (event.eventKeyAction === 1) return;
    if (event.eventType === "menu") showMenu(!shell.menuOpen);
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
          hasTVPreferredFocus={!offline && !menuOpen}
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
            if (allowsPage(url, SITE_HOSTS)) shell.currentUrl = url;
          }}
          onLoad={(event) => {
            const { url } = event.nativeEvent;
            if (allowsPage(url, SITE_HOSTS)) shell.currentUrl = url;
            if (shell.load.finishedOk()) hideOffline();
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
            }
          }}
        />
      ) : null}
      {offline ? <OfflineScreen onRetry={retryPressed} /> : null}
      {menuOpen ? <MenuScreen onChangeVenue={changeVenue} onReload={reload} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CANVAS },
  web: { flex: 1, backgroundColor: CANVAS },
});
