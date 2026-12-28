"use client";

import { useEffect, useMemo, useState } from "react";
import { ImageOff } from "lucide-react";
import { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import type { SectionLoad } from "@/components/owner/dashboard/LiveGamesSection";
import { OwnerSheet } from "@/components/owner/sheet/OwnerSheet";
import { ShareBrandSection } from "@/components/owner/social/ShareBrandSection";
import { ShareCaption } from "@/components/owner/social/ShareCaption";
import { ShareEditPanel } from "@/components/owner/social/ShareEditPanel";
import { postNowProps } from "@/components/owner/social/postNowProps";
import { SocialPostNowPanel } from "@/components/owner/social/SocialPostNowPanel";
import { Check, chipClass, Heading, outlineButton } from "@/components/owner/social/shareUi";
import { isCurrentPicture, useSharePictures, type PictureJob } from "@/components/owner/social/useSharePictures";
import { useShareReel, type ShareMedia } from "@/components/owner/social/useShareReel";
import { HightopLoader } from "@/components/ui/HightopLoader";
import type { OwnerCompetition } from "@/lib/ownerRewardDisplay";
import { promoCaption, WHATS_ON_HASHTAGS, type PromoCaptionInput } from "@/lib/promo/promoCaptions";
import { PROMO_SIZES, SHARE_SOCIAL_COPY as COPY, type PromoSize } from "@/lib/promo/promoCopy";
import { prizesForGame, refusedPrizeMessage } from "@/lib/promo/promoPrizes";
import { DEFAULT_PROMO_MUSIC_ID, PROMO_MUSIC } from "@/lib/promo/promoSounds";
import { promoFocusOption, type PromoFocus, type PromoOption } from "@/lib/promo/promoSubjects";
import { promoTemplateFor } from "@/lib/promo/promoTemplates";
import { firstPostStyle } from "@/lib/promo/posts/buildPost";
import { postOptions } from "@/lib/promo/posts/postOptions";
import { postPhotoChoices } from "@/lib/promo/posts/postPhotos";
import { POST_STYLE_IDS, type PostBar, type PostFormat, type PostStyleId, type PostSubject, type WhatsOnSubject } from "@/lib/promo/posts/postTypes";
import { gameSubject } from "@/lib/promo/posts/postWords";
import { whatsOn } from "@/lib/promo/posts/whatsOn";
import { isSocialPostNowLive } from "@/lib/social/flags";
import { saveStoryImageToDownloads } from "@/lib/socialShare/platform/webStoryPlatform";
import { shareStoryImage } from "@/lib/socialShare/sharePipeline";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";
import {
  INSTAGRAM_HANDLE_INVALID_MESSAGE,
  parseInstagramHandle,
  SHARE_DETAILS_COPY,
  type VenueShareDetails,
} from "@/lib/venueShareDetails";
import { fetchVenueShareDetails, forgetVenueShareDetails, patchVenueShareDetails } from "@/lib/venueShareDetailsClient";
import type { OwnerSchedule } from "@/types";

// Share to social (docs/instagram-growth-plan.md Phase B4, `?sheet=social`). ONE screen: pick a game, or "What's on", then one of
// three finished pictures (one per style), then Share or Download. A Reel is that picture's Story, in motion. Ticks for the prize,
// address and Instagram handle, and "Change photo", are behind "Edit"; there is a caption to copy.
//
// "Edit" ticks are for this post only; they never change the venue's "On shared pictures" setting for players' share pictures
// (Andrew, 2026-11-04). The one write is saving a handle when the venue has none yet.
//
// Post now (SocialPostNowPanel: Instagram and a Facebook Page) is under Share and Download, only for the venues in
// lib/social/flags.ts (docs/instagram-growth-plan.md C2). It gets what to post only through postNowProps: `format` is "story"
// while a Reel is picked, so it is never passed straight through.
//
// Cost: two small GETs of its own (the venue's share details, and its logo and photos), each cached per venue. The games and prizes
// are the dashboard's already-loaded lists. The pictures and the Reel are made on the partner's device (lib/promo/posts/,
// lib/promo/promoReelRender.ts): one ready-made photo and one logo from public storage, then the browser's copy.

export type ShareToSocialSheetProps = {
  nav: UseOwnerSheetResult;
  venueId: string;
  venueName: string;
  games: SectionLoad<OwnerSchedule>;
  rewards: SectionLoad<OwnerCompetition>;
  /** "Now" for upcoming-vs-past, as the dashboard stamped it. */
  nowMs: number;
  /** The game or prize just created: the sheet opens on it (plan §4.5). Null = the first game. */
  focus?: PromoFocus | null;
};

/** One line of the game list: a game, or the list of what's on. */
type Entry = { key: string; label: string; scheduleId: string | null } & ({ option: PromoOption; list: null } | { option: null; list: WhatsOnSubject });

const ASPECT: Record<PostFormat, string> = { post: "aspect-[4/5]", story: "aspect-[9/16]" };

const inTurnFrom = <T,>(list: readonly T[], step: number): T[] => {
  const at = list.length > 0 ? step % list.length : 0;
  return [...list.slice(at), ...list.slice(0, at)];
};

export const ShareToSocialSheet = ({
  nav,
  venueId,
  venueName,
  games,
  rewards,
  nowMs,
  focus = null,
}: ShareToSocialSheetProps) => {
  const open = nav.sheet === "social";
  const [optionKey, setOptionKey] = useState<string | null>(null);
  const [hiddenPrizeIds, setHiddenPrizeIds] = useState<readonly string[]>([]);
  const [size, setSize] = useState<PromoSize>("post");
  const [chosenStyle, setChosenStyle] = useState<PostStyleId | null>(null);
  const [photoStep, setPhotoStep] = useState(0);
  const [editing, setEditing] = useState(false);
  const [musicId, setMusicId] = useState<string | null>(DEFAULT_PROMO_MUSIC_ID || null);
  const [loadedDetails, setLoadedDetails] = useState<{ venueId: string; details: VenueShareDetails } | null>(null);
  const [detailsLoad, setDetailsLoad] = useState<{ venueId: string; state: "error" } | null>(null);
  const [detailsAttempt, setDetailsAttempt] = useState(0);
  // The ticks are "this post only" (D33/D36): handle on when saved, address off, whatever the venue's "On shared pictures"
  // setting (for players' pictures) says. Pinned in tests/components.share-to-social-sheet.test.ts.
  const [showAddress, setShowAddress] = useState(false);
  /** null = the default: on when the venue has a handle saved. */
  const [showHandle, setShowHandle] = useState<boolean | null>(null);
  const [handleDraft, setHandleDraft] = useState("");
  const [handleError, setHandleError] = useState<string | null>(null);
  const [savingHandle, setSavingHandle] = useState(false);
  const [renderAttempt, setRenderAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  /** Post now has its own caption box on screen, so the one to copy isn't shown as well. */
  const [captionInPostNow, setCaptionInPostNow] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const brandState = useVenueBrand(open ? venueId : "");
  const brand = brandState.brand;
  /** The bar's own photos: null while they load, none when they couldn't be. */
  const ownPhotos = brand ? JSON.stringify(brand.photos.map(({ path }) => path)) : brandState.failed ? "[]" : null;
  const [seenPhotos, setSeenPhotos] = useState(ownPhotos);

  // New photos of its own: start from the first again, or "Change photo" would step past the one just added.
  if (ownPhotos !== null && ownPhotos !== seenPhotos) {
    setSeenPhotos(ownPhotos);
    if (seenPhotos !== null) setPhotoStep(0);
  }

  // A closed sheet starts fresh next time (adjust-during-render, react-hooks/set-state-in-effect).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setOptionKey(null);
      setHiddenPrizeIds([]);
      setShowAddress(false);
      setShowHandle(null);
      setHandleDraft("");
      setHandleError(null);
      setSize("post");
      setChosenStyle(null);
      setPhotoStep(0);
      setEditing(false);
      setMusicId(DEFAULT_PROMO_MUSIC_ID || null);
      setNotice("");
    }
  }

  const ready = games.status === "ready" && rewards.status === "ready";
  const failed = games.status === "error" || rewards.status === "error";
  const schedules = useMemo(() => (games.status === "ready" ? games.items : []), [games]);
  const prizeSources = useMemo(() => (rewards.status === "ready" ? rewards.items : []), [rewards]);
  const options = useMemo(() => postOptions({ schedules, prizes: prizeSources, nowMs }), [schedules, prizeSources, nowMs]);
  const entries = useMemo(
    (): Entry[] => [
      ...options.map((option): Entry => ({ key: option.key, label: option.label, scheduleId: option.scheduleId, option, list: null })),
      ...(["week", "month"] as const).flatMap((range): Entry[] => {
        const list = whatsOn({ schedules, prizes: prizeSources, nowMs, range });
        return list ? [{ key: `whats_on:${range}`, label: list.title.join(" "), scheduleId: null, option: null, list }] : [];
      }),
    ],
    [options, schedules, prizeSources, nowMs],
  );
  const focusOption = useMemo(() => promoFocusOption(options, prizeSources, focus), [options, prizeSources, focus]);
  const entry = entries.find((one) => one.key === (optionKey ?? focusOption?.key)) ?? entries[0] ?? null;
  const template = entry?.option ? promoTemplateFor(entry.option.game) : null;
  const details = loadedDetails?.venueId === venueId ? loadedDetails.details : null;
  /** What the state allows (lib/alcoholRules.ts). Undefined until the details are in, or when they couldn't be read. */
  const venueState = details ? (details.state ?? null) : undefined;
  const gamePrizes = useMemo(
    () => (entry?.option ? prizesForGame(prizeSources, entry.option.game, entry.option.scheduleId, venueState) : []),
    [entry, prizeSources, venueState],
  );
  const refusedPrize = details && entry?.option ? refusedPrizeMessage(prizeSources, entry.option.game, entry.option.scheduleId, venueState) : null;
  const shownPrizes = gamePrizes.filter((prize) => !hiddenPrizeIds.includes(prize.id));
  const detailsFailed = !details && detailsLoad?.venueId === venueId;
  const savedHandle = details?.instagramHandle ?? null;
  const handleOn = showHandle ?? Boolean(savedHandle);
  const draftHandle = parseInstagramHandle(handleDraft);
  const typedHandle = draftHandle.ok ? draftHandle.handle : null;
  const venueAddress = details?.address ?? null;

  const subject: PostSubject | null = entry?.option && template ? gameSubject(template, entry.option.when, shownPrizes) : (entry?.list ?? null);
  // Only a SAVED handle goes on the picture or Reel (Phase 17): typing never redraws or discards a finished Reel.
  const bar: PostBar = { name: venueName, address: showAddress ? venueAddress : null, handle: handleOn ? savedHandle : null };
  // A Reel's pictures are the Story ones: the Reel ends on the picked one.
  const format: PostFormat = size === "reel" ? "story" : size;
  const hasOwnPhoto = (brand?.photos.length ?? 0) > 0;
  const firstStyle = firstPostStyle(hasOwnPhoto);
  const styles = [firstStyle, ...POST_STYLE_IDS.filter((style) => style !== firstStyle)];
  const picked = chosenStyle ?? firstStyle;
  // Drawn once the brand and the details are in (or have failed), so three pictures aren't drawn twice.
  const jobs: PictureJob[] | null =
    open && ready && subject && (brand || brandState.failed) && (details || detailsFailed)
      ? styles.map((style) => {
          const post = {
            format,
            style,
            subject,
            bar,
            color: brand?.color ?? null,
            logoUrl: brand?.logo?.url ?? null,
            photos: inTurnFrom(postPhotoChoices(subject, style, brand?.photos ?? []), photoStep),
          };
          const { photos, ...shown } = post;
          return { style, key: JSON.stringify([shown, photos[0]?.id]), post };
        })
      : null;
  const { pictures, failedKeys } = useSharePictures(jobs, picked, renderAttempt);
  const job = jobs?.find((one) => one.style === picked) ?? null;
  const picture = pictures[picked] ?? null;
  const fresh = isCurrentPicture(picture, job?.key, renderAttempt) ? picture : null;
  const renderFailed = Boolean(job && !fresh && failedKeys.includes(job.key));

  // Said, never in the way: the post can still be shared as it is (I27).
  const brandMissing = brandState.failed || Boolean(fresh?.missing);
  const notLoaded = [...(brandMissing ? [COPY.brandMissing] : []), ...(detailsFailed ? [COPY.detailsLoadFailed] : [])];
  const loadAgain = () => {
    if (brandState.failed) brandState.retry();
    if (fresh?.missing) setRenderAttempt((n) => n + 1);
    if (detailsFailed) {
      setDetailsLoad(null);
      setDetailsAttempt((n) => n + 1);
    }
  };

  const fileSlug = template?.fileSlug ?? "whats-on";
  const name = template?.name ?? entry?.label ?? "";
  const reel = useShareReel({
    open,
    picked: size === "reel",
    reelKey: JSON.stringify([job?.key, musicId, renderAttempt]),
    input: job ? { post: job.post, musicId } : null,
    fileName: `hightop-${fileSlug}-reel.mp4`,
  });
  const isReel = size === "reel" && reel.supported === true;
  const sizes = PROMO_SIZES.filter((one) => one !== "reel" || reel.supported === true);
  const captionInput: PromoCaptionInput | null = subject
    ? {
        subject,
        hashtags: template?.hashtags ?? WHATS_ON_HASHTAGS,
        venueName,
        address: venueAddress,
        prizes: entry?.option ? shownPrizes : [],
      }
    : null;
  const caption = captionInput ? promoCaption(captionInput) : "";
  const postNowLive = isSocialPostNowLive(venueId);

  // The venue's saved Instagram handle: ShareDetailsPanel's cached GET, at most one per venue per visit.
  useEffect(() => {
    if (!open || !venueId) return;
    let cancelled = false;
    fetchVenueShareDetails(venueId).then(
      (next) => {
        if (cancelled) return;
        setLoadedDetails({ venueId, details: next });
        setDetailsLoad(null);
      },
      () => {
        if (!cancelled) setDetailsLoad({ venueId, state: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [open, venueId, detailsAttempt]);

  const media: ShareMedia | null = isReel
    ? reel.ready
    : fresh
      ? { blob: fresh.blob, url: fresh.url, fileName: `hightop-${fileSlug}-${format}.jpg`, fileType: "image/jpeg", canShare: fresh.canShare }
      : null;

  const share = async () => {
    if (!media || busy) return;
    setBusy(true);
    const result = await shareStoryImage({ blob: media.blob, fileName: media.fileName, fileType: media.fileType, title: name });
    if (result.status === "shared") setNotice("");
    else if (result.status === "unsupported" || result.status === "failed") {
      saveStoryImageToDownloads({ blob: media.blob, fileName: media.fileName });
      setNotice(COPY.shareUnavailable);
    }
    setBusy(false);
  };

  const download = () => {
    if (!media) return;
    const saved = saveStoryImageToDownloads({ blob: media.blob, fileName: media.fileName });
    setNotice(saved.status === "saved" ? COPY.saved : isReel ? COPY.reelFailed : COPY.renderFailed);
  };

  /** Saves a first handle for the venue (players' "On shared pictures" choices are sent back unchanged). */
  const saveHandle = async () => {
    if (!details || savingHandle) return;
    if (!typedHandle) {
      setHandleError(INSTAGRAM_HANDLE_INVALID_MESSAGE);
      return;
    }
    const savingVenueId = venueId;
    setSavingHandle(true);
    setHandleError(null);
    try {
      const saved = await patchVenueShareDetails(savingVenueId, { ...details, instagramHandle: typedHandle });
      setLoadedDetails({ venueId: savingVenueId, details: saved });
      setHandleDraft("");
    } catch (error) {
      setHandleError(error instanceof Error ? error.message : SHARE_DETAILS_COPY.saveFailed);
    } finally {
      setSavingHandle(false);
    }
  };

  /** Picking an Instagram account may have saved its @name for the venue: read it again. */
  const readDetailsAgain = () => {
    forgetVenueShareDetails(venueId);
    setDetailsAttempt((n) => n + 1);
  };

  const pick = (key: string) => {
    setOptionKey(key);
    setHiddenPrizeIds([]);
    setPhotoStep(0);
    setNotice("");
  };

  return (
    <OwnerSheet open={open} onRequestClose={nav.closeSheet} eyebrow={venueName} title={COPY.sheetTitle} size="tall">
      <div className="space-y-5">
        <p className="text-sm font-semibold text-ht-muted">{COPY.intro}</p>

        {!ready && !failed ? <HightopLoader size="sm" className="py-6" /> : null}
        {failed ? (
          <p role="alert" className="text-sm font-bold text-ht-rose-300">
            {COPY.loadFailed}
          </p>
        ) : null}
        {ready && entries.length === 0 ? (
          <p role="status" className="text-sm font-bold text-ht-muted">
            {COPY.noGames}
          </p>
        ) : null}

        {ready && entry ? (
          <>
            <section className="space-y-2" aria-label={COPY.gameHeading}>
              <Heading>{COPY.gameHeading}</Heading>
              <div className="grid grid-cols-2 gap-2">
                {entries.map((one) => (
                  <button key={one.key} type="button" aria-pressed={one.key === entry.key} onClick={() => pick(one.key)} className={chipClass(one.key === entry.key)}>
                    <span className="min-w-0 break-words">{one.label}</span>
                    <Check on={one.key === entry.key} />
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2" aria-label={COPY.formatHeading}>
              <Heading>{COPY.formatHeading}</Heading>
              <div className={`grid gap-2 ${sizes.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                {sizes.map((one) => (
                  <button
                    key={one}
                    type="button"
                    aria-pressed={one === size}
                    onClick={() => {
                      setSize(one);
                      setNotice("");
                    }}
                    className={`min-h-12 rounded-xl border px-3 py-2 text-center text-sm font-black ${
                      one === size ? "border-ht-cyan-500 bg-ht-cyan-500/10 text-ht-primary" : "border-ht-hairline bg-ht-elevated text-ht-muted"
                    }`}
                  >
                    <span className="block">{COPY.formats[one]}</span>
                    <span className="block text-xs font-semibold text-ht-muted">{COPY.formatHints[one]}</span>
                  </button>
                ))}
              </div>
            </section>

            {isReel ? (
              <section className="space-y-2" aria-label={COPY.musicHeading}>
                <Heading>{COPY.musicHeading}</Heading>
                <div className="grid grid-cols-2 gap-2">
                  {[...PROMO_MUSIC.map((track) => ({ id: track.id as string | null, name: track.name })), { id: null, name: COPY.noMusic }].map((track) => (
                    <button
                      key={track.id ?? "none"}
                      type="button"
                      aria-pressed={track.id === musicId}
                      onClick={() => {
                        setMusicId(track.id);
                        setNotice("");
                      }}
                      className={chipClass(track.id === musicId)}
                    >
                      <span className="min-w-0 break-words">{track.name}</span>
                      <Check on={track.id === musicId} />
                    </button>
                  ))}
                </div>
                <p className="text-xs font-semibold text-ht-muted">{COPY.musicHint}</p>
              </section>
            ) : null}

            <section className="space-y-2" aria-label={COPY.picturesHeading}>
              <Heading>{COPY.picturesHeading}</Heading>
              <div className="grid grid-cols-3 gap-2">
                {styles.map((style) => {
                  const thumbnail = pictures[style];
                  const key = jobs?.find((one) => one.style === style)?.key;
                  const current = isCurrentPicture(thumbnail ?? null, key, renderAttempt);
                  const couldNotDraw = !thumbnail && Boolean(key && failedKeys.includes(key));
                  return (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={style === picked}
                      aria-label={COPY.styles[style]}
                      onClick={() => {
                        setChosenStyle(style);
                        setNotice("");
                      }}
                      className={`block overflow-hidden rounded-lg !border-2 !p-0 ${style === picked ? "!border-ht-cyan-500" : "!border-transparent"}`}
                    >
                      {thumbnail ? (
                        <img src={thumbnail.url} alt="" className={`h-auto w-full transition-opacity ${current ? "opacity-100" : "opacity-50"}`} />
                      ) : (
                        <span className={`flex w-full items-center justify-center bg-ht-elevated ${ASPECT[format]}`}>
                          {couldNotDraw ? <ImageOff aria-hidden className="h-6 w-6 text-ht-muted" /> : <HightopLoader size="sm" />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col items-center gap-3 rounded-2xl bg-ht-elevated p-3">
                {isReel ? (
                  // Played live on this canvas (half size is plenty on screen); hidden when not playing.
                  <canvas
                    ref={reel.canvasRef}
                    width={540}
                    height={960}
                    aria-label={`${name} ${COPY.formats.reel.toLowerCase()}`}
                    className={`h-auto w-full max-w-[15rem] rounded-xl shadow-ht-card ${reel.previewing ? "block" : "hidden"}`}
                  />
                ) : null}
                {isReel && reel.ready && !reel.previewing ? (
                  <video
                    key={reel.ready.url}
                    src={reel.ready.url}
                    poster={fresh?.url}
                    controls
                    playsInline
                    className="h-auto w-full max-w-[15rem] rounded-xl shadow-ht-card"
                  />
                ) : reel.previewing ? null : renderFailed ? (
                  <div className="space-y-2 py-8 text-center">
                    <p role="alert" className="text-sm font-bold text-ht-rose-300">
                      {COPY.renderFailed}
                    </p>
                    <button type="button" onClick={() => setRenderAttempt((n) => n + 1)} className={outlineButton}>
                      {COPY.retry}
                    </button>
                  </div>
                ) : picture ? (
                  // The last picture stays up (dimmed) while the next one is drawn; Share/Download wait for it.
                  <img
                    src={picture.url}
                    alt={`${name} ${COPY.formats[size].toLowerCase()}`}
                    aria-busy={!fresh}
                    className={`h-auto w-full rounded-xl shadow-ht-card transition-opacity ${
                      format === "story" ? "max-w-[15rem]" : "max-w-[20rem]"
                    } ${fresh ? "opacity-100" : "opacity-50"}`}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 py-10">
                    <HightopLoader size="sm" />
                    <p className="text-xs font-semibold text-ht-muted">{COPY.making}</p>
                  </div>
                )}
                {isReel && !reel.ready ? (
                  <button
                    type="button"
                    onClick={() => (reel.previewing ? reel.stop() : void reel.play())}
                    disabled={!job || reel.current?.status === "making"}
                    className={outlineButton}
                  >
                    {reel.previewing ? COPY.stopPreview : COPY.playPreview}
                  </button>
                ) : null}
              </div>
              {refusedPrize ? (
                <p role="status" className="text-footnote font-semibold text-ht-muted">
                  {refusedPrize}
                </p>
              ) : null}
            </section>

            {notice ? (
              <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm font-bold text-emerald-300">
                {notice}
              </p>
            ) : null}

            {isReel && reel.current?.status === "making" ? (
              <div role="status" className="space-y-2">
                <p className="text-sm font-bold text-ht-primary">
                  {COPY.makingReel} {Math.round(reel.current.progress * 100)}%
                </p>
                <progress
                  max={100}
                  value={Math.round(reel.current.progress * 100)}
                  aria-label={COPY.makingReel}
                  className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-ht-cyan-500 [&::-webkit-progress-bar]:bg-ht-hairline [&::-webkit-progress-value]:bg-ht-cyan-500"
                />
              </div>
            ) : null}
            {isReel && reel.current?.status === "error" ? (
              <p role="alert" className="text-sm font-bold text-ht-rose-300">
                {reel.current.unsupported ? COPY.reelUnsupported : COPY.reelFailed}
              </p>
            ) : null}

            {notLoaded.length > 0 ? (
              <div role="alert" className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-footnote font-semibold text-ht-muted">
                  {notLoaded.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
                <button type="button" onClick={loadAgain} className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-black text-ht-cyan-300">
                  {COPY.retry}
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {isReel && !reel.ready ? (
                <button
                  type="button"
                  onClick={() => void reel.make()}
                  disabled={!job || reel.current?.status === "making"}
                  className="min-h-12 rounded-xl bg-ht-cyan-500 px-4 text-sm font-black text-slate-950 disabled:opacity-60 sm:col-span-2"
                >
                  {COPY.makeReel}
                </button>
              ) : null}
              {media?.canShare ? (
                <button
                  type="button"
                  onClick={() => void share()}
                  disabled={busy}
                  className="min-h-12 rounded-xl bg-ht-cyan-500 px-4 text-sm font-black text-slate-950 disabled:opacity-60"
                >
                  {COPY.share}
                </button>
              ) : null}
              {isReel && !reel.ready ? null : (
                <button
                  type="button"
                  onClick={download}
                  disabled={!media}
                  className={`min-h-12 rounded-xl px-4 text-sm font-black disabled:opacity-50 ${
                    media?.canShare ? "border border-ht-hairline text-ht-primary" : "bg-ht-cyan-500 text-slate-950"
                  }`}
                >
                  {COPY.download}
                </button>
              )}
            </div>

            {postNowLive ? (
              <SocialPostNowPanel
                {...postNowProps({
                  open,
                  venueId,
                  isReel,
                  pictureFormat: format,
                  musicId,
                  media,
                  post: subject && captionInput ? { subject, scheduleId: entry.scheduleId, caption: captionInput } : null,
                  shownPrizes,
                  venueState,
                })}
                onCaptionBox={setCaptionInPostNow}
                onAccountPicked={readDetailsAgain}
              />
            ) : null}

            <button type="button" aria-expanded={editing} onClick={() => setEditing((on) => !on)} className={`w-full ${outlineButton}`}>
              {COPY.edit}
            </button>
            {editing ? (
              <ShareEditPanel
                prizes={entry.option ? gamePrizes : []}
                hiddenPrizeIds={hiddenPrizeIds}
                onTogglePrize={(id) =>
                  setHiddenPrizeIds((current) => (current.includes(id) ? current.filter((one) => one !== id) : [...current, id]))
                }
                address={venueAddress ? { value: venueAddress, on: showAddress, onToggle: () => setShowAddress((on) => !on) } : null}
                handle={
                  details
                    ? {
                        saved: savedHandle,
                        on: handleOn,
                        onToggle: () => {
                          setShowHandle(!handleOn);
                          setHandleError(null);
                        },
                        draft: handleDraft,
                        onDraft: (value) => {
                          setHandleDraft(value);
                          setHandleError(null);
                        },
                        draftValid: draftHandle.ok,
                        canSave: !savingHandle && Boolean(typedHandle),
                        saving: savingHandle,
                        error: handleError,
                        onSave: () => void saveHandle(),
                      }
                    : null
                }
                onChangePhoto={() => setPhotoStep((step) => step + 1)}
              />
            ) : null}

            {open ? <ShareBrandSection key={venueId} venueId={venueId} state={brandState} /> : null}

            {caption && size !== "story" && !captionInPostNow ? <ShareCaption key={caption} caption={caption} /> : null}
          </>
        ) : null}
      </div>
    </OwnerSheet>
  );
};
