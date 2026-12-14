"use client";

import { useState } from "react";
import type { Venue } from "@/types";
import { AdsCreateSection } from "@/components/admin/sections/AdsCreateSection";
import { AdsListSection } from "@/components/admin/sections/AdsListSection";

export const AdsSection = ({ venues }: { venues: Venue[] }) => {
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");

  if (creating) {
    return (
      <AdsCreateSection
        venues={venues}
        onCreated={() => {
          setNotice("Saved.");
          setCreating(false);
        }}
        onCancel={() => setCreating(false)}
      />
    );
  }
  return (
    <AdsListSection
      venues={venues}
      notice={notice}
      onNew={() => {
        setNotice("");
        setCreating(true);
      }}
    />
  );
};
