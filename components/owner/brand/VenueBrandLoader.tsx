import { textLinkClass } from "@/components/owner/account/accountUi";
import { VenueBrandPanel } from "@/components/owner/brand/VenueBrandPanel";
import { HightopLoader } from "@/components/ui/HightopLoader";
import type { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import { VENUE_BRAND_COPY as COPY } from "@/lib/venueBrand";

/** The panel once the brand has loaded; until then the loader, or a way to try again. */
export const VenueBrandLoader = ({
  venueId,
  state,
  withInstagram,
  logoOnly,
}: {
  venueId: string;
  state: ReturnType<typeof useVenueBrand>;
  withInstagram?: boolean;
  logoOnly?: boolean;
}) => {
  if (state.brand) {
    return (
      <VenueBrandPanel
        key={venueId}
        venueId={venueId}
        brand={state.brand}
        onBrand={state.setBrand}
        withInstagram={withInstagram}
        logoOnly={logoOnly}
      />
    );
  }
  if (!state.failed) return <HightopLoader size="md" className="py-4" />;
  return (
    <div className="flex flex-col">
      <p role="alert" className="text-sm font-semibold text-ht-muted">
        {COPY.loadFailed}
      </p>
      <button type="button" onClick={state.retry} className={textLinkClass}>
        {COPY.retry}
      </button>
    </div>
  );
};
