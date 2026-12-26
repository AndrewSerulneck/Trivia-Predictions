"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { textLinkClass } from "@/components/owner/account/accountUi";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { isCrowdSourcedEnabled } from "@/lib/crowdSourced/flags";
import { displayCodePath, displayShortUrl, displayShortUrlLabel } from "@/lib/displayCode";
import { gameUrl } from "@/lib/domainSplit";
import { ownerAuthRecoveryPath } from "@/lib/ownerAuthCodes";
import { FIRE_TV_APPSTORE_URL } from "@/lib/tvApp";

// What a partner needs to put their venue on a TV: the code the Hightop Challenge TV app asks for
// (docs/fire-tv-app-plan.md), and the short link for a TV's web browser
// (docs/live-trivia-pregame-and-display-cleanup-plan.md Phase 4). Loaded only when the row is opened.

type Venue = { id: string; name: string; displayCode?: string | null; screenSound?: boolean };

const TvAddress = ({ venue, named }: { venue: Venue; named: boolean }) => {
  const [copied, setCopied] = useState(false);
  const code = venue.displayCode ?? null;
  // No code only before its migration reached a database: the screen's own address still works.
  const screenUrl = gameUrl(`/venue/${venue.id}/screen`);
  const url = code ? displayShortUrl(code) : screenUrl;
  const shown = code ? displayShortUrlLabel(code) : screenUrl;

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No clipboard here; the address is on screen and can be selected.
    }
  };

  return (
    <>
      {code ? (
        <p className="select-all font-mono text-3xl font-black tracking-[0.2em] text-ht-primary">{code}</p>
      ) : null}
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-ht-elevated-2 bg-ht-elevated py-1.5 pl-3 pr-1.5">
        {/* Wraps before "/tv/" on narrow phones, so the code itself is never cut off. */}
        <span className="min-w-0 flex-1 select-all break-words text-sm font-bold text-ht-primary">
          {code ? (
            <>
              {shown.slice(0, -displayCodePath(code).length)}
              <wbr />
              <span className="whitespace-nowrap">{displayCodePath(code)}</span>
            </>
          ) : (
            shown
          )}
        </span>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={named ? `Copy TV address for ${venue.name}` : undefined}
          className="min-h-11 shrink-0 rounded-lg !border-0 bg-ht-cyan-500 px-4 [&:not(:disabled)]:!px-4 text-sm !font-black text-slate-950"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </>
  );
};

// The TV's game sounds (docs/crowd-sourced-tv-display-plan.md Phase 6, D10): off until the partner turns them on.
// Only Crowd Sourced makes a sound, so the switch shows only where it's on.
const SoundSwitch = ({
  venue,
  named,
  onChange,
}: {
  venue: Venue;
  named: boolean;
  onChange: (on: boolean) => void;
}) => {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const on = venue.screenSound === true;

  const toggle = async () => {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    onChange(!on);
    try {
      const response = await fetch("/api/owner/venues/sound", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ venueId: venue.id, on: !on }),
      });
      if (!response.ok) throw new Error("save failed");
    } catch {
      onChange(on);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={named ? `Game sounds for ${venue.name}` : undefined}
        onClick={() => void toggle()}
        disabled={saving}
        className="mt-1 block w-full !rounded-none !border-0 text-left [&:not(:disabled)]:!px-0 disabled:opacity-70"
      >
        <span className="flex min-h-11 items-center justify-between gap-3">
          <span className="text-sm font-bold text-ht-primary">Game sounds</span>
          <span
            aria-hidden="true"
            className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors motion-reduce:transition-none ${
              on ? "bg-ht-cyan-500" : "bg-ht-elevated-2"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-white transition-transform motion-reduce:transition-none ${
                on ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </span>
        </span>
      </button>
      {failed ? <p className="text-sm font-semibold text-ht-rose-300">Couldn&apos;t save. Try again.</p> : null}
    </>
  );
};

export const TvsPanel = () => {
  const router = useRouter();
  const [venues, setVenues] = useState<Venue[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response = await fetch("/api/owner/venues?with=displayCode");
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; venues?: Venue[]; code?: string };
      if (response.status === 401) {
        router.push(ownerAuthRecoveryPath(data.code));
        return;
      }
      if (!response.ok || !data.ok) throw new Error("load failed");
      setVenues(data.venues ?? []);
    } catch {
      setFailed(true);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) {
    return (
      <div className="flex flex-col">
        <p className="text-sm font-semibold text-ht-muted">Couldn&apos;t load your TVs.</p>
        <button type="button" onClick={() => void load()} className={textLinkClass}>
          Try again
        </button>
      </div>
    );
  }
  if (!venues) return <HightopLoader size="md" className="py-4" />;
  if (venues.length === 0) return <p className="text-sm font-semibold text-ht-muted">No venue found for this account.</p>;

  const named = venues.length > 1;
  const sounds = isCrowdSourcedEnabled();

  return (
    <div>
      <ul className="divide-y divide-ht-hairline">
        {venues.map((venue) => (
          <li key={venue.id} className="py-3 first:pt-0">
            {named ? <p className="text-sm font-extrabold text-ht-secondary">{venue.name}</p> : null}
            <TvAddress venue={venue} named={named} />
            {sounds ? (
              <SoundSwitch
                venue={venue}
                named={named}
                onChange={(on) =>
                  setVenues((list) => list && list.map((v) => (v.id === venue.id ? { ...v, screenSound: on } : v)))
                }
              />
            ) : null}
          </li>
        ))}
      </ul>
      <a
        href={FIRE_TV_APPSTORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center text-sm font-black text-ht-cyan-300 underline underline-offset-4"
      >
        Get the Fire TV app
      </a>
    </div>
  );
};
