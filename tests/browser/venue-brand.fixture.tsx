import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { VenueBrandPictures } from "@/components/admin/sections/VenueBrandPictures";
import { AccountRow } from "@/components/owner/account/AccountRow";
import { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import { VenueBrandLoader } from "@/components/owner/brand/VenueBrandLoader";
import { ShareBrandSection } from "@/components/owner/social/ShareBrandSection";

const Account = () => {
  const [open, setOpen] = useState(true);
  const state = useVenueBrand("bar-1");
  return (
    <div className="rounded-2xl border border-ht-hairline bg-ht-surface px-4 shadow-ht-card">
      <AccountRow label="Your brand" open={open} onToggle={() => setOpen(!open)}>
        <VenueBrandLoader venueId="bar-1" state={state} withInstagram />
      </AccountRow>
    </div>
  );
};

const Share = () => <ShareBrandSection venueId="bar-1" state={useVenueBrand("bar-1")} />;

const view = new URLSearchParams(window.location.search).get("view");
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main className="p-4">
      {view === "share" ? <Share /> : view === "admin" ? <VenueBrandPictures venueId="bar-1" /> : <Account />}
    </main>
  </StrictMode>,
);
