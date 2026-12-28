import { Suspense } from "react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { WelcomeFlow } from "@/components/owner/welcome/WelcomeFlow";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { OWNER_SETUP_COPY } from "@/lib/ownerSetup";

// Where a partner's first payment lands (docs/instagram-growth-plan.md Phase D3). Signed-in only, by the APIs it calls.
const OwnerWelcomePage = () => (
  <OwnerShell
    title={OWNER_SETUP_COPY.title}
    maxWidth="lg"
    variant="dark"
    backTo={{ href: "/owner/dashboard", label: "Dashboard", preferHref: true }}
  >
    <Suspense fallback={<HightopLoader size="lg" className="py-10" />}>
      <WelcomeFlow />
    </Suspense>
  </OwnerShell>
);

export default OwnerWelcomePage;
