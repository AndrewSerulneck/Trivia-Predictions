"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Plus, X } from "lucide-react";
import { labelClass, openFormClass, saveClass, textLinkClass } from "@/components/owner/account/accountUi";
import { FeedbackNote } from "@/components/owner/account/FeedbackNote";
import { InstagramField } from "@/components/owner/brand/InstagramField";
import {
  BRAND_PICTURE_ACCEPT,
  brandInk,
  MAX_BRAND_PHOTOS,
  VENUE_BRAND_COPY as COPY,
  type BrandPictureKind,
  type VenueBrand,
} from "@/lib/venueBrand";
import { changeVenueBrand, uploadBrandPicture } from "@/lib/venueBrandClient";
import { logoColor } from "@/lib/venueBrandImage";

// A bar's logo, photos and color (docs/instagram-growth-plan.md Phase B1), in Account Settings and in Share to social. Every
// change saves by itself. The host keys this by venue.

const addTileClass =
  "flex flex-col items-center justify-center gap-1 rounded-xl !border !border-dashed !border-ht-elevated-2 bg-ht-elevated text-caption !font-black text-ht-muted disabled:opacity-60";

/** The color itself, with text on it in the ink our posts would use. SVG, since the color is data and not a class. */
const Swatch = ({ color }: { color: string }) => (
  <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0 rounded-xl border border-ht-elevated-2" role="img" aria-label={color}>
    <rect width="44" height="44" fill={color} />
    <text x="22" y="28" textAnchor="middle" fontSize="17" fontWeight="900" fill={brandInk(color)}>
      Aa
    </text>
  </svg>
);

