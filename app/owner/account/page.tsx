"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AccountLinkRow, AccountRow } from "@/components/owner/account/AccountRow";
import { AccountSwitch } from "@/components/owner/account/AccountSwitch";
import { GENERIC_ERROR, readReply, type OwnerAccount } from "@/components/owner/account/accountUi";
import { BrandRowPanel } from "@/components/owner/account/BrandRowPanel";
import { EmailForm } from "@/components/owner/account/EmailForm";
import { PasswordForm } from "@/components/owner/account/PasswordForm";
import { TvsPanel } from "@/components/owner/account/TvsPanel";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { ownerAuthRecoveryPath, ownerSignInPathFromHere } from "@/lib/ownerAuthCodes";
import { VENUE_BRAND_COPY } from "@/lib/venueBrand";

// Account Settings (docs/partner-dashboard-cleanup-plan.md Phase 4): a short list, one row open at a time.

const ROWS = ["email", "password", "brand", "tvs"] as const;
type RowId = (typeof ROWS)[number];

const cardClass = "rounded-2xl border border-ht-hairline bg-ht-surface px-4 shadow-ht-card";

const saveAlertEmails = async (on: boolean): Promise<boolean> => {
  const response = await fetch("/api/owner/account/alerts", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ on }),
  });
  return response.ok;
};

const OwnerAccountPage = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [owner, setOwner] = useState<OwnerAccount | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState<RowId | null>(null);

  // `?open=email|password|brand|tvs` opens that row on arrival. (`?open=alerts`, from the alert emails: the switch is
  // always in view, so there is nothing to open.)
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("open");
    const row = ROWS.find((id) => id === wanted);
    if (row) setOpen(row);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch("/api/owner/account", { cache: "no-store" });
        const { data, signedOut } = await readReply(response);
        if (signedOut) {
          // Signing in comes back to the row a link asked for (emails open `?open=tvs` and `?open=alerts`).
          const linked = new URLSearchParams(window.location.search).has("open");
          router.push(linked ? ownerSignInPathFromHere(data.code) : ownerAuthRecoveryPath(data.code));
          return;
        }
        if (cancelled) return;
        if (!response.ok || !data.ok || !data.owner) {
          setLoadError(data.error ?? GENERIC_ERROR);
          return;
        }
        setOwner(data.owner);
      } catch {
        if (!cancelled) setLoadError(GENERIC_ERROR);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const toggle = (row: RowId) => () => setOpen((current) => (current === row ? null : row));

  return (
    <OwnerShell
      title="Account Settings"
      maxWidth="lg"
      variant="dark"
      backTo={{ href: "/owner/dashboard", label: "Dashboard", preferHref: true }}
    >
      {loading ? (
        <HightopLoader size="lg" className="py-10" />
      ) : !owner ? (
        <p className={`${cardClass} py-4 text-sm font-semibold text-ht-muted`}>{loadError ?? GENERIC_ERROR}</p>
      ) : (
        <div className={`${cardClass} divide-y divide-ht-hairline`}>
          <AccountRow label="Email" value={owner.email} open={open === "email"} onToggle={toggle("email")}>
            <EmailForm email={owner.email} onSaved={(email) => setOwner((current) => current && { ...current, email })} />
          </AccountRow>
          <AccountRow label="Password" open={open === "password"} onToggle={toggle("password")}>
            <PasswordForm />
          </AccountRow>
          <AccountLinkRow label="Venue Location" href="/owner/venue-location" />
          <AccountRow label={VENUE_BRAND_COPY.heading} open={open === "brand"} onToggle={toggle("brand")}>
            <BrandRowPanel />
          </AccountRow>
          <AccountRow label="TVs" open={open === "tvs"} onToggle={toggle("tvs")}>
            <TvsPanel />
          </AccountRow>
          <AccountSwitch
            row
            label="Alert emails"
            on={owner.alertEmails}
            onChange={(alertEmails) => setOwner((current) => current && { ...current, alertEmails })}
            onSave={saveAlertEmails}
          />
        </div>
      )}
    </OwnerShell>
  );
};

export default OwnerAccountPage;
