"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CreditCard, Gift, Trophy, type LucideIcon } from "lucide-react";
import { Chevron, EMPTY_CLASS, ListError, ShowMore } from "@/components/owner/results/resultsUi";
import { OwnerSheet } from "@/components/owner/sheet/OwnerSheet";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { ownerSignInPathFromHere } from "@/lib/ownerAuthCodes";
import { alertSentence, formatAlertTime, isPaymentAlert } from "@/lib/partnerAlerts/display";
import type { PartnerAlert, PartnerAlertKind, PartnerAlertsPage } from "@/lib/partnerAlerts/types";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";

// The bell's sheet (`?sheet=alerts`, docs/partner-dashboard-cleanup-plan.md Phase 8): the partner's alerts at all
// their venues, newest first, one screen. Hosted by the dashboard page.
//
// Opening it reads the newest page, then marks it seen. One read per open (and per "Show more"), one write when
// there was something new; nothing while closed, no polling (P17).

const LOAD_ERROR = "Couldn't load your alerts.";
const BILLING_PATH = "/owner/billing";

const ICONS: Record<PartnerAlertKind, LucideIcon> = {
  contest_won: Trophy,
  prize_won: Gift,
  prize_redeemed: Check,
  payment_failed: CreditCard,
  access_ending: CreditCard,
};

type Fetched = { ok: true; page: PartnerAlertsPage } | { ok: false; signedOut?: { code?: string } };

const fetchAlerts = async (before: string | null): Promise<Fetched> => {
  try {
    const res = await fetch(`/api/owner/alerts${before ? `?before=${encodeURIComponent(before)}` : ""}`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as Partial<PartnerAlertsPage> & { ok?: boolean; code?: string };
    if (res.status === 401) return { ok: false, signedOut: { code: json.code } };
    if (!res.ok || !json.ok || !Array.isArray(json.alerts)) return { ok: false };
    return { ok: true, page: { alerts: json.alerts, nextBefore: json.nextBefore ?? null } };
  } catch {
    return { ok: false };
  }
};

/** True once the server has them as seen. `seenAt` goes back exactly as it came (microseconds). */
const markSeen = async (seenAt: string): Promise<boolean> => {
  try {
    const res = await fetch("/api/owner/alerts/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seenAt }),
    });
    return res.ok;
  } catch {
    return false;
  }
};

type AlertRowProps = { alert: PartnerAlert; now: Date; onOpenBilling: (event: MouseEvent<HTMLAnchorElement>) => void };

const AlertRow = ({ alert, now, onOpenBilling }: AlertRowProps) => {
  const Icon = ICONS[alert.kind];
  const payment = isPaymentAlert(alert);
  const body = (
    <>
      <span aria-hidden="true" className={`mt-4 h-2.5 w-2.5 shrink-0 rounded-full ${alert.isNew ? "bg-ht-cyan-300" : ""}`} />
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          payment ? "bg-ht-rose-300/15 text-ht-rose-300" : "bg-ht-elevated text-ht-muted"
        }`}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        {alert.isNew ? <span className="sr-only">New. </span> : null}
        <span className={`block break-words leading-snug ${alert.isNew ? "font-black text-ht-primary" : "font-bold text-ht-muted"}`}>
          {alertSentence(alert)}
        </span>
        <span className="block text-caption font-semibold text-ht-muted">
          {[alert.venueName, formatAlertTime(alert.createdAt, now)].filter(Boolean).join(" · ")}
        </span>
      </span>
    </>
  );
  const rowClass = "flex min-h-16 items-start gap-3 py-3";
  return payment ? (
    <Link href={BILLING_PATH} onClick={onOpenBilling} className={rowClass}>
      {body}
      <span className="self-center">
        <Chevron />
      </span>
    </Link>
  ) : (
    <div className={rowClass}>{body}</div>
  );
};

type AlertListProps = { onSeen: () => void; onOpenBilling: AlertRowProps["onOpenBilling"] };

type ListState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; alerts: PartnerAlert[]; nextBefore: string | null; loadingMore: boolean; moreFailed: boolean; now: Date };

/** Mounted only while the sheet is, and afresh on each open. */
const AlertList = ({ onSeen, onOpenBilling }: AlertListProps) => {
  const router = useRouter();
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetchAlerts(null).then(async (result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (result.signedOut) router.push(ownerSignInPathFromHere(result.signedOut.code));
        else setState({ status: "error" });
        return;
      }
      setState({ status: "ready", ...result.page, loadingMore: false, moreFailed: false, now: new Date() });
      // Newest first, and seen is a watermark: if the newest isn't new, nothing is.
      const newest = result.page.alerts[0];
      if (!newest?.isNew || (await markSeen(newest.createdAt))) onSeen();
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, router, onSeen]);

  const showMore = (before: string) => {
    setState((prev) => (prev.status === "ready" ? { ...prev, loadingMore: true, moreFailed: false } : prev));
    void fetchAlerts(before).then((result) => {
      if (!result.ok && result.signedOut) router.push(ownerSignInPathFromHere(result.signedOut.code));
      setState((prev) => {
        if (prev.status !== "ready") return prev;
        if (!result.ok) return { ...prev, loadingMore: false, moreFailed: true };
        return { ...prev, alerts: [...prev.alerts, ...result.page.alerts], nextBefore: result.page.nextBefore, loadingMore: false };
      });
    });
  };

  if (state.status === "loading") return <HightopLoader size="md" className="py-8" />;
  if (state.status === "error") {
    return (
      <ListError
        message={LOAD_ERROR}
        onRetry={() => {
          setState({ status: "loading" });
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (state.alerts.length === 0) return <p className={EMPTY_CLASS}>No alerts yet.</p>;

  const { nextBefore } = state;
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-ht-hairline">
        {state.alerts.map((alert) => (
          <li key={alert.id}>
            <AlertRow alert={alert} now={state.now} onOpenBilling={onOpenBilling} />
          </li>
        ))}
      </ul>
      {state.moreFailed ? <p className="text-center text-footnote font-semibold text-ht-rose-300">{LOAD_ERROR}</p> : null}
      {nextBefore ? <ShowMore busy={state.loadingMore} onClick={() => showMore(nextBefore)} /> : null}
    </div>
  );
};

export type AlertsSheetProps = {
  nav: UseOwnerSheetResult;
  /** Everything shown is now seen: the bell's number goes. Must be a stable function. */
  onSeen: () => void;
};

export const AlertsSheet = ({ nav, onSeen }: AlertsSheetProps) => {
  const router = useRouter();
  const open = nav.sheet === "alerts";
  // A payment row was tapped: close first, so the sheet lets go of this page's scroll and history, then go.
  const toBilling = useRef(false);

  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((n) => n + 1);
  }

  const openBilling = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    toBilling.current = true;
    nav.closeSheet();
  };

  return (
    <OwnerSheet
      open={open}
      onRequestClose={nav.closeSheet}
      title="Alerts"
      onExited={() => {
        if (!toBilling.current) return;
        toBilling.current = false;
        router.push(BILLING_PATH);
      }}
    >
      <AlertList key={session} onSeen={onSeen} onOpenBilling={openBilling} />
    </OwnerSheet>
  );
};
