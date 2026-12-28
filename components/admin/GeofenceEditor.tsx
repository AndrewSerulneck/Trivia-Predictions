"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { RadiusDial } from "@/components/admin/RadiusDial";
import { VenueMapPicker, type VenueMapPickerHandle } from "@/components/admin/VenueMapPicker";
import { adminField, adminLabel } from "@/lib/adminStyles";
import { requestPosition } from "@/lib/positionRequest";
import { VENUE_LOCATION } from "@/lib/themeTokens";
import {
  RADIUS_MAX,
  RADIUS_MIN,
  clampRadius,
  snapRadius,
  type GeofenceEditorChange,
  type PinSource,
  type RadiusPreset,
} from "@/lib/geofenceEditor";

/**
 * GeofenceEditor — venue-activation Phase 3 (docs/venue-activation-map-radius-plan.md).
 *
 * The one screen the whole plan exists for: map on top, the radius dial
 * directly beneath it, and the pin controls ("Use my current location",
 * provenance label, plain-language hint) between them — so the circle visibly
 * grows under your finger while you size it. No bottom sheet, no lat/long boxes
 * on the critical path (they live under "Advanced").
 *
 * State ownership, deliberately split:
 *  - This component owns only *interaction* state: the GPS request in flight,
 *    its error, the reported accuracy, whether the dial is mid-drag, and
 *    whether Advanced is open.
 *  - The caller (VenuesSection / ActivateVenueFlow, Phase 4) owns the venue
 *    form. Every change — pin drag, GPS fix, dial move, typed coordinate —
 *    arrives as one `GeofenceEditorValue` through `onChange`, carrying the
 *    `source` so the caller can keep its own provenance copy and clear
 *    `placeId` when the pin stops belonging to the looked-up Place.
 *
 * The `radiusEditing` loop closes here and nowhere else: RadiusDial's
 * `onEditingChange` → local state → VenueMapPicker's `radiusEditing` prop,
 * which thickens the circle stroke while you drag.
 */

type GeofenceEditorProps = {
  latitude: number | null;
  longitude: number | null;
  radius: number;
  /** Where the current pin came from — drives the provenance label. */
  source: PinSource;
  onChange: GeofenceEditorChange;
  /**
   * Fires only when the partner used the dial or a size chip, never for a pin move, GPS fix or manual entry.
   * Called with the clamped radius just before the matching `onChange`. Lets a caller tell a deliberate
   * radius pick from the shown radius echoed on a pin move (owner Venue Location page, plan Phase 5).
   */
  onRadiusChange?: (radius: number) => void;
  disabled?: boolean;
  /** Hide the Advanced lat/long disclosure (the mobile flow has its own). */
  hideAdvanced?: boolean;
  /** Partner page: show only the map and radius controls, without pin details or GPS. */
  hidePinDetails?: boolean;
  className?: string;
  /**
   * Editing venue-activation follow-up: on the edit flow the map and radius
   * dial start locked behind a summary card + "Edit location & geofence"
   * button, so a thumb scrolling past the map can't nudge the pin or resize
   * the geofence by accident. The partner map presentation can close back to
   * its locked preview without discarding drafts. Omit (or false) for the create flow,
   * where there's nothing destructive to protect yet.
   */
  startLocked?: boolean;
  /** Partner preview: keep one read-only map mounted across unlocking. Admin defaults to summary. */
  lockedView?: "summary" | "map";
  /**
   * Passed straight through to VenueMapPicker. Defaults to the admin-gated
   * maps-key route; the public self-serve signup wizard passes
   * "/api/signup/maps-key" (docs/partner-self-serve-signup-plan.md §4 Phase 1).
   */
  mapsKeyEndpoint?: string;
  /**
   * Radius domain for the dial and deliberate size picks. The map presentation
   * preserves the parent radius on pin changes. Defaults to admin (25–2000 m); the
   * self-serve signup wizard passes 50–200 m
   * (docs/partner-self-serve-signup-plan.md §4 Phase 2). Omitting both is
   * bit-identical to the pre-Phase-2 editor.
   */
  min?: number;
  max?: number;
  /** One-tap radius shortcut chips. Defaults to admin's; signup passes its own. */
  presets?: ReadonlyArray<RadiusPreset>;
  /** Shown under the message when "Use my current location" fails. */
  locateHelp?: ReactNode;
};

