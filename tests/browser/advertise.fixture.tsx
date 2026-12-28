import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { AdvertiseEntry } from "@/components/owner/advertise/AdvertiseEntry";
import { AdvertiseSheet } from "@/components/owner/advertise/AdvertiseSheet";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";

// "We'll advertise your games" with an invented bar, for tests/browser/advertise.mjs. `?focus=` is the game just scheduled.

const search = new URLSearchParams(window.location.search);

const App = () => {
  const [at, setAt] = useState<{ sheet: "advertise" | null; step: string | null }>({ sheet: "advertise", step: null });
  const nav = {
    ...at,
    openSheet: () => setAt({ sheet: "advertise", step: null }),
    closeSheet: () => setAt({ sheet: null, step: null }),
    goToStep: (step: string) => setAt({ sheet: "advertise", step }),
    goBack: (step: string | null) => setAt({ sheet: "advertise", step }),
    displayStepFor: () => null,
  } as unknown as UseOwnerSheetResult;

  return (
    <>
      <div className="p-4">
        <AdvertiseEntry onOpen={() => setAt({ sheet: "advertise", step: null })} />
      </div>
      <AdvertiseSheet nav={nav} venueId="bar-1" venueName="Joe’s Bar and Grill" focusScheduleId={search.get("focus")} />
    </>
  );
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SearchParamsContext.Provider value={search}>
      <App />
    </SearchParamsContext.Provider>
  </StrictMode>,
);
