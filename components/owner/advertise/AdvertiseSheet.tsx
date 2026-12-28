"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { WizardFooter } from "@/components/navigation/WizardFooter";
import { AdvertiseAccounts, accountNames, accountsLine } from "@/components/owner/advertise/AdvertiseAccounts";
import { AdvertiseChoicesForm, SubjectTicks } from "@/components/owner/advertise/AdvertiseChoicesForm";
import { AdvertisePosts } from "@/components/owner/advertise/AdvertisePosts";
import { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import { useDiscardGuard } from "@/components/owner/sheet/DiscardGuard";
import { OwnerSheet } from "@/components/owner/sheet/OwnerSheet";
import { SlideSteps } from "@/components/owner/sheet/SlideSteps";
import { RecentSocialPosts } from "@/components/owner/social/RecentSocialPosts";
import { ShareBrandSection } from "@/components/owner/social/ShareBrandSection";
import { Heading, outlineButton } from "@/components/owner/social/shareUi";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { ADVERTISE_COPY as COPY, SOCIAL_POST_COPY, type SocialConnectProblem } from "@/lib/promo/promoCopy";
import {
  choiceProblem,
  starterChoice,
  type AdvertiseBody,
  type AdvertiseChoices,
  type AdvertisePost,
  type AdvertiseState,
  type AdvertiseSubject,
} from "@/lib/social/advertiseChoices";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";

// "We'll advertise your games" (docs/instagram-growth-plan.md Phase C4, `?sheet=advertise`). Off: connect, the games (every weekly
// one ticked), the first post as it will look, Turn on. On: the next three posts with Skip, Pause all, recent posts. "Change"
// (`step=choices`) sets how they post. Nothing is ever on until the bar taps a button that names its accounts.
//
// Cost: one GET when the sheet opens; a preview after the games or choices change before turning on; one request per button.
// Nothing polls, and nothing runs while the sheet is closed. Pictures are drawn on the partner's device.

const STEPS = ["home", "choices"] as const;
const primaryButton = "w-full min-h-12 rounded-xl bg-ht-cyan-500 px-4 py-2 text-sm font-black text-slate-950 disabled:opacity-60";
/** Long enough to tick a few games before a preview is asked for. */
const PREVIEW_DELAY_MS = 500;

type Loaded = { venueId: string; state: AdvertiseState | null };

const send = async <T,>(body: AdvertiseBody): Promise<T> => {
  const response = await fetch("/api/owner/social/advertise", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string };
  if (!answer.ok) throw new Error(answer.error ?? COPY.failed);
  return answer as T;
};

const problemOf = (result: string | null): SocialConnectProblem | null =>
  result && Object.hasOwn(SOCIAL_POST_COPY.results, result) ? SOCIAL_POST_COPY.results[result as keyof typeof SOCIAL_POST_COPY.results] : null;

export const AdvertiseSheet = ({
  nav,
  venueId,
  venueName,
  focusScheduleId = null,
}: {
  nav: UseOwnerSheetResult;
  venueId: string;
  venueName: string;
  /** The weekly game just scheduled: ticked before turning on, or offered with one tap once on. */
  focusScheduleId?: string | null;
}) => {
  const open = nav.sheet === "advertise";
  const step = (open ? nav.step : nav.displayStepFor("advertise")) === "choices" ? "choices" : "home";
  const searchParams = useSearchParams();
  const connectResult = open && (searchParams.get("socialVenue") ?? venueId) === venueId ? searchParams.get("socialResult") : null;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Changes not saved yet; null = as the server has it. */
  const [draft, setDraft] = useState<AdvertiseChoices | null>(null);
  const [preview, setPreview] = useState<{ key: string; posts: AdvertisePost[] } | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [problem, setProblem] = useState<SocialConnectProblem | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const brandState = useVenueBrand(open ? venueId : "");

  // Read once from the URL Meta sent them back to (adjust-during-render).
  const arrived = problemOf(connectResult);
  if (arrived && arrived !== problem) setProblem(arrived);

  // A closed sheet starts fresh, and reads again, next time.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setLoaded(null);
      setDraft(null);
      setPreview(null);
      setTarget(null);
      setProblem(null);
      setNotice("");
      setError(null);
      setFocused(false);
    }
  }

  const state = loaded?.venueId === venueId ? loaded.state : null;
  const loadFailed = loaded?.venueId === venueId && loaded.state === null;
  const off = state?.status === "off";
  const choices = draft ?? state?.choices ?? {};
  const connected = { instagram: state?.instagram.state === "connected", facebook: state?.facebook.state === "connected" };
  const anyConnected = connected.instagram || connected.facebook;
  const ticked = Object.keys(choices).length;
  // An account their posts use that can't post for now: reconnecting comes first, or saving would leave it out.
  const blocked =
    !off &&
    (["instagram", "facebook"] as const).some(
      (provider) => !connected[provider] && state?.[provider].state !== "not_connected" && Object.values(state?.choices ?? {}).some((choice) => choice[provider]),
    );

  const starting = (subject: AdvertiseSubject) => {
    const start = starterChoice(subject.kind);
    return { ...start, instagram: connected.instagram, facebook: connected.facebook, story: { ...start.story, on: start.story.on && connected.instagram } };
  };

  const toggle = (subject: AdvertiseSubject) => {
    const next = { ...choices };
    if (next[subject.key]) delete next[subject.key];
    else next[subject.key] = starting(subject);
    setDraft(next);
    setNotice("");
  };

  // The game just scheduled: ticked for them before posting is on.
  const focus = state?.subjects.find(({ key }) => key === `schedule:${focusScheduleId}`) ?? null;
  if (open && state && focus && !focused && anyConnected) {
    setFocused(true);
    if (off && !state.choices[focus.key]) setDraft({ ...state.choices, [focus.key]: starting(focus) });
  }
  const offerFocus = focus && state && !off && anyConnected && !choices[focus.key] ? focus : null;

  useEffect(() => {
    if (!open || !venueId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/owner/social/advertise?venueId=${encodeURIComponent(venueId)}`, { cache: "no-store", signal: controller.signal });
        const body = (await response.json()) as AdvertiseState | { ok: false };
        if (!controller.signal.aborted) setLoaded({ venueId, state: body.ok ? body : null });
      } catch {
        if (!controller.signal.aborted) setLoaded({ venueId, state: null });
      }
    })();
    return () => controller.abort();
  }, [open, venueId, attempt]);

  // The connect params leave the URL once read, so they don't come back on a reload.
  useEffect(() => {
    if (!connectResult) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("socialResult");
    url.searchParams.delete("socialVenue");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [connectResult]);

  // Before turning on, the first post follows the ticks. Asked on the first screen only, not on every tap in Change.
  const previewKey = off && draft && Object.keys(draft).length > 0 ? JSON.stringify(draft) : null;
  const wantsPreview = open && step === "home" && previewKey !== null && preview?.key !== previewKey;
  useEffect(() => {
    if (!wantsPreview || !previewKey) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      send<{ upcoming: AdvertisePost[] }>({ venueId, action: "preview", choices: JSON.parse(previewKey) as AdvertiseChoices }).then(
        ({ upcoming }) => !cancelled && setPreview({ key: previewKey, posts: upcoming }),
        () => !cancelled && setPreview({ key: previewKey, posts: [] }),
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [wantsPreview, previewKey, venueId]);

  // A new logo or photo changes the pictures: read them again.
  const brandKey = brandState.brand ? JSON.stringify([brandState.brand.logo?.url, brandState.brand.photos.map(({ url }) => url), brandState.brand.color]) : null;
  const [seenBrand, setSeenBrand] = useState(brandKey);
  if (brandKey !== null && brandKey !== seenBrand) {
    setSeenBrand(brandKey);
    if (seenBrand !== null) {
      setPreview(null);
      setAttempt((n) => n + 1);
    }
  }

  const { closeGuard, dialog } = useDiscardGuard({
    open,
    dirty: draft !== null,
    title: COPY.discardTitle,
    message: COPY.discardMessage,
    onDiscard: () => {
      setDraft(null);
      nav.closeSheet();
    },
  });

  /** One button's request. The answer is the whole screen again. */
  const act = async (body: AdvertiseBody, done?: () => void) => {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const next = await send<AdvertiseState>(body);
      setLoaded({ venueId, state: next });
      setDraft(null);
      setPreview(null);
      done?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : COPY.failed);
    } finally {
      setBusy(false);
    }
  };

  const save = (next: AdvertiseChoices, turnOn: boolean, done?: () => void) =>
    state && act({ venueId, action: "save", choices: next, turnOn, accounts: accountNames(state) }, done);

  const picked = () => {
    setProblem(null);
    setAttempt((n) => n + 1);
  };

  const leaveChoices = () => {
    // On: Back leaves the changes behind. Off: they are what Turn on will use.
    if (!off) setDraft(null);
    setError(null);
    nav.goBack(null);
  };

  const invalid = Object.values(choices).some((choice) => choiceProblem(choice) !== null);
  const first = previewKey ? (preview?.key === previewKey ? preview.posts : null) : off && draft ? [] : (state?.upcoming ?? []);

  const bigButton = (label: string, onClick: () => void, disabled: boolean) => (
    <button type="button" onClick={onClick} disabled={busy || disabled} className={primaryButton}>
      <span className="block">{label}</span>
      {state ? <span className="block break-words text-caption font-bold">{COPY.postsTo(accountsLine(state))}</span> : null}
    </button>
  );

  const brandRow = open ? <ShareBrandSection key={venueId} venueId={venueId} state={brandState} /> : null;
  const changeButton = (
    <button type="button" onClick={() => nav.goToStep("choices")} className={`w-full ${outlineButton}`}>
      {COPY.change}
    </button>
  );

  const home = () => {
    if (!state) return null;
    const paused = state.status === "paused";
    const noPosts = state.subscribed ? COPY.noPosts : COPY.notSubscribed;
    // The other reasons are said with the accounts above, beside the button that fixes them.
    const reason = state.pauseReason === "account_changed" ? COPY.pausedReason.account_changed : null;
    const stopped = state.pauseReason !== null && state.pauseReason !== "partner";
    return (
      <div className="space-y-5">
        <AdvertiseAccounts venueId={venueId} state={state} problem={problem} onPicked={picked} />
        {!state.posting ? <p className="text-sm font-bold text-ht-muted">{COPY.postingOff}</p> : null}

        {off && anyConnected ? (
          state.subjects.length === 0 ? (
            <p role="status" className="text-sm font-bold text-ht-muted">
              {COPY.noGames}
            </p>
          ) : (
            <>
              <SubjectTicks subjects={state.subjects} choices={choices} onToggle={toggle} />
              {ticked === 0 ? (
                <p role="status" className="text-sm font-bold text-ht-muted">
                  {COPY.pickGame}
                </p>
              ) : (
                <section className="space-y-2" aria-label={COPY.firstPost}>
                  <Heading>{COPY.firstPost}</Heading>
                  {first === null ? <HightopLoader size="sm" className="py-6" /> : first.length === 0 ? (
                    <p className="text-sm font-bold text-ht-muted">{noPosts}</p>
                  ) : (
                    <AdvertisePosts posts={first} large />
                  )}
                </section>
              )}
              {brandRow}
              {changeButton}
              {bigButton(COPY.turnOn, () => void save(choices, true), ticked === 0 || invalid)}
            </>
          )
        ) : null}

        {!off ? (
          <>
            <div className="space-y-1">
              <p role="status" className="text-base font-black text-ht-primary">
                {paused ? COPY.paused : COPY.on}
              </p>
              {reason ? <p className="text-sm font-semibold text-ht-muted">{reason}</p> : null}
            </div>

            {offerFocus && !blocked ? (
              <div className="space-y-2 rounded-2xl border border-ht-cyan-500/40 p-3">
                <p className="text-sm font-black text-ht-primary">{COPY.addPrompt(offerFocus.label)}</p>
                {bigButton(COPY.add, () => void save({ ...state.choices, [offerFocus.key]: starting(offerFocus) }, false), false)}
              </div>
            ) : null}

            {anyConnected && !blocked && (paused || stopped) ? bigButton(COPY.turnBackOn, () => void save(state.choices, true), Object.keys(state.choices).length === 0) : null}

            {!paused ? (
              <section className="space-y-2" aria-label={COPY.nextPosts}>
                <Heading>{COPY.nextPosts}</Heading>
                {state.upcoming.length === 0 ? (
                  <p className="text-sm font-bold text-ht-muted">{noPosts}</p>
                ) : (
                  <AdvertisePosts posts={state.upcoming} busy={busy} onSkip={(postId) => void act({ venueId, action: "skip", postId })} />
                )}
              </section>
            ) : null}

            {brandRow}
            <div className={`grid gap-2 ${paused ? "grid-cols-1" : "grid-cols-2"}`}>
              {changeButton}
              {!paused ? (
                <button type="button" disabled={busy} onClick={() => void act({ venueId, action: "pause" })} className={outlineButton}>
                  {COPY.pauseAll}
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        <RecentSocialPosts posts={state.recent} />
      </div>
    );
  };

  return (
    <>
      <OwnerSheet
        open={open}
        onRequestClose={nav.closeSheet}
        closeGuard={closeGuard}
        eyebrow={venueName}
        title={COPY.title}
        size="tall"
        scrollKey={step}
        footer={
          step === "choices" && state ? (
            <WizardFooter
              variant="inline"
              onBack={leaveChoices}
              onNext={off ? leaveChoices : () => void save(choices, false, () => {
                setNotice(COPY.saved);
                nav.goBack(null);
              })}
              nextLabel={off ? COPY.done : COPY.save}
              nextHideChevron
              nextBusy={busy}
              nextDisabled={!off && (draft === null || invalid)}
            />
          ) : undefined
        }
      >
        <div className="space-y-3">
          {!state && !loadFailed ? <HightopLoader size="sm" className="py-6" /> : null}
          {loadFailed ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm font-bold text-ht-rose-300">
                {COPY.loadFailed}
              </p>
              <button
                type="button"
                onClick={() => {
                  setLoaded(null);
                  setAttempt((n) => n + 1);
                }}
                className={outlineButton}
              >
                {SOCIAL_POST_COPY.retry}
              </button>
            </div>
          ) : null}
          {notice ? (
            <p role="status" className="text-sm font-bold text-emerald-300">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm font-bold text-ht-rose-300">
              {error}
            </p>
          ) : null}
          {state ? (
            <SlideSteps
              steps={STEPS}
              current={step}
              renderStep={(shownStep) =>
                shownStep === "choices" ? (
                  <AdvertiseChoicesForm
                    subjects={state.subjects}
                    choices={choices}
                    target={target}
                    connected={connected}
                    onTarget={setTarget}
                    onChange={setDraft}
                    onToggle={toggle}
                  />
                ) : (
                  home()
                )
              }
            />
          ) : null}
        </div>
      </OwnerSheet>
      {dialog}
    </>
  );
};