const GPS_OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };

const cardShell = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

export function GeofenceEditor({
  latitude,
  longitude,
  radius,
  source,
  onChange,
  onRadiusChange,
  disabled = false,
  hideAdvanced = false,
  hidePinDetails = false,
  className,
  startLocked = false,
  lockedView = "summary",
  mapsKeyEndpoint,
  min = RADIUS_MIN,
  max = RADIUS_MAX,
  presets,
  locateHelp,
}: GeofenceEditorProps) {
  const mapRef = useRef<VenueMapPickerHandle | null>(null);
  const editButtonRef = useRef<HTMLButtonElement | null>(null);
  const restoreEditFocusRef = useRef(false);
  const gpsRequestRef = useRef(0);
  const controlsId = useId();
  const [radiusEditing, setRadiusEditing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [locked, setLocked] = useState(startLocked);
  // Raw text for the Advanced boxes, so a half-typed "-104." isn't parsed to
  // NaN and thrown away between keystrokes. Cleared on blur, which re-derives
  // the display from the caller's (canonical, committed) coordinates — that
  // also picks up a pin moved by the map or GPS while Advanced sat open.
  const [latDraft, setLatDraft] = useState<string | null>(null);
  const [lngDraft, setLngDraft] = useState<string | null>(null);

  const hasPin = latitude !== null && longitude !== null;
  const value = clampRadius(snapRadius(radius, min, max), min, max);
  const mapPresentation = lockedView === "map";
  const displayRadius = mapPresentation ? radius : value;
  const readOnly = locked || disabled;
  const readOnlyRef = useRef(readOnly);
  useLayoutEffect(() => { readOnlyRef.current = readOnly; }, [readOnly]);
  // The pin and circle as they are now, for a location answer that arrives long after the tap.
  const currentRef = useRef({ latitude, longitude, radius: displayRadius });
  useLayoutEffect(() => {
    currentRef.current = { latitude, longitude, radius: displayRadius };
  }, [latitude, longitude, displayRadius]);
  useEffect(() => () => { gpsRequestRef.current += 1; }, []);
  useLayoutEffect(() => {
    if (locked && restoreEditFocusRef.current) {
      restoreEditFocusRef.current = false;
      editButtonRef.current?.focus();
    }
  }, [locked]);

  const emit = useCallback(
    (next: { lat: number; lng: number; radius: number; source: PinSource }) => {
      if (readOnlyRef.current) return;
      onChange({
        lat: next.lat,
        lng: next.lng,
        radius: mapPresentation ? next.radius : clampRadius(next.radius, min, max),
        source: next.source,
      });
    },
    [onChange, mapPresentation, min, max]
  );

  const handleRadiusChange = useCallback(
    (nextRadius: number) => {
      // Sizing the circle never moves the pin, and never changes its
      // provenance — a GPS-set pin is still a GPS-set pin at 600 m.
      if (readOnlyRef.current || latitude === null || longitude === null) return;
      onRadiusChange?.(clampRadius(nextRadius, min, max));
      emit({ lat: latitude, lng: longitude, radius: nextRadius, source });
    },
    [emit, onRadiusChange, latitude, longitude, source, min, max]
  );

  const handleMapDrag = useCallback(
    (lat: number, lng: number) => {
      if (readOnlyRef.current) return;
      setAccuracyMeters(null);
      setLocateError("");
      emit({ lat, lng, radius: displayRadius, source: "map" });
    },
    [emit, displayRadius]
  );

  /**
   * Lifted verbatim (behavior and copy) out of ActivateVenueFlow so the desktop
   * form gets a working "Use my current location" button for the first time —
   * it had none. The map is recentered imperatively as well as via props,
   * because a first-ever pin also needs the camera moved off DEFAULT_CENTER.
   */
  const useCurrentLocation = useCallback(() => {
    if (readOnlyRef.current) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocateError("This device can't share its location. Drag the pin on the map instead.");
      return;
    }
    setLocating(true);
    setLocateError("");
    const requestId = ++gpsRequestRef.current;
    const asked = currentRef.current;
    requestPosition(
      navigator.geolocation,
      (position) => {
        if (requestId !== gpsRequestRef.current) return;
        setLocating(false);
        // The answer can come minutes later. It never replaces a pin that was moved since the tap.
        const current = currentRef.current;
        if (current.latitude !== asked.latitude || current.longitude !== asked.longitude) return;
        setLocateError("");
        if (readOnlyRef.current) return;
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setAccuracyMeters(position.coords.accuracy);
        emit({ lat, lng, radius: current.radius, source: "gps" });
        mapRef.current?.recenter({ lat, lng });
      },
      (positionError) => {
        if (requestId !== gpsRequestRef.current) return;
        setLocating(false);
        setLocateError(
          positionError.code === positionError.PERMISSION_DENIED
            ? "Location is blocked for this browser. Allow it in your phone's settings, or drag the pin on the map."
            : "Couldn't get a fix. Try again near a window or outside, or drag the pin on the map."
        );
      },
      GPS_OPTIONS
    );
  }, [emit]);

  function commitAdvanced(nextLat: string, nextLng: string) {
    const lat = Number.parseFloat(nextLat);
    const lng = Number.parseFloat(nextLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
    setAccuracyMeters(null);
    emit({ lat, lng, radius: displayRadius, source: "manual" });
  }

  const latText = latDraft ?? (latitude === null ? "" : String(latitude));
  const lngText = lngDraft ?? (longitude === null ? "" : String(longitude));

  if (locked && !mapPresentation) {
    return (
      <div className={className ? `space-y-3 ${className}` : "space-y-3"}>
        <div className={cardShell}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">{pinLabel(hasPin, source, accuracyMeters)}</p>
              <p className="mt-0.5 text-xs text-slate-600">Geofence radius: {value} m</p>
              {hasPin ? (
                <p className="mt-0.5 font-mono text-caption text-slate-400">
                  {latitude.toFixed(5)}, {longitude.toFixed(5)}
                </p>
              ) : null}
            </div>
            {hasPin ? (
              <a
                href={`https://maps.google.com/?q=${latitude},${longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
              >
                Check ↗
              </a>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setLocked(false)}
            disabled={disabled}
            className="mt-3 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 active:bg-slate-50 disabled:opacity-60"
          >
            🔒 Edit location &amp; geofence
          </button>
          <p className="mt-2 text-xs text-slate-500">
            Locked so a stray tap can&apos;t move the pin or resize the radius. Tap to make changes.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={className ? `space-y-3 ${className}` : "space-y-3"}>
      {hasPin ? (
        <VenueMapPicker
          ref={mapRef}
          latitude={latitude}
          longitude={longitude}
          radius={displayRadius}
          readOnly={readOnly}
          radiusEditing={radiusEditing}
          onChange={handleMapDrag}
          mapsKeyEndpoint={mapsKeyEndpoint}
          hideInstructions={hidePinDetails}
        />
      ) : (
        // Lazy-mount: no coordinates yet means nothing to show, and mounting
        // the map anyway would burn a Maps API load on every venue form open
        // (Risk #2 in the plan).
        <div className="flex h-80 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
          <p className="text-sm font-semibold text-slate-700">The map appears once there&apos;s a pin</p>
          <p className="text-xs text-slate-500">
            Pick the address above, or tap “Use my current location” while you&apos;re standing in the venue.
          </p>
        </div>
      )}

      {locked ? (
        <div className={hidePinDetails ? undefined : cardShell}>
          {hidePinDetails ? null : (
            <>
              <p className="text-sm font-semibold text-slate-900">{pinLabel(hasPin, source, accuracyMeters)}</p>
              <p className="mt-0.5 text-xs text-slate-600">Geofence radius: {displayRadius} m</p>
            </>
          )}
          <button
            ref={editButtonRef}
            type="button"
            onClick={() => setLocked(false)}
            disabled={disabled}
            aria-expanded={false}
            aria-controls={controlsId}
            className={VENUE_LOCATION.editAction}
          >
            Edit location &amp; geofence
          </button>
        </div>
      ) : (
        <>
          {hidePinDetails ? null : (
            <div className={cardShell}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{pinLabel(hasPin, source, accuracyMeters)}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {hasPin
                      ? "Drag the pin to the door players walk through."
                      : "The geofence runs off this pin, not the street address."}
                  </p>
                  {hasPin ? (
                    <p className="mt-0.5 font-mono text-caption text-slate-400">
                      {latitude.toFixed(5)}, {longitude.toFixed(5)}
                    </p>
                  ) : null}
                </div>
                {hasPin ? (
                  <a
                    href={`https://maps.google.com/?q=${latitude},${longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Check ↗
                  </a>
                ) : null}
              </div>

              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={disabled || locating}
                className="mt-3 min-h-[48px] w-full rounded-xl border border-indigo-300 bg-indigo-50 px-4 text-sm font-semibold text-indigo-800 disabled:opacity-60"
              >
                {locating ? "Getting a fix…" : "📍 Use my current location"}
              </button>
              <p className="mt-2 text-xs text-slate-500">
                Standing inside the venue? Your phone&apos;s location is more accurate than any address lookup.
              </p>
              {locateError ? <p className="mt-2 text-xs text-amber-700">{locateError}</p> : null}
              {locateError ? locateHelp : null}
            </div>
          )}

          <div id={controlsId} className={cardShell}>
            {mapPresentation && startLocked ? (
              <div className="flex items-center justify-between gap-3">
                <span className={adminLabel}>Geofence size *</span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    restoreEditFocusRef.current = true;
                    gpsRequestRef.current++;
                    setLocating(false);
                    setRadiusEditing(false);
                    setLocked(true);
                  }}
                  className={VENUE_LOCATION.closeAction}
                >
                  Close
                </button>
              </div>
            ) : <span className={adminLabel}>Geofence size *</span>}
            <p className="mb-3 text-xs text-slate-500">
              How close a player must be to the pin to join. Drag to resize — the circle on the map follows.
            </p>
            <RadiusDial
              radius={value}
              onChange={handleRadiusChange}
              onEditingChange={setRadiusEditing}
              disabled={disabled || !hasPin}
              min={min}
              max={max}
              presets={presets}
            />
          </div>

          {hideAdvanced ? null : (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                aria-expanded={advancedOpen}
                aria-controls="geofence-advanced"
                className="flex min-h-[48px] w-full items-center justify-between px-4 text-left text-sm font-semibold text-slate-700"
              >
                Advanced — exact coordinates
                <span aria-hidden className="text-slate-400">{advancedOpen ? "▲" : "▼"}</span>
              </button>
              {advancedOpen ? (
                <div id="geofence-advanced" className="flex gap-3 border-t border-slate-100 px-4 py-4">
                  <div className="flex-1">
                    <label className={adminLabel} htmlFor="geofence-lat">
                      Latitude
                    </label>
                    <input
                      id="geofence-lat"
                      className={`${adminField} min-h-[44px]`}
                      inputMode="decimal"
                      disabled={disabled}
                      value={latText}
                      onBlur={() => setLatDraft(null)}
                      onChange={(event) => {
                        setLatDraft(event.target.value);
                        commitAdvanced(event.target.value, lngText);
                      }}
                    />
                  </div>
                  <div className="flex-1">
                    <label className={adminLabel} htmlFor="geofence-lng">
                      Longitude
                    </label>
                    <input
                      id="geofence-lng"
                      className={`${adminField} min-h-[44px]`}
                      inputMode="decimal"
                      disabled={disabled}
                      value={lngText}
                      onBlur={() => setLngDraft(null)}
                      onChange={(event) => {
                        setLngDraft(event.target.value);
                        commitAdvanced(latText, event.target.value);
                      }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Pin provenance copy, lifted from ActivateVenueFlow's `pinLabel` memo so the
 * wording stays identical across both surfaces. Exported for tests and for
 * Phase 4 call sites that render the label outside this card.
 */
export function pinLabel(hasPin: boolean, source: PinSource, accuracyMeters: number | null): string {
  if (!hasPin) return "No pin yet";
  if (source === "gps") {
    return accuracyMeters !== null
      ? `Pin set from your phone (±${Math.round(accuracyMeters)} m)`
      : "Pin set from your phone";
  }
  if (source === "map") return "Pin placed by hand on the map";
  if (source === "manual") return "Pin set from typed coordinates";
  if (source === "existing") return "Pin already on file";
  return "Pin set from the address lookup";
}
