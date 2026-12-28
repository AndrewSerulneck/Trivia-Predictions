"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { WizardFooter } from "@/components/navigation/WizardFooter";
import { VenueBrandLoader } from "@/components/owner/brand/VenueBrandLoader";
import { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import type { SectionLoad } from "@/components/owner/dashboard/LiveGamesSection";
import { OpenInBrowser } from "@/components/owner/OpenInBrowser";
import { ScheduleGameFlow } from "@/components/owner/schedule/ScheduleGameFlow";
import { outlineButton } from "@/components/owner/social/shareUi";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { ownerLoginWithReturn, ownerSignInPathFromHere } from "@/lib/ownerAuthCodes";
import { OWNER_SETUP_COPY as COPY, ownerSetupSteps, ownerWelcomePath, type OwnerSetupStep } from "@/lib/ownerSetup";
import { fetchOwnerVenues, type OwnerVenueItem } from "@/lib/ownerVenuesClient";
import { ADVERTISE_COPY, SOCIAL_POST_COPY } from "@/lib/promo/promoCopy";
import { isSocialPostNowLive } from "@/lib/social/flags";
import { useOwnerSheet } from "@/lib/useOwnerSheet";
import type { OwnerSchedule } from "@/types";

// The screens after a partner's first payment (docs/instagram-growth-plan.md Phase D3, `/owner/welcome?at=`): a game night (the
// Group Games sheet), the logo, and Instagram where the venue can connect it. Each can be skipped; what's left waits as one line
// on the dashboard. The step is in the URL, one history entry each, so the phone's Back goes back one screen.
//
// Cost: one venue list read per visit, and the brand read on the logo screen. Nothing polls.

const DASHBOARD = "/owner/dashboard";
/** A venue that just paid has no games, and this screen lists none. */
const NO_GAMES: SectionLoad<OwnerSchedule> = { status: "ready", items: [] };

const primaryClass =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl !border-0 bg-ht-cyan-500 px-4 text-sm !font-black text-slate-950 shadow-ht-glow-cyan transition active:translate-y-px";
/** Skip is never the thing to look at. */
const skipClass = "border border-ht-hairline bg-ht-elevated text-ht-primary focus-visible:ring-cyan-400/60";

type Venues = { status: "loading" } | { status: "failed" } | { status: "ready"; items: OwnerVenueItem[] };

export const WelcomeFlow = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nav = useOwnerSheet();
  const [venues, setVenues] = useState<Venues>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  /** What the Group Games sheet said it saved. */
  const [scheduled, setScheduled] = useState<string | null>(null);
  // A fresh sheet each time it is opened, as on the dashboard.
  const [scheduleSession, setScheduleSession] = useState(0);
  const [openedAtMs] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    void fetchOwnerVenues().then((result) => {
      if (cancelled) return;
      if (result.ok) setVenues(result.venues.length > 0 ? { status: "ready", items: result.venues } : { status: "failed" });
      else if (result.unauthorized) router.replace(ownerSignInPathFromHere(result.unauthorizedCode));
      else setVenues({ status: "failed" });
    });
    return () => {
      cancelled = true;
    };
  }, [router, attempt]);

  const requested = searchParams.get("venueId");
  const venue = venues.status === "ready" ? (venues.items.find(({ id }) => id === requested) ?? venues.items[0]) : null;
  const steps = ownerSetupSteps(venue !== null && isSocialPostNowLive(venue.id));
  const at = searchParams.get("at");
  const indexOf = (raw: string | null) => Math.max(0, steps.indexOf(raw as OwnerSetupStep));
  const index = indexOf(at);
  const step = steps[index];
  // Where this visit started: Back goes no further than that (the header's Back leaves).
  const [enteredAt] = useState(at);
  const brandState = useVenueBrand(step === "logo" && venue ? venue.id : "");

  if (venues.status === "failed") {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm font-bold text-ht-primary">
          {COPY.loadFailed}
        </p>
        <button
          type="button"
          onClick={() => {
            setVenues({ status: "loading" });
            setAttempt((n) => n + 1);
          }}
          className={outlineButton}
        >
          {COPY.retry}
        </button>
      </div>
    );
  }
  if (!venue) return <HightopLoader size="lg" className="py-10" />;

  const last = index === steps.length - 1;
  const done = step === "game" ? scheduled !== null : step === "logo" ? Boolean(brandState.brand?.logo) : false;
  const advance = () => {
    if (last) router.replace(DASHBOARD);
    else window.history.pushState(null, "", ownerWelcomePath(venue.id, steps[index + 1]));
  };

  const body: Record<OwnerSetupStep, () => React.ReactNode> = {
    game: () =>
      scheduled ? (
        <p role="status" className="text-base font-black text-ht-emerald-300">
          {scheduled}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => {
            setScheduleSession((n) => n + 1);
            nav.openSheet("schedule");
          }}
          className={primaryClass}
        >
          {COPY.pickNight}
        </button>
      ),
    logo: () => (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-ht-muted">{COPY.logoHint}</p>
        <VenueBrandLoader venueId={venue.id} state={brandState} logoOnly />
      </div>
    ),
    instagram: () => (
      <div className="space-y-3">
        <p className="text-sm font-semibold text-ht-muted">{ADVERTISE_COPY.entryHint}</p>
        {/* Meta sends them back to the dashboard with "Automatic posts" open, where they turn posting on. */}
        <a href={`/api/owner/social/meta/connect?venueId=${encodeURIComponent(venue.id)}&from=advertise`} className={primaryClass}>
          {SOCIAL_POST_COPY.connect}
        </a>
        <p className="text-caption font-semibold text-ht-muted">{SOCIAL_POST_COPY.requirement}</p>
        <OpenInBrowser path={ownerLoginWithReturn(ownerWelcomePath(venue.id, "instagram"))} reason={ADVERTISE_COPY.connectTrouble} />
      </div>
    ),
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        {step === "game" ? <p className="text-sm font-bold text-ht-emerald-300">{COPY.subscribed}</p> : null}
        <p className="text-caption font-black uppercase tracking-wider text-ht-muted">{COPY.stepOf(index + 1, steps.length)}</p>
        <h2 className="text-2xl font-black text-ht-primary">{COPY.headings[step]}</h2>
      </div>
      {body[step]()}
      <WizardFooter
        variant="inline"
        onBack={index > indexOf(enteredAt) ? () => window.history.back() : undefined}
        onNext={advance}
        nextLabel={done ? (last ? COPY.done : COPY.next) : COPY.skip}
        nextHideChevron
        {...(done ? {} : { nextAccentClass: skipClass })}
      />
      <ScheduleGameFlow
        key={`schedule-${scheduleSession}`}
        venueId={venue.id}
        nav={nav}
        games={NO_GAMES}
        nowMs={openedAtMs}
        initialSchedule={null}
        onChanged={(change) => setScheduled(change.message)}
      />
    </div>
  );
};