export const VenueBrandPanel = ({
  venueId,
  brand,
  onBrand,
  withInstagram = false,
  logoOnly = false,
}: {
  venueId: string;
  brand: VenueBrand;
  onBrand: (brand: VenueBrand) => void;
  /** Off in Share to social, which has its own Instagram box. */
  withInstagram?: boolean;
  /** The setup screens after sign-up ask for the logo alone (Phase D3). */
  logoOnly?: boolean;
}) => {
  const [busy, setBusy] = useState<BrandPictureKind | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftColor, setDraftColor] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<{ logo: string; color: string | null } | null>(null);
  const logoInput = useRef<HTMLInputElement | null>(null);
  const photoInput = useRef<HTMLInputElement | null>(null);

  // The logo's own color is offered only while the bar has picked none.
  const logoUrl = brand.color || logoOnly ? null : (brand.logo?.url ?? null);
  useEffect(() => {
    if (!logoUrl) return;
    let cancelled = false;
    void logoColor(logoUrl).then((color) => {
      if (!cancelled) setSuggested({ logo: logoUrl, color });
    });
    return () => {
      cancelled = true;
    };
  }, [logoUrl]);
  const suggestion = suggested?.logo === logoUrl ? suggested.color : null;

  const run = async (what: BrandPictureKind | "save", work: () => Promise<VenueBrand>) => {
    if (busy) return;
    setBusy(what);
    setError(null);
    try {
      onBrand(await work());
      if (what === "save") setDraftColor(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : COPY.saveFailed);
    } finally {
      setBusy(null);
    }
  };

  const chosen = (kind: BrandPictureKind) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // So choosing the same file again after an error still counts as a change.
    event.target.value = "";
    if (file) void run(kind, () => uploadBrandPicture(venueId, kind, file));
  };
  const remove = (path: string) => () => void run("save", () => changeVenueBrand(venueId, { type: "remove", path }));
  const saveColor = (color: string | null) => () => void run("save", () => changeVenueBrand(venueId, { type: "color", color }));

  const color = draftColor ?? brand.color;

  return (
    <div className="space-y-5" data-venue-brand-panel="">
      <section aria-label={COPY.logo} className="space-y-2">
        {logoOnly ? null : <p className={labelClass}>{COPY.logo}</p>}
        <input ref={logoInput} type="file" accept={BRAND_PICTURE_ACCEPT} aria-label={COPY.addLogo} onChange={chosen("logo")} className="hidden" />
        {brand.logo ? (
          <div className="flex items-center gap-4">
            {/* Mid-grey, so a white logo and a black one both show. */}
            <img
              src={brand.logo.url}
              crossOrigin="anonymous"
              alt="Your logo"
              className="h-24 w-24 shrink-0 rounded-xl bg-slate-500 object-contain p-2"
            />
            <div className="flex flex-col items-start">
              <button type="button" disabled={busy !== null} onClick={() => logoInput.current?.click()} className={textLinkClass}>
                {busy === "logo" ? COPY.adding : COPY.change}
              </button>
              <button type="button" disabled={busy !== null} onClick={remove(brand.logo.path)} className={textLinkClass}>
                {COPY.remove}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" disabled={busy !== null} onClick={() => logoInput.current?.click()} className={`${addTileClass} h-24 w-24`}>
            <Plus className="h-5 w-5" aria-hidden />
            {busy === "logo" ? COPY.adding : COPY.addLogo}
          </button>
        )}
      </section>

      {logoOnly ? null : (
        <>
          <section aria-label={COPY.photos} className="space-y-2">
            <p className={labelClass}>{COPY.photos}</p>
            <input ref={photoInput} type="file" accept={BRAND_PICTURE_ACCEPT} aria-label={COPY.addPhoto} onChange={chosen("photo")} className="hidden" />
            <div className="grid grid-cols-3 gap-2">
              {brand.photos.map((photo, index) => (
                <div key={photo.path} className="relative">
                  <img
                    src={photo.url}
                    crossOrigin="anonymous"
                    alt={`Photo ${index + 1}`}
                    className="aspect-square w-full rounded-xl bg-ht-elevated object-cover"
                  />
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={remove(photo.path)}
                    aria-label={`${COPY.remove} photo ${index + 1}`}
                    className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end !border-0 !bg-transparent !p-1.5"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white">
                      <X className="h-4 w-4" aria-hidden />
                    </span>
                  </button>
                </div>
              ))}
              {brand.photos.length < MAX_BRAND_PHOTOS ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => photoInput.current?.click()}
                  className={`${addTileClass} aspect-square w-full`}
                >
                  <Plus className="h-5 w-5" aria-hidden />
                  {busy === "photo" ? COPY.adding : COPY.addPhoto}
                </button>
              ) : null}
            </div>
          </section>

          <section aria-label={COPY.color} className="space-y-2">
            <p className={labelClass}>{COPY.color}</p>
            <div className="flex flex-wrap items-center gap-3">
              {color ? <Swatch color={color} /> : null}
              {/* The real color input covers the button: a tap anywhere opens the phone's own picker. */}
              <span className={`${openFormClass} relative overflow-hidden !self-auto focus-within:ring-2 focus-within:ring-ht-cyan-400`}>
                {color ? COPY.change : COPY.pickColor}
                <input
                  type="color"
                  aria-label={COPY.pickColor}
                  disabled={busy !== null}
                  value={color ?? suggestion ?? "#1f6feb"}
                  onChange={(event) => setDraftColor(event.target.value.toLowerCase())}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
              {/* Keyed: Save must not turn into Remove under the finger. */}
              {draftColor && draftColor !== brand.color ? (
                <button key="save" type="button" disabled={busy !== null} onClick={saveColor(draftColor)} className={saveClass}>
                  {COPY.save}
                </button>
              ) : brand.color ? (
                <button key="remove" type="button" disabled={busy !== null} onClick={saveColor(null)} className={`${textLinkClass} !self-auto`}>
                  {COPY.remove}
                </button>
              ) : null}
            </div>
            {suggestion && !color ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={saveColor(suggestion)}
                className="flex min-h-11 items-center gap-3 !border-0 text-left text-sm !font-black text-ht-cyan-300 [&:not(:disabled)]:!px-0"
              >
                <Swatch color={suggestion} />
                {COPY.logoColor}
              </button>
            ) : null}
          </section>
        </>
      )}

      {withInstagram ? <InstagramField venueId={venueId} /> : null}
      {error ? <FeedbackNote feedback={{ kind: "error", text: error }} /> : null}
    </div>
  );
};
