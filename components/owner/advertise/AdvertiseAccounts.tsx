"use client";

import { useState } from "react";
import { OpenInBrowser } from "@/components/owner/OpenInBrowser";
import { outlineButton } from "@/components/owner/social/shareUi";
import { ownerLoginWithReturn } from "@/lib/ownerAuthCodes";
import { ADVERTISE_COPY as COPY, SOCIAL_POST_COPY, type SocialConnectProblem } from "@/lib/promo/promoCopy";
import type { AdvertiseState } from "@/lib/social/advertiseChoices";
import type { SocialProvider } from "@/lib/social/socialTypes";

// The bar's accounts on "We'll advertise your games" (docs/instagram-growth-plan.md Phase C4): connect, pick one of several, or
// reconnect. A problem is one sentence and one button (C2). Disconnect stays in Share to social.

export const accountNames = (state: AdvertiseState): { instagram?: string; facebook?: string } => ({
  ...(state.instagram.state === "connected" ? { instagram: state.instagram.username ?? "" } : {}),
  ...(state.facebook.state === "connected" ? { facebook: state.facebook.pageName ?? "" } : {}),
});

/** "@thebar and Joe's Bar": who the posts go out as. */
export const accountsLine = (state: AdvertiseState): string => {
  const { instagram, facebook } = accountNames(state);
  return [
    ...(instagram === undefined ? [] : [instagram ? `@${instagram}` : SOCIAL_POST_COPY.providers.instagram]),
    ...(facebook === undefined ? [] : [facebook || COPY.yourPage]),
  ].join(" and ");
};

const primaryLink = "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-ht-cyan-500 px-4 text-sm font-black text-slate-950";

type Choice = { id: string; title: string };

const choicesFor = (state: AdvertiseState, provider: SocialProvider): Choice[] => {
  if (provider === "instagram") {
    return state.instagram.state === "choose_account"
      ? state.instagram.choices.map((choice) => ({ id: choice.instagramId, title: choice.username ? `@${choice.username}` : (choice.pageName ?? choice.instagramId) }))
      : [];
  }
  return state.facebook.state === "choose_page" ? state.facebook.choices.map((choice) => ({ id: choice.pageId, title: choice.pageName ?? choice.pageId })) : [];
};

export const AdvertiseAccounts = ({
  venueId,
  state,
  problem,
  onPicked,
}: {
  venueId: string;
  state: AdvertiseState;
  /** What went wrong the last time they came back from Meta. */
  problem: SocialConnectProblem | null;
  onPicked: () => void;
}) => {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const href = `/api/owner/social/meta/connect?venueId=${encodeURIComponent(venueId)}&from=advertise`;
  const states = [state.instagram.state, state.facebook.state];
  const nothing = states.every((one) => one === "not_connected");
  const reconnect = states.includes("reconnect_needed");
  // The browser outside Instagram must open the same venue, or Connect joins the account to the wrong one.
  const wayOut = (
    <OpenInBrowser path={ownerLoginWithReturn(`/owner/dashboard?sheet=advertise&socialVenue=${encodeURIComponent(venueId)}`)} reason={COPY.connectTrouble} />
  );
  const providers = (["instagram", "facebook"] as const).filter((provider) => choicesFor(state, provider).length > 0);

  const pick = async (provider: SocialProvider, id: string) => {
    setBusy(true);
    setRefused(null);
    try {
      const response = await fetch(`/api/owner/social/${provider}/choose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(provider === "facebook" ? { venueId, pageId: id } : { venueId, instagramId: id }),
      });
      const body = (await response.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string };
      if (!body.ok) setRefused(body.error ?? SOCIAL_POST_COPY.connectFailed);
    } catch {
      setRefused(SOCIAL_POST_COPY.connectFailed);
    } finally {
      setBusy(false);
      onPicked();
    }
  };

  if (nothing) {
    return (
      <div className="space-y-3">
        <p className="text-base font-black text-ht-primary">{problem ? problem.text : COPY.pitch}</p>
        {problem ? null : <p className="text-xs font-semibold text-ht-muted">{SOCIAL_POST_COPY.requirement}</p>}
        <a href={href} className={primaryLink}>
          {problem ? SOCIAL_POST_COPY.connectAgain : SOCIAL_POST_COPY.connect}
        </a>
        {wayOut}
      </div>
    );
  }

  // Their posts stopped because an account was disconnected.
  const gone = state.pauseReason === "not_connected" && states.includes("not_connected");
  const sentence =
    refused ??
    problem?.text ??
    (reconnect
      ? SOCIAL_POST_COPY.reconnectHint(SOCIAL_POST_COPY.providers[state.instagram.state === "reconnect_needed" ? "instagram" : "facebook"])
      : gone
        ? COPY.accountGone
        : null);

  return (
    <>
      {sentence ? (
        <div>
          <div className="flex items-center justify-between gap-3">
            <p role="alert" className="min-w-0 text-sm font-bold text-ht-primary">
              {sentence}
            </p>
            <a href={href} className={`${outlineButton} inline-flex shrink-0 items-center justify-center`}>
              {reconnect && !problem && !refused ? SOCIAL_POST_COPY.reconnect : SOCIAL_POST_COPY.connectAgain}
            </a>
          </div>
          {wayOut}
        </div>
      ) : null}
      {providers.map((provider) => (
        <div key={provider} className="space-y-2">
          <p className="text-sm font-bold text-ht-primary">{SOCIAL_POST_COPY.chooseHeading[provider]}</p>
          {choicesFor(state, provider).map((choice) => (
            <button key={choice.id} type="button" disabled={busy} onClick={() => void pick(provider, choice.id)} className={`${outlineButton} block w-full text-left`}>
              {choice.title}
            </button>
          ))}
        </div>
      ))}
    </>
  );
};
