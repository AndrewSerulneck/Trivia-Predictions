"use client";

import { useState, useSyncExternalStore } from "react";
import { inAppBrowserOf, openInBrowserHref } from "@/lib/inAppBrowser";

const neverChanges = () => () => undefined;
const isInAppBrowser = () => inAppBrowserOf(window.navigator.userAgent) !== null;

/** True inside Instagram's, Threads' or Facebook's own browser. False on the server and on the first paint. */
export const useInAppBrowser = (): boolean => useSyncExternalStore(neverChanges, isInAppBrowser, () => false);

type OpenInBrowserProps = {
  /** Our own path, with everything the page needs to carry on. */
  path: string;
  /** What works better out there. One short line, or nothing. */
  reason?: string;
  /** On the light map panel. */
  light?: boolean;
};

/**
 * "Open in browser", shown only inside Instagram's, Threads' or Facebook's browser. After the tap it also offers the link
 * to copy, because the app may ignore the first one (lib/inAppBrowser.ts). It is a plain link on purpose: opening it from
 * code is silently dropped.
 */
export const OpenInBrowser = ({ path, reason, light = false }: OpenInBrowserProps) => {
  const inApp = useInAppBrowser();
  const [tried, setTried] = useState(false);
  const [copy, setCopy] = useState<{ url: string; worked: boolean } | null>(null);
  if (!inApp) return null;

  const url = `${window.location.origin}${path}`;
  const href = openInBrowserHref(url, window.navigator.userAgent);
  // What they type changes the link, so "Copied" holds only for the link that was copied.
  const copied = copy?.url === url ? copy.worked : null;
  const copyLink = async () => {
    try {
      await window.navigator.clipboard.writeText(url);
      setCopy({ url, worked: true });
    } catch {
      setCopy({ url, worked: false });
    }
  };

  const button = `inline-flex min-h-11 w-full items-center justify-center rounded-ht-md border px-4 text-sm font-bold ${
    light ? "border-slate-300 bg-white text-slate-800" : "border-ht-soft bg-transparent text-ht-secondary active:bg-white/[0.06]"
  }`;
  const quiet = `text-center text-caption font-semibold ${light ? "text-slate-600" : "text-ht-fg-muted"}`;

  return (
    <div className="mt-3 space-y-2">
      {reason ? <p className={quiet}>{reason}</p> : null}
      {href ? (
        <a href={href} onClick={() => setTried(true)} className={button}>
          Open in browser
        </a>
      ) : null}
      {tried || !href ? (
        <button type="button" onClick={() => void copyLink()} className={button}>
          {copied === true ? "Copied. Paste it in your browser." : "Copy link instead"}
        </button>
      ) : null}
      {copied === false ? (
        <p role="alert" className={quiet}>
          Couldn&apos;t copy. Use the menu at the top of this screen.
        </p>
      ) : null}
    </div>
  );
};
